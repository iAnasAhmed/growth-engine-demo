import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createSimulatedAdapters,
  type AdapterName,
  type EmailAdapter,
} from '../src/engine/adapters.ts';
import {
  runFullJourney,
  type JourneyRunInput,
} from '../src/engine/journeyEngine.ts';

function baseInput(overrides?: Partial<JourneyRunInput>): JourneyRunInput {
  return {
    order: {
      journeyId: 'jrn123456789',
      orderId: 'ORD-DEMO-2001',
      customerName: 'Nadia Al-Mansoor',
      phone: '+96550000001',
      email: 'nadia@example.test',
      product: 'Weekend Roast',
      address: 'Salmiya Block 4, Kuwait',
      whatsappOptIn: true,
      emailOptIn: true,
    },
    customerReply: 'confirm',
    delivery: {
      eventId: 'DEL-DEMO-2001',
      source: 'courier',
      status: 'delivered',
    },
    feedbackResponse: {
      id: 'FB-DEMO-2001',
      orderId: 'ORD-DEMO-2001',
      deliveryEventId: 'DEL-DEMO-2001',
      kind: 'routine',
      rating: 5,
      comment: 'Arrived fresh and on time.',
    },
    ...overrides,
  };
}

test('runs the full 6-step journey end to end with simulated adapters', async () => {
  const result = await runFullJourney(baseInput(), createSimulatedAdapters());

  assert.equal(result.orderState, 'delivered');
  assert.equal(result.steps.social.status, 'ok');
  assert.equal(result.steps.visit.status, 'ok');
  assert.equal(result.steps.whatsappConfirmation.status, 'ok');
  assert.equal(result.steps.whatsappReminder.status, 'skipped');
  assert.equal(result.steps.followUpEmail.status, 'ok');
  assert.equal(result.steps.feedbackRequest.status, 'ok');
  assert.equal(result.steps.feedbackResponse.status, 'ok');
  assert.equal(result.savoCallListHandoff, null);
  assert.equal(result.supportTask, null);

  if (result.steps.whatsappConfirmation.status === 'ok') {
    assert.equal(result.steps.whatsappConfirmation.data.destination, 'simulated_outbox');
    assert.deepEqual(result.steps.whatsappConfirmation.data.buttons, ['confirm', 'change_address', 'cancel']);
  }
  if (result.steps.followUpEmail.status === 'ok') {
    assert.equal(result.steps.followUpEmail.data.destination, 'test_inbox');
    assert.equal(result.steps.followUpEmail.data.includeOptOut, true);
  }
});

test('change_address reply updates shipping address without sending a reminder', async () => {
  const result = await runFullJourney(
    baseInput({
      customerReply: 'change_address',
      updatedAddress: 'Hawalli Street 12, Kuwait',
    }),
    createSimulatedAdapters(),
  );

  assert.equal(result.shippingAddress, 'Hawalli Street 12, Kuwait');
  assert.equal(result.steps.whatsappReminder.status, 'skipped');
  assert.equal(result.orderState, 'delivered');
});

test('cancel reply stops delivery follow-up email and feedback', async () => {
  const result = await runFullJourney(
    baseInput({ customerReply: 'cancel' }),
    createSimulatedAdapters(),
  );

  assert.equal(result.orderState, 'cancelled');
  assert.equal(result.steps.whatsappReminder.status, 'skipped');
  assert.equal(result.steps.followUpEmail.status, 'skipped');
  assert.equal(result.steps.feedbackRequest.status, 'skipped');
  assert.equal(result.savoCallListHandoff, null);
  assert.equal(result.supportTask, null);
});

test('silent customer gets one reminder and a Savo call-list handoff record', async () => {
  const result = await runFullJourney(
    baseInput({
      customerReply: 'silent',
      delivery: { eventId: 'DEL-PEND-1', source: 'courier', status: 'pending' },
    }),
    createSimulatedAdapters(),
  );

  assert.equal(result.orderState, 'awaiting_call');
  assert.equal(result.steps.whatsappConfirmation.status, 'ok');
  assert.equal(result.steps.whatsappReminder.status, 'ok');
  assert.deepEqual(result.savoCallListHandoff, {
    orderId: 'ORD-DEMO-2001',
    customerName: 'Nadia Al-Mansoor',
    reason: 'silent_after_reminder',
    target: 'savo_call_list',
    status: 'queued_for_handoff',
  });
  assert.equal(result.steps.followUpEmail.status, 'skipped');
});

test('Shopify fulfilled never triggers follow-up email or feedback (courier delivered only)', async () => {
  const result = await runFullJourney(
    baseInput({
      delivery: { eventId: 'SHP-FUL-1', source: 'shopify', status: 'fulfilled' },
      feedbackResponse: {
        id: 'FB-COMP-1',
        orderId: 'ORD-DEMO-2001',
        deliveryEventId: 'SHP-FUL-1',
        kind: 'complaint',
        rating: 1,
        comment: 'Damaged box.',
      },
    }),
    createSimulatedAdapters(),
  );

  assert.equal(result.steps.followUpEmail.status, 'skipped');
  assert.equal(result.steps.feedbackRequest.status, 'skipped');
  assert.equal(result.supportTask, null);
});

