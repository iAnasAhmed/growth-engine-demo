import assert from 'node:assert/strict';
import test from 'node:test';
import { recordFeedback, replayDelivery, replayFeedback, runJourney, type Scenario } from '../src/shopperSimulation.ts';

test('attributes the visit and order, schedules both channels and a review, and records fixture feedback', () => {
  const journey = runJourney('delivered');
  assert.equal(journey.attribution.source, 'bluesky');
  assert.equal(journey.attribution.medium, 'social');
  assert.equal(journey.attribution.campaign, 'kiln_weekend_roast');
  assert.equal(journey.order.id, 'KILN-DEMO-1042');
  assert.equal(journey.delivery, 'delivered');
  assert.deepEqual(journey.actions, ['email', 'whatsapp', 'review']);
  assert.equal(journey.feedback?.rating, 5);
});

test('missing WhatsApp opt-in suppresses only WhatsApp after delivery', () => {
  const journey = runJourney('noOptIn');
  assert.equal(journey.whatsappOptIn, false);
  assert.deepEqual(journey.actions, ['email', 'review']);
  assert.equal(journey.feedback?.rating, 5);
});

for (const scenario of ['pending', 'unknown'] as const) {
  test(`${scenario} delivery suppresses both channels and the review even with WhatsApp opt-in`, () => {
    const journey = runJourney(scenario);
    assert.equal(journey.delivery, scenario);
    assert.equal(journey.whatsappOptIn, true);
    assert.deepEqual(journey.actions, []);
    assert.equal(journey.feedback, null);
  });
}

for (const scenario of ['delivered', 'noOptIn', 'pending', 'unknown'] satisfies Scenario[]) {
  test(`replaying the ${scenario} delivery event preserves the action and feedback record`, () => {
    const journey = runJourney(scenario);
    assert.ok(journey.deliveryEventId);
    const replayed = replayDelivery(journey, scenario);
    assert.equal(replayed, journey);
    assert.deepEqual(replayed, runJourney(scenario));
  });
}

test('linked damage creates one simulated store follow-up with the order, feedback evidence, and next step', () => {
  const journey = runJourney('delivered', 'damaged');
  assert.equal(journey.feedback?.comment, 'The parcel arrived damaged.');
  assert.equal(journey.feedback?.linked, true);
  assert.deepEqual(journey.storeFollowUp, {
    id: 'STORE/FEEDBACK-DEMO/damaged',
    orderId: journey.order.id,
    feedbackId: journey.feedback?.id,
    nextStep: 'Review the delivery issue before replying to the shopper.',
  });
  assert.deepEqual(journey.actions, runJourney('delivered', 'routine').actions);
});

test('routine shopper feedback creates no delivery issue', () => {
  const journey = runJourney('delivered', 'routine');
  assert.equal(journey.feedback?.linked, true);
  assert.equal(journey.storeFollowUp, null);
});

test('replayed feedback and delivery preserve the same single store follow-up', () => {
  const journey = runJourney('delivered', 'damaged');
  assert.ok(journey.storeFollowUp);
  assert.equal(replayFeedback(journey), journey);
  assert.equal(replayDelivery(journey, 'delivered'), journey);
  assert.equal(replayFeedback(replayFeedback(journey)).storeFollowUp, journey.storeFollowUp);
});

test('a damaged parcel with no order link leaves the complaint unmatched', () => {
  const journey = runJourney('delivered', 'unlinked');
  assert.equal(journey.feedback?.linked, false);
  assert.equal(journey.storeFollowUp, null);
  assert.equal(replayFeedback(journey), journey);
  assert.ok(journey.actions.includes('review'));
});

test('a linked complaint creates the same store task with WhatsApp opt-in missing', () => {
  const journey = runJourney('noOptIn', 'damaged');
  assert.ok(journey.storeFollowUp);
  assert.deepEqual(journey.actions, ['email', 'review']);
});

for (const scenario of ['pending', 'unknown'] as const) {
  test(`${scenario} delivery blocks complaint intake and the store follow-up`, () => {
    const journey = runJourney(scenario, 'damaged');
    assert.equal(journey.feedback, null);
    assert.equal(journey.storeFollowUp, null);
    assert.deepEqual(journey.actions, []);
  });
}

const evidenceCases = [
  ['missing feedback ID', { id: null }],
  ['wrong order', { orderId: 'KILN-DEMO-OTHER' }],
  ['missing delivery link', { deliveryEventId: null }],
  ['wrong delivery link', { deliveryEventId: 'DELIVERY-DEMO-OTHER' }],
] as const;

for (const [description, mismatch] of evidenceCases) {
  test(`${description} prevents a matched store follow-up`, () => {
    const journey = runJourney('delivered');
    const recorded = recordFeedback(journey, {
      id: 'FEEDBACK-DEMO/mismatch',
      kind: 'delivery-issue',
      orderId: journey.order.id,
      deliveryEventId: journey.deliveryEventId,
      rating: 2,
      comment: 'The parcel arrived damaged.',
      ...mismatch,
    });
    assert.equal(recorded.feedback?.linked, false);
    assert.equal(recorded.storeFollowUp, null);
    assert.equal(recorded.actions, journey.actions);
  });
}
