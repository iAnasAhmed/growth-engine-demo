import assert from 'node:assert/strict';
import test from 'node:test';
import { transitionOrderState } from '../src/engine/orderState.ts';
import { dispatchWithDedupe, InMemoryDedupeStore } from '../src/engine/dedupeStore.ts';
import { SqliteDedupeStore } from '../server/sqliteDedupeStore.ts';
import { checkQuietHours } from '../src/engine/quietHours.ts';
import { ConsentRegistry } from '../src/engine/consent.ts';
import { estimateMessageCost, validateTemplate } from '../src/engine/templates.ts';
import { PriorityMessageQueue } from '../src/engine/priorityQueue.ts';
import { DeliveryTracker } from '../src/engine/deliveryQueue.ts';

// ---- Addition 1: Forward-only order state ----
test('Addition 1: late delivered after a return is rejected and never allows a follow-up', () => {
  const s1 = transitionOrderState('placed', 'confirmed');
  assert.equal(s1.accepted, true);

  const s2 = transitionOrderState('confirmed', 'returned');
  assert.equal(s2.accepted, true);
  assert.equal(s2.allowsFollowUp, false);

  const lateDelivered = transitionOrderState('returned', 'delivered');
  assert.equal(lateDelivered.accepted, false);
  assert.equal(lateDelivered.allowsFollowUp, false);

  const backward = transitionOrderState('delivered', 'confirmed');
  assert.equal(backward.accepted, false);
});

// ---- Addition 2: Two-layer duplicate protection (in-memory & SQLite) ----
for (const [label, createStore] of [
  ['InMemoryDedupeStore', () => new InMemoryDedupeStore()],
  ['SqliteDedupeStore', () => new SqliteDedupeStore(':memory:')],
] as const) {
  test(`Addition 2 (${label}): same event replayed at the exact same moment still sends once`, async () => {
    const store = createStore();
    let sendCount = 0;

    const sendFn = async () => {
      await new Promise(resolve => setTimeout(resolve, 10));
      sendCount += 1;
      return `MSG-${sendCount}`;
    };

    const [r1, r2, r3] = await Promise.all([
      dispatchWithDedupe(store, { webhookEventId: 'WH-EVT-99', orderId: 'ORD-99', step: 'follow_up_email' }, sendFn),
      dispatchWithDedupe(store, { webhookEventId: 'WH-EVT-99', orderId: 'ORD-99', step: 'follow_up_email' }, sendFn),
      dispatchWithDedupe(store, { webhookEventId: 'WH-EVT-99', orderId: 'ORD-99', step: 'follow_up_email' }, sendFn),
    ]);

    assert.equal(sendCount, 1);
    assert.equal([r1, r2, r3].filter(r => r.sent).length, 1);
    assert.equal([r1, r2, r3].filter(r => !r.sent && r.layer === 'webhook_event_id').length, 2);

    // Layer 2: new webhook event ID for the same order + step is still blocked
    const secondEventSameStep = await dispatchWithDedupe(
      store,
      { webhookEventId: 'WH-EVT-100', orderId: 'ORD-99', step: 'follow_up_email' },
      sendFn,
    );
    assert.equal(secondEventSameStep.sent, false);
    if (!secondEventSameStep.sent) {
      assert.equal(secondEventSameStep.layer, 'order_step');
    }
    assert.equal(sendCount, 1);

    // Different step for the same order is allowed
    const differentStep = await dispatchWithDedupe(
      store,
      { webhookEventId: 'WH-EVT-101', orderId: 'ORD-99', step: 'feedback_request' },
      sendFn,
    );
    assert.equal(differentStep.sent, true);
    assert.equal(sendCount, 2);

    if ('close' in store) store.close();
  });
}

// ---- Addition 3: Quiet hours by real time zone ----
test('Addition 3: Cairo daylight saving changes whether 19:30 UTC is allowed or blocked', () => {
  // Winter in Cairo (UTC+2): 19:30 UTC -> 21:30 Cairo (allowed, before 22:00)
  const winter = checkQuietHours({
    market: 'EG',
    at: '2026-01-15T19:30:00Z',
    purpose: 'marketing',
  });
  assert.equal(winter.timeZone, 'Africa/Cairo');
  assert.equal(winter.localHour, 21);
  assert.equal(winter.allowed, true);

  // Summer DST in Cairo (UTC+3): 19:30 UTC -> 22:30 Cairo (blocked, >= 22:00)
  const summer = checkQuietHours({
    market: 'EG',
    at: '2026-07-15T19:30:00Z',
    purpose: 'marketing',
  });
  assert.equal(summer.localHour, 22);
  assert.equal(summer.allowed, false);
});

