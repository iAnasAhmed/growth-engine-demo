import assert from 'node:assert/strict';
import test from 'node:test';
import { InMemoryLedger } from '../src/engine/ledger.ts';
import { SqliteLedger } from '../server/sqliteLedger.ts';
import { SettledCodCapiDispatcher } from '../src/engine/capiDispatcher.ts';

for (const [label, createLedger] of [
  ['InMemoryLedger', () => new InMemoryLedger()],
  ['SqliteLedger', () => new SqliteLedger(':memory:')],
] as const) {
  test(`V2.3 (${label}): append-only events, 3-year PDPL consent log, and idempotent DLQ replay`, () => {
    const ledger = createLedger();

    // 1. Append-only event uniqueness on idempotencyKey
    const first = ledger.appendEvent({
      eventId: 'EVT-1',
      tenantId: 'store-kw-1',
      sourcePlatform: 'salla',
      eventType: 'order.created',
      idempotencyKey: 'salla::WH-100',
      occurredAt: '2026-12-24T08:00:00.000Z',
      canonicalPayload: { orderId: 'ORD-KW-1', totalMinor: 15750, currency: 'KWD' },
    });
    assert.equal(first.inserted, true);

    const dup = ledger.appendEvent({
      eventId: 'EVT-2',
      tenantId: 'store-kw-1',
      sourcePlatform: 'salla',
      eventType: 'order.created',
      idempotencyKey: 'salla::WH-100',
      occurredAt: '2026-12-24T08:00:01.000Z',
      canonicalPayload: { orderId: 'ORD-KW-1' },
    });
    assert.equal(dup.inserted, false);
    assert.equal(ledger.listEvents().length, 1);

    // 2. Immutable consent record with exact 3-year retention expiry
    const consent = ledger.appendConsent({
      consentId: 'CNS-1',
      tenantId: 'store-eg-1',
      customerId: '+201012345678',
      channel: 'whatsapp',
      action: 'opt_in',
      exactWording: 'أوافق على استلام تحديثات الطلب عبر واتساب.',
      policyVersion: 'pdpl-2026-v1',
      recordedAt: '2026-12-24T08:00:00.000Z',
    });
    assert.equal(consent.retainUntil, '2029-12-24T08:00:00.000Z');
    assert.equal(ledger.listConsents().length, 1);

    // 3. Poison webhook -> DLQ -> idempotent replay
    ledger.enqueueDeadLetter({
      dlqId: 'DLQ-POISON-1',
      tenantId: 'store-sa-1',
      sourcePlatform: 'oto',
      eventType: 'statusUpdate',
      idempotencyKey: 'oto::WH-POISON-1',
      rawPayload: { orderId: 'ORD-SA-1', status: 'delivered' },
      error: 'transient_parse_timeout',
      failedAt: '2026-12-24T08:05:00.000Z',
    });
    assert.equal(ledger.listDeadLetters().length, 1);

    const replay1 = ledger.replayDeadLetter('DLQ-POISON-1', raw => ({ ...raw, normalized: true }), '2026-12-24T08:10:00.000Z');
    assert.equal(replay1.replayed, true);
    if (replay1.replayed) assert.equal(replay1.eventResult.inserted, true);

    // Replaying the same DLQ item a second time never double-ingests
    const replay2 = ledger.replayDeadLetter('DLQ-POISON-1', raw => ({ ...raw, normalized: true }), '2026-12-24T08:11:00.000Z');
    assert.equal(replay2.replayed, true);
    if (replay2.replayed) assert.equal(replay2.eventResult.inserted, false);
    assert.equal(ledger.listEvents().length, 2);

    if ('close' in ledger) ledger.close();
  });
}

test('V2.3: Settled-COD Meta CAPI captures single-shot ctwa_clid, withholds RTO/refused, enforces 7-day ceiling & local dedupe', () => {
  const capi = new SettledCodCapiDispatcher();

  // Single-shot ctwa_clid capture (second call ignored)
  assert.equal(
    capi.recordInboundCtwaClick({
      orderId: 'ORD-KW-1',
      phoneE164: '+96550000001',
      ctwaClid: 'ctwa_abc_123',
      capturedAt: '2026-12-23T10:00:00.000Z',
    }),
    true,
  );
  assert.equal(
    capi.recordInboundCtwaClick({
      orderId: 'ORD-KW-1',
      phoneE164: '+96550000001',
      ctwaClid: 'ctwa_should_not_overwrite',
      capturedAt: '2026-12-23T11:00:00.000Z',
    }),
    false,
  );
  assert.equal(capi.getCtwaClick('ORD-KW-1')?.ctwaClid, 'ctwa_abc_123');

  // Refused at door (Bosta exceptionCode 4) -> withheld
  const refused = capi.dispatchSettledCod({
    orderId: 'ORD-EG-RTO',
    phoneE164: '+201012345678',
    courierStatus: 'refused_open_box',
    codCollectedMinor: 85000,
    currency: 'EGP',
    occurredAt: '2026-12-24T08:00:00.000Z',
    nowIso: '2026-12-24T08:05:00.000Z',
  });
  assert.deepEqual(refused, { status: 'withheld', reason: 'courier_not_delivered' });

  // Stale event (> 7 days old) -> withheld so batch is not rejected
  const stale = capi.dispatchSettledCod({
    orderId: 'ORD-STALE',
    phoneE164: '+96550000001',
    courierStatus: 'delivered',
    codCollectedMinor: 15750,
    currency: 'KWD',
    occurredAt: '2026-12-10T08:00:00.000Z',
    nowIso: '2026-12-24T08:05:00.000Z',
  });
  assert.deepEqual(stale, { status: 'withheld', reason: 'event_older_than_7_days' });

  // Valid courier-delivered COD order -> dispatches business_messaging with unhashed ctwa_clid & 3-decimal KWD
  const sent = capi.dispatchSettledCod({
    orderId: 'ORD-KW-1',
    phoneE164: '+96550000001',
    courierStatus: 'delivered',
    codCollectedMinor: 15750,
    currency: 'KWD',
    occurredAt: '2026-12-24T08:00:00.000Z',
    nowIso: '2026-12-24T08:05:00.000Z',
  });
  assert.equal(sent.status, 'dispatched');
  if (sent.status === 'dispatched') {
    assert.equal(sent.record.actionSource, 'business_messaging');
    assert.equal(sent.record.ctwaClid, 'ctwa_abc_123');
    assert.equal(sent.record.valueMajor, 15.75);
    assert.equal(sent.record.currency, 'KWD');
  }

  // Replaying same order is blocked by local capi_dispatches uniqueness
  const duplicate = capi.dispatchSettledCod({
    orderId: 'ORD-KW-1',
    phoneE164: '+96550000001',
    courierStatus: 'delivered',
    codCollectedMinor: 15750,
    currency: 'KWD',
    occurredAt: '2026-12-24T08:00:00.000Z',
    nowIso: '2026-12-24T08:06:00.000Z',
  });
  assert.deepEqual(duplicate, { status: 'withheld', reason: 'duplicate_capi_dispatch' });
  assert.equal(capi.listDispatches().length, 1);
});