test('linked complaint after courier delivery creates one support task; unlinked creates none', async () => {
  const linked = await runFullJourney(
    baseInput({
      feedbackResponse: {
        id: 'FB-COMP-2001',
        orderId: 'ORD-DEMO-2001',
        deliveryEventId: 'DEL-DEMO-2001',
        kind: 'complaint',
        rating: 2,
        comment: 'Bag arrived torn.',
      },
    }),
    createSimulatedAdapters(),
  );

  assert.deepEqual(linked.supportTask, {
    id: 'SUPPORT/FB-COMP-2001',
    orderId: 'ORD-DEMO-2001',
    feedbackId: 'FB-COMP-2001',
    nextStep: 'Review the delivery issue before replying to the shopper.',
  });

  const unlinked = await runFullJourney(
    baseInput({
      feedbackResponse: {
        id: 'FB-COMP-UNLINKED',
        orderId: null,
        deliveryEventId: 'DEL-DEMO-2001',
        kind: 'complaint',
        rating: 2,
        comment: 'Bag arrived torn.',
      },
    }),
    createSimulatedAdapters(),
  );

  assert.equal(unlinked.supportTask, null);
});

test('blocks non-test email addresses in the simulated email adapter', async () => {
  const input = baseInput();
  input.order.email = 'realperson@gmail.com';
  const result = await runFullJourney(input, createSimulatedAdapters());

  assert.equal(result.steps.followUpEmail.status, 'error');
  if (result.steps.followUpEmail.status === 'error') {
    assert.equal(result.steps.followUpEmail.reason, 'non_test_email_blocked');
  }
});

const allAdapters: AdapterName[] = ['social', 'visits', 'whatsapp', 'email', 'feedback'];

for (const name of allAdapters) {
  test(`switching off the ${name} adapter does not break the journey`, async () => {
    const adapters = createSimulatedAdapters({ disabled: { [name]: true } });
    const result = await runFullJourney(baseInput(), adapters);

    assert.equal(result.orderState, 'delivered');
    if (name === 'social') assert.equal(result.steps.social.status, 'disabled');
    if (name === 'visits') assert.equal(result.steps.visit.status, 'disabled');
    if (name === 'whatsapp') assert.equal(result.steps.whatsappConfirmation.status, 'disabled');
    if (name === 'email') assert.equal(result.steps.followUpEmail.status, 'disabled');
    if (name === 'feedback') assert.equal(result.steps.feedbackRequest.status, 'disabled');
  });
}

test('switching off every adapter still completes without throwing', async () => {
  const result = await runFullJourney(baseInput(), {
    social: null,
    visits: null,
    whatsapp: null,
    email: null,
    feedback: null,
  });

  assert.equal(result.orderState, 'delivered');
  assert.equal(result.steps.social.status, 'disabled');
  assert.equal(result.steps.visit.status, 'disabled');
  assert.equal(result.steps.whatsappConfirmation.status, 'disabled');
  assert.equal(result.steps.followUpEmail.status, 'disabled');
  assert.equal(result.steps.feedbackRequest.status, 'disabled');
});

test('swapping in a custom email adapter (e.g. Klaviyo) works without changing the journey', async () => {
  const klaviyoMock: EmailAdapter = {
    name: 'klaviyo-mock',
    async sendFollowUp(input) {
      return {
        status: 'ok',
        provider: 'klaviyo-mock',
        data: {
          emailId: `KLV-${input.orderId}`,
          orderId: input.orderId,
          to: input.email,
          subject: `Thanks for ordering ${input.product}`,
          destination: 'test_inbox',
          includeOptOut: input.includeOptOut,
          sentAt: '2026-12-20T12:05:00.000Z',
        },
      };
    },
  };

  const adapters = { ...createSimulatedAdapters(), email: klaviyoMock };
  const result = await runFullJourney(baseInput(), adapters);

  assert.equal(result.steps.followUpEmail.status, 'ok');
  assert.equal(result.steps.followUpEmail.provider, 'klaviyo-mock');
});

test('a throwing adapter is caught cleanly without breaking later steps', async () => {
  const brokenEmail: EmailAdapter = {
    name: 'broken-email',
    async sendFollowUp() {
      throw new Error('upstream_timeout');
    },
  };

  const adapters = { ...createSimulatedAdapters(), email: brokenEmail };
  const result = await runFullJourney(baseInput(), adapters);

  assert.equal(result.steps.followUpEmail.status, 'error');
  if (result.steps.followUpEmail.status === 'error') {
    assert.equal(result.steps.followUpEmail.reason, 'upstream_timeout');
  }
  assert.equal(result.steps.feedbackRequest.status, 'ok');
});