test('Addition 3: KSA standard vs Ramadan quiet hours, UAE, Kuwait, and confirmation exemption', () => {
  // KSA standard: 22:00-09:00 Riyadh (UTC+3)
  const ksaNight = checkQuietHours({ market: 'SA', at: '2026-05-10T19:30:00Z', purpose: 'marketing', isRamadan: false });
  assert.equal(ksaNight.localHour, 22);
  assert.equal(ksaNight.allowed, false);

  // KSA Ramadan: 01:00-12:00 Riyadh blocked, 23:00 allowed
  const ksaRamadanLateNight = checkQuietHours({ market: 'SA', at: '2026-03-05T20:30:00Z', purpose: 'marketing', isRamadan: true });
  assert.equal(ksaRamadanLateNight.localHour, 23);
  assert.equal(ksaRamadanLateNight.allowed, true);

  const ksaRamadanMorning = checkQuietHours({ market: 'SA', at: '2026-03-05T07:30:00Z', purpose: 'marketing', isRamadan: true });
  assert.equal(ksaRamadanMorning.localHour, 10);
  assert.equal(ksaRamadanMorning.allowed, false);

  // UAE: 21:00-07:00 Dubai (UTC+4)
  const uaeBlocked = checkQuietHours({ market: 'AE', at: '2026-05-10T17:30:00Z', purpose: 'marketing' });
  assert.equal(uaeBlocked.localHour, 21);
  assert.equal(uaeBlocked.allowed, false);

  const uaeAllowed = checkQuietHours({ market: 'AE', at: '2026-05-10T03:30:00Z', purpose: 'marketing' });
  assert.equal(uaeAllowed.localHour, 7);
  assert.equal(uaeAllowed.allowed, true);

  // Kuwait: 22:00-09:00 Kuwait (UTC+3)
  const kwAllowed = checkQuietHours({ market: 'KW', at: '2026-05-10T08:00:00Z', purpose: 'marketing' });
  assert.equal(kwAllowed.localHour, 11);
  assert.equal(kwAllowed.allowed, true);

  // Order confirmations are always exempt even at 02:30 AM Riyadh
  const confirmation = checkQuietHours({ market: 'SA', at: '2026-05-10T23:30:00Z', purpose: 'order_confirmation' });
  assert.equal(confirmation.allowed, true);
  assert.equal(confirmation.exempt, true);
});

// ---- Addition 4: Consent record & opt-out ----
test('Addition 4: consent record required, marketing requires opt-out, and opt-out stops all sends', () => {
  const registry = new ConsentRegistry();

  // No consent record yet
  const noRecord = registry.canSend({
    customerId: 'CUST-1',
    channel: 'whatsapp',
    isMarketing: false,
    messageBody: 'Confirm your order #1042.',
  });
  assert.equal(noRecord.allowed, false);
  if (!noRecord.allowed) assert.equal(noRecord.reason, 'no_consent_record');

  // Record opt-in with exact wording
  const rec = registry.recordOptIn({
    customerId: 'CUST-1',
    channel: 'whatsapp',
    grantedAt: '2026-12-20T10:00:00.000Z',
    exactWording: 'I agree to receive order updates and offers on WhatsApp.',
  });
  assert.equal(rec.exactWording, 'I agree to receive order updates and offers on WhatsApp.');

  // Marketing without opt-out notice is rejected
  const missingOptOut = registry.canSend({
    customerId: 'CUST-1',
    channel: 'whatsapp',
    isMarketing: true,
    messageBody: 'Fresh roast is back in stock!',
  });
  assert.equal(missingOptOut.allowed, false);
  if (!missingOptOut.allowed) assert.equal(missingOptOut.reason, 'missing_opt_out_notice');

  // Marketing with opt-out notice (English or Arabic) is allowed
  const withArabicOptOut = registry.canSend({
    customerId: 'CUST-1',
    channel: 'whatsapp',
    isMarketing: true,
    messageBody: 'الدفعة الجديدة وصلت. أرسل توقف لإلغاء الاشتراك.',
  });
  assert.equal(withArabicOptOut.allowed, true);

  // After opt-out, all further sends are blocked
  registry.recordOptOut('CUST-1', '2026-12-20T11:00:00.000Z');
  const afterOptOut = registry.canSend({
    customerId: 'CUST-1',
    channel: 'whatsapp',
    isMarketing: false,
    messageBody: 'Order update',
  });
  assert.equal(afterOptOut.allowed, false);
  if (!afterOptOut.allowed) assert.equal(afterOptOut.reason, 'opted_out');
});

