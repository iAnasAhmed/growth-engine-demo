import assert from 'node:assert/strict';
import test from 'node:test';
import { compareFlowVsBotCost, META_WHATSAPP_RATES_USD } from '../src/engine/templates.ts';
import {
  buildCodConfirmationFlow,
  decodeFlowToken,
  isValidSaudiShortAddress,
  parseFlowReply,
} from '../src/engine/whatsappFlow.ts';
import { MetaMessageRouter } from '../src/engine/metaRouter.ts';
import { lintWhatsAppTemplate, wrapBidiIsolates } from '../src/engine/bidiLinter.ts';

test('V2.1: Oct 1, 2026 Kuwait standalone rate ($0.044 utility / $0.0792 marketing) and 1-step Flow savings', () => {
  assert.equal(META_WHATSAPP_RATES_USD.KW.utilityUsd, 0.044);
  assert.equal(META_WHATSAPP_RATES_USD.KW.marketingUsd, 0.0792);
  assert.equal(META_WHATSAPP_RATES_USD.KW.serviceUsd, 0.044);

  const kw = compareFlowVsBotCost('KW', 4);
  assert.equal(kw.oneStepFlowUsd, 0.044);
  assert.equal(kw.multiTurnBotUsd, 0.176);
  assert.equal(kw.savedPerOrderUsd, 0.132);

  const sa = compareFlowVsBotCost('SA', 4);
  assert.equal(sa.oneStepFlowUsd, 0.0107);
  assert.equal(sa.multiTurnBotUsd, 0.0428);
});

test('V2.1: Endpointless WhatsApp Flow encodes flow_id+order_id in flow_token and parses nfm_reply', () => {
  const payload = buildCodConfirmationFlow({
    flowId: 'FLOW-COD-GCC-1',
    orderId: 'ORD-DEMO-2001',
    customerName: 'Nadia Al-Mansoor',
    codTotalFormatted: '15.750 KWD',
    city: 'Salmiya',
    currentAddress: 'Salmiya Block 4, Kuwait',
    locale: 'ar',
  });

  assert.equal(payload.mode, 'endpointless');
  assert.deepEqual(decodeFlowToken(payload.flowToken), {
    flowId: 'FLOW-COD-GCC-1',
    orderId: 'ORD-DEMO-2001',
  });

  const confirm = parseFlowReply(JSON.stringify({ flow_token: payload.flowToken, action: 'confirm' }));
  assert.deepEqual(confirm, { ok: true, flowId: 'FLOW-COD-GCC-1', orderId: 'ORD-DEMO-2001', action: 'confirm' });

  const addrFix = parseFlowReply(
    JSON.stringify({
      flow_token: payload.flowToken,
      action: 'change_address',
      short_address: 'rrrd2929',
      updated_address: 'Al Olaya, Riyadh',
    }),
  );
  assert.equal(addrFix.ok, true);
  if (addrFix.ok && addrFix.action === 'change_address') {
    assert.equal(addrFix.shortAddress, 'RRRD2929');
    assert.equal(isValidSaudiShortAddress('RRRD2929'), true);
  }

  const badShort = parseFlowReply(
    JSON.stringify({ flow_token: payload.flowToken, action: 'change_address', short_address: '12345' }),
  );
  assert.equal(badShort.ok, false);

  const reschedule = parseFlowReply(
    JSON.stringify({ flow_token: payload.flowToken, action: 'reschedule', delivery_date: '2026-12-27' }),
  );
  assert.deepEqual(reschedule, {
    ok: true,
    flowId: 'FLOW-COD-GCC-1',
    orderId: 'ORD-DEMO-2001',
    action: 'reschedule',
    deliveryDate: '2026-12-27',
  });

  const invalidToken = parseFlowReply(JSON.stringify({ flow_token: 'bad', action: 'confirm' }));
  assert.equal(invalidToken.ok, false);
});

