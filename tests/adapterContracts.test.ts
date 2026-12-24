import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import test from 'node:test';
import {
  formatMinorUnits,
  normalizeMenaCity,
  normalizeMenaPhone,
  toMinorUnits,
} from '../src/engine/menaFormat.ts';
import {
  sallaCommerceAdapter,
  shopifyCommerceAdapter,
  zidCommerceAdapter,
  type CommerceWebhookAdapter,
} from '../src/engine/commerceAdapters.ts';
import {
  bostaCourierAdapter,
  CourierStatusGuard,
  otoCourierAdapter,
} from '../src/engine/courierAdapters.ts';
import { verifySallaWebhook } from '../server/webhooks.ts';

test('V2.2: MENA currency (3-decimal KWD vs 2-decimal SAR/AED/EGP), E.164 phone, and city normalization', () => {
  assert.equal(toMinorUnits('15.750', 'KWD'), 15750);
  assert.equal(formatMinorUnits(15750, 'KWD'), '15.750 KWD');
  assert.equal(toMinorUnits('199.95', 'SAR'), 19995);
  assert.equal(formatMinorUnits(19995, 'SAR'), '199.95 SAR');
  assert.equal(toMinorUnits('1250.50', 'EGP'), 125050);

  // Arabic-Indic digits + local prefixes
  assert.equal(normalizeMenaPhone('٠٥٥١٢٣٤٥٦٧', 'SA'), '+966551234567');
  assert.equal(normalizeMenaPhone('5000 0001', 'KW'), '+96550000001');
  assert.equal(normalizeMenaPhone('00971501234567', 'AE'), '+971501234567');
  assert.equal(normalizeMenaPhone('01012345678', 'EG'), '+201012345678');
  assert.equal(normalizeMenaPhone('123', 'KW'), null);

  // Arabic/Latin city variants
  assert.equal(normalizeMenaCity('جده'), 'Jeddah');
  assert.equal(normalizeMenaCity('جدة'), 'Jeddah');
  assert.equal(normalizeMenaCity('Khobar'), 'Al Khobar');
  assert.equal(normalizeMenaCity('الخبر'), 'Al Khobar');
  assert.equal(normalizeMenaCity('السالمية'), 'Salmiya');
});

// ---- Shared Commerce Adapter Contract Suite ----
const commerceContractFixtures: Array<{
  adapter: CommerceWebhookAdapter;
  createTopic: string;
  headers: Record<string, string>;
  payload: Record<string, unknown>;
}> = [
  {
    adapter: shopifyCommerceAdapter,
    createTopic: 'orders/create',
    headers: { 'X-Shopify-Webhook-Id': 'WH-SHP-1' },
    payload: {
      id: 1001,
      name: 'ORD-KW-1',
      gateway: 'Cash on Delivery (COD)',
      currency: 'KWD',
      total_price: '15.750',
      created_at: '2026-12-24T08:00:00Z',
      shipping_address: { name: 'Nadia', phone: '50000001', city: 'السالمية', address1: 'Block 4' },
    },
  },
  {
    adapter: sallaCommerceAdapter,
    createTopic: 'order.created',
    headers: { 'X-Salla-Event-Id': 'WH-SAL-1' },
    payload: {
      created_at: '2026-12-24T08:00:00Z',
      data: {
        reference_id: 'ORD-KW-1',
        payment_method: 'cod',
        amounts: { total: { amount: '15.750', currency: 'KWD' } },
        customer: { first_name: 'Nadia', mobile_code: '+965', mobile: '50000001' },
        shipping: { address: { city: 'السالميه', street: 'Block 4' } },
      },
    },
  },
  {
    adapter: zidCommerceAdapter,
    createTopic: 'order.create',
    headers: { 'X-Zid-Event-Id': 'WH-ZID-1' },
    payload: {
      order_code: 'ORD-KW-1',
      payment_method: 'Cash On Delivery',
      currency_code: 'KWD',
      order_total: '15.750',
      created_at: '2026-12-24T08:00:00Z',
      customer: { name: 'Nadia', mobile: '50000001' },
      shipping: { address: { city: 'Salmiya', street: 'Block 4' } },
    },
  },
];

for (const fixture of commerceContractFixtures) {
  test(`V2.2 Contract (${fixture.adapter.platform}): normalizes COD, E.164 phone, 3-decimal KWD, and city`, () => {
    const ev = fixture.adapter.parseWebhook(fixture.createTopic, fixture.headers, fixture.payload, 'KW');
    assert.equal(ev.kind, 'order_created');
    if (ev.kind === 'order_created') {
      assert.equal(ev.orderId, 'ORD-KW-1');
      assert.equal(ev.isCod, true);
      assert.equal(ev.currency, 'KWD');
      assert.equal(ev.totalMinor, 15750);
      assert.equal(ev.phoneE164, '+96550000001');
      assert.equal(ev.city, 'Salmiya');
      assert.ok(ev.webhookEventId.length > 0);
    }
  });
}