// ---- Addition 5: Template rules & cost per message by country ----
test('Addition 5: discount in a confirmation template is rejected and per-country costs are returned', () => {
  const clean = validateTemplate({
    category: 'utility_confirmation',
    body: 'Hi Nadia, please confirm COD order #2001 for Weekend Roast.',
    buttons: ['Confirm', 'Change address', 'Cancel'],
  });
  assert.equal(clean.valid, true);

  const withDiscount = validateTemplate({
    category: 'utility_confirmation',
    body: 'Hi Nadia, confirm order #2001 and get 10% off your next bag!',
    buttons: ['Confirm', 'Change address', 'Cancel'],
  });
  assert.equal(withDiscount.valid, false);
  if (!withDiscount.valid) {
    assert.equal(withDiscount.reclassifiedAs, 'marketing');
  }

  const withArabicDiscount = validateTemplate({
    category: 'utility_confirmation',
    body: 'تأكيد طلبك رقم 2001 مع خصم على طلبك القادم.',
  });
  assert.equal(withArabicDiscount.valid, false);

  for (const market of ['EG', 'SA', 'AE', 'KW'] as const) {
    const util = estimateMessageCost(market, 'utility_confirmation');
    const mkt = estimateMessageCost(market, 'marketing');
    assert.ok(util.costUsd > 0);
    assert.ok(mkt.costUsd > util.costUsd);
    assert.ok(util.source.includes('Meta'));
  }
});

// ---- Addition 6: Priority lanes ----
test('Addition 6: confirmations always jump ahead of marketing sends', () => {
  const queue = new PriorityMessageQueue<string>();
  queue.enqueue('marketing', 'M1', 'Weekend promo');
  queue.enqueue('marketing', 'M2', 'Restock alert');
  queue.enqueue('confirmation', 'C1', 'Confirm order 101');
  queue.enqueue('confirmation', 'C2', 'Confirm order 102');

  const drained = queue.drainAll().map(item => item.id);
  assert.deepEqual(drained, ['C1', 'C2', 'M1', 'M2']);
});

// ---- Addition 7: Delivery receipts, retries with backoff, & dead-letter list ----
test('Addition 7: transient failures retry with backoff and advance receipts; exhausted sends land in dead-letter list', async () => {
  const tracker = new DeliveryTracker();
  const observedDelays: number[] = [];

  // Succeeds on attempt 3
  let attempts = 0;
  const okReceipt = await tracker.sendWithRetry(
    { id: 'JOB-OK', orderId: 'ORD-1', channel: 'whatsapp', destination: 'simulated_outbox' },
    async () => {
      attempts += 1;
      if (attempts < 3) throw new Error(`provider_503_try_${attempts}`);
      return { providerMessageId: 'WA-PROV-1' };
    },
    {
      maxAttempts: 3,
      baseDelayMs: 500,
      sleep: async ms => { observedDelays.push(ms); },
      now: () => '2026-12-20T12:00:00.000Z',
    },
  );

  assert.equal(okReceipt.status, 'sent');
  assert.equal(okReceipt.attempts, 3);
  assert.deepEqual(observedDelays, [500, 1000]);

  const delivered = tracker.recordProviderReceipt('JOB-OK', 'delivered', '2026-12-20T12:01:00.000Z');
  assert.equal(delivered?.status, 'delivered');
  const read = tracker.recordProviderReceipt('JOB-OK', 'read', '2026-12-20T12:02:00.000Z');
  assert.equal(read?.status, 'read');
  // Out-of-order backward receipt is ignored
  const stale = tracker.recordProviderReceipt('JOB-OK', 'delivered', '2026-12-20T12:03:00.000Z');
  assert.equal(stale?.status, 'read');

  // Always fails -> retries then lands in dead-letter list
  const failDelays: number[] = [];
  const deadReceipt = await tracker.sendWithRetry(
    { id: 'JOB-DEAD', orderId: 'ORD-2', channel: 'email', destination: 'test_inbox' },
    async () => {
      throw new Error('smtp_unavailable');
    },
    {
      maxAttempts: 3,
      baseDelayMs: 250,
      sleep: async ms => { failDelays.push(ms); },
      now: () => '2026-12-20T12:05:00.000Z',
    },
  );

  assert.equal(deadReceipt.status, 'dead_letter');
  assert.equal(deadReceipt.attempts, 3);
  assert.deepEqual(failDelays, [250, 500]);

  const dlq = tracker.getDeadLetterList();
  assert.equal(dlq.length, 1);
  assert.equal(dlq[0].job.id, 'JOB-DEAD');
  assert.equal(dlq[0].lastError, 'smtp_unavailable');
  assert.deepEqual(dlq[0].delaysMs, [250, 500]);
});