test('V2.1: Dual-endpoint Meta router handles /messages vs /marketing_messages, category updates, 131063, 131049, and 132015', async () => {
  const router = new MetaMessageRouter();
  const seenCalls: string[] = [];

  // 1. Utility -> /messages, Marketing -> /marketing_messages
  const uRes = await router.dispatch(
    {
      phoneNumberId: 'PN-1',
      recipientPhone: '+96550000001',
      templateName: 'cod_confirm_v2',
      declaredCategory: 'UTILITY',
      idempotencyKey: 'idem-1',
      nowMs: 1_000_000,
    },
    async endpoint => {
      seenCalls.push(endpoint);
      return { ok: true, messageId: 'wamid.1' };
    },
  );
  assert.equal(uRes.status, 'sent');
  if (uRes.status === 'sent') assert.equal(uRes.endpoint, '/messages');

  // 2. template_category_update: warning is ignored, completed updates routing cache
  assert.deepEqual(
    router.handleCategoryUpdate({ templateName: 'cod_confirm_v2', phase: 'warning', newCategory: 'MARKETING' }),
    { updated: false },
  );
  assert.equal(router.getResolvedCategory('cod_confirm_v2', 'UTILITY'), 'UTILITY');

  assert.deepEqual(
    router.handleCategoryUpdate({ templateName: 'cod_confirm_v2', phase: 'completed', newCategory: 'MARKETING' }),
    { updated: true },
  );
  assert.equal(router.getResolvedCategory('cod_confirm_v2', 'UTILITY'), 'MARKETING');

  // 3. 131063 on Cloud API triggers single idempotent reroute to /marketing_messages
  const rerouteCalls: string[] = [];
  const rerouted = await router.dispatch(
    {
      phoneNumberId: 'PN-1',
      recipientPhone: '+96550000001',
      templateName: 'reclassified_tpl',
      declaredCategory: 'UTILITY',
      idempotencyKey: 'idem-2',
      nowMs: 1_000_000,
    },
    async endpoint => {
      rerouteCalls.push(endpoint);
      if (endpoint.endsWith('/messages')) {
        return { ok: false, errorCode: 131063, detail: 'Template reclassified as marketing' };
      }
      return { ok: true, messageId: 'wamid.rerouted' };
    },
  );
  assert.deepEqual(rerouteCalls, ['/PN-1/messages', '/PN-1/marketing_messages']);
  assert.equal(rerouted.status, 'sent');
  if (rerouted.status === 'sent') {
    assert.equal(rerouted.reroutedFromCloud, true);
    assert.equal(rerouted.endpoint, '/marketing_messages');
  }

  // 4. 131049 enforces 24h marketing cooldown (blocks retry) while keeping Utility exempt
  let transportHits = 0;
  const capped = await router.dispatch(
    {
      phoneNumberId: 'PN-1',
      recipientPhone: '+96550000002',
      templateName: 'winback_v1',
      declaredCategory: 'MARKETING',
      idempotencyKey: 'idem-3',
      nowMs: 2_000_000,
    },
    async () => {
      transportHits += 1;
      return { ok: false, errorCode: 131049, detail: 'Frequency cap reached' };
    },
  );
  assert.equal(capped.status, 'blocked_cooldown_131049');

  // Retrying marketing 1 hour later must NOT hit transport
  const blockedRetry = await router.dispatch(
    {
      phoneNumberId: 'PN-1',
      recipientPhone: '+96550000002',
      templateName: 'winback_v1',
      declaredCategory: 'MARKETING',
      idempotencyKey: 'idem-4',
      nowMs: 2_000_000 + 3_600_000,
    },
    async () => {
      transportHits += 1;
      return { ok: true, messageId: 'should-not-happen' };
    },
  );
  assert.equal(blockedRetry.status, 'blocked_cooldown_131049');
  assert.equal(transportHits, 1);

  // Utility confirmation for the same capped recipient IS exempt and sends
  const utilExempt = await router.dispatch(
    {
      phoneNumberId: 'PN-1',
      recipientPhone: '+96550000002',
      templateName: 'pure_utility_confirm',
      declaredCategory: 'UTILITY',
      idempotencyKey: 'idem-5',
      nowMs: 2_000_000 + 3_600_000,
    },
    async () => ({ ok: true, messageId: 'wamid.util' }),
  );
  assert.equal(utilExempt.status, 'sent');

  // 5. 132015 pauses template
  const paused = await router.dispatch(
    {
      phoneNumberId: 'PN-1',
      recipientPhone: '+96550000003',
      templateName: 'bad_tpl',
      declaredCategory: 'MARKETING',
      idempotencyKey: 'idem-6',
      nowMs: 2_000_000,
    },
    async () => ({ ok: false, errorCode: 132015, detail: 'Template paused' }),
  );
  assert.equal(paused.status, 'blocked_template_paused_132015');
  assert.equal(router.isTemplatePaused('bad_tpl'), true);
});

test('V2.1: BiDi linter flags unisolated LTR tokens in Arabic templates and wraps with Unicode isolates', () => {
  const raw = 'تأكيد طلبك #ORD-2001 للرقم +96550000001 بنجاح.';
  const report = lintWhatsAppTemplate(raw);
  assert.equal(report.valid, false);
  assert.equal(report.issues.filter(i => i.code === 'unisolated_ltr_in_arabic').length, 2);

  const sanitized = wrapBidiIsolates(raw);
  assert.ok(sanitized.includes('\u2066#ORD-2001\u2069'));
  assert.ok(sanitized.includes('\u2066+96550000001\u2069'));
  assert.equal(lintWhatsAppTemplate(sanitized).valid, true);

  const badVars = lintWhatsAppTemplate('Hello {{1}}{{2}}');
  assert.equal(badVars.valid, false);
  assert.ok(badVars.issues.some(i => i.code === 'adjacent_template_variables'));
});