test('V2.2: Shopify blocks orders/fulfilled, Salla verifies X-Salla-Signature, Zid handles Saudi short_address & partially_reversed', () => {
  // Shopify orders/fulfilled is never treated as delivered
  const fulfilled = shopifyCommerceAdapter.parseWebhook(
    'orders/fulfilled',
    { 'X-Shopify-Webhook-Id': 'WH-SHP-FUL-1' },
    { id: 1001, name: 'ORD-1' },
    'KW',
  );
  assert.equal(fulfilled.kind, 'ignored_non_delivery');

  // Shopify fulfillment_events/create with delivered IS confirmed
  const delivered = shopifyCommerceAdapter.parseWebhook(
    'fulfillment_events/create',
    { 'X-Shopify-Webhook-Id': 'WH-SHP-DEL-1' },
    { order_id: 'ORD-1', status: 'delivered' },
    'KW',
  );
  assert.equal(delivered.kind, 'delivery_confirmed');

  // Salla X-Salla-Signature HMAC check
  const raw = JSON.stringify({ event: 'order.created', data: { id: 1 } });
  const secret = 'salla_webhook_secret';
  const goodSig = createHmac('sha256', secret).update(raw).digest('hex');
  assert.deepEqual(verifySallaWebhook(raw, goodSig, secret), { ok: true, status: 200 });
  assert.equal(verifySallaWebhook(raw, 'short', secret).status, 401);
  assert.equal(verifySallaWebhook(`${raw} `, goodSig, secret).status, 401);

  // Zid Saudi National Short Address update + partially_reversed
  const addrUpd = zidCommerceAdapter.parseWebhook(
    'order.address.update',
    { 'X-Zid-Event-Id': 'WH-ZID-ADDR-1' },
    { order_code: 'ORD-SA-1', address: { city: 'جده', street: 'Tahlia St', short_address: 'rrrd2929' } },
    'SA',
  );
  assert.equal(addrUpd.kind, 'address_updated');
  if (addrUpd.kind === 'address_updated') {
    assert.equal(addrUpd.city, 'Jeddah');
    assert.equal(addrUpd.shortAddress, 'RRRD2929');
  }

  const partialRev = zidCommerceAdapter.parseWebhook(
    'order.status.update',
    { 'X-Zid-Event-Id': 'WH-ZID-REV-1' },
    { order_code: 'ORD-SA-1', order_status: 'partially_reversed' },
    'SA',
  );
  assert.equal(partialRev.kind, 'order_partially_reversed');
});

test('V2.2: Bosta (type, state) branching, exceptionCode 4, state 45 COD, state 48 termination, OTO shipmentError & out-of-order guard', () => {
  // Bosta state 41: SEND -> out_for_delivery; RTO -> returning_to_origin
  const send41 = bostaCourierAdapter.parseWebhook({ _id: 'B1', businessReference: 'ORD-EG-1', type: 'SEND', state: 41 });
  assert.equal(send41.status, 'out_for_delivery');
  assert.equal(send41.allowsPostDeliveryFollowUp, false);

  const rto41 = bostaCourierAdapter.parseWebhook({ _id: 'B2', businessReference: 'ORD-EG-1', type: 'RTO', state: 41 });
  assert.equal(rto41.status, 'returning_to_origin');
  assert.equal(rto41.allowsPostDeliveryFollowUp, false);

  // Bosta exceptionCode 4: refused to open box
  const refused = bostaCourierAdapter.parseWebhook({
    _id: 'B3', businessReference: 'ORD-EG-2', type: 'SEND', state: 41, exceptionCode: 4,
  });
  assert.equal(refused.status, 'refused_open_box');
  assert.equal(refused.allowsPostDeliveryFollowUp, false);

  // Bosta state 45: delivered with COD collected
  const del45 = bostaCourierAdapter.parseWebhook({
    _id: 'B4', businessReference: 'ORD-EG-3', type: 'SEND', state: 45, cod: 850.5,
  });
  assert.equal(del45.status, 'delivered');
  assert.equal(del45.allowsPostDeliveryFollowUp, true);
  assert.equal(del45.codCollectedMinor, 85050);

  // Bosta state 48: terminated after 3 failed attempts
  const term48 = bostaCourierAdapter.parseWebhook({ _id: 'B5', businessReference: 'ORD-EG-4', type: 'SEND', state: 48 });
  assert.equal(term48.status, 'failed_terminated');
  assert.equal(term48.allowsPostDeliveryFollowUp, false);

  // OTO shipmentError + unknown status safety
  const otoErr = otoCourierAdapter.parseWebhook({ webhookId: 'O1', orderId: 'ORD-SA-9', eventType: 'shipmentError' });
  assert.equal(otoErr.status, 'awb_error');
  assert.equal(otoErr.allowsPostDeliveryFollowUp, false);

  const otoUnknown = otoCourierAdapter.parseWebhook({ webhookId: 'O2', orderId: 'ORD-SA-9', status: 'mystery_carrier_state' });
  assert.equal(otoUnknown.status, 'unknown');

  // CourierStatusGuard blocks duplicate and out-of-order regressions
  const guard = new CourierStatusGuard();
  const otoDelivered = otoCourierAdapter.parseWebhook({
    webhookId: 'O-DEL-1', orderId: 'ORD-SA-10', status: 'delivered', currency: 'SAR', codAmount: '250.00',
  });
  assert.equal(guard.ingest(otoDelivered).accepted, true);

  // Duplicate webhook rejected
  const dup = guard.ingest(otoDelivered);
  assert.equal(dup.accepted, false);
  if (!dup.accepted) assert.equal(dup.reason, 'duplicate_webhook');

  // Out-of-order late outForDelivery webhook cannot regress delivered
  const lateOfd = otoCourierAdapter.parseWebhook({
    webhookId: 'O-OFD-LATE', orderId: 'ORD-SA-10', status: 'outForDelivery',
  });
  const regressed = guard.ingest(lateOfd);
  assert.equal(regressed.accepted, false);
  if (!regressed.accepted) assert.equal(regressed.reason, 'out_of_order_regression');
  assert.equal(guard.getStatus('ORD-SA-10'), 'delivered');
});
