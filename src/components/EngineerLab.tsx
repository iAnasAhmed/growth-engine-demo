import { useEffect, useState } from 'react';
import {
  createSimulatedAdapters,
  type AdapterName,
  type EmailAdapter,
} from '../engine/adapters';
import { runFullJourney } from '../engine/journeyEngine';
import { transitionOrderState } from '../engine/orderState';
import { dispatchWithDedupe, InMemoryDedupeStore } from '../engine/dedupeStore';
import { checkQuietHours, type MarketCode } from '../engine/quietHours';
import { ConsentRegistry } from '../engine/consent';
import {
  META_WHATSAPP_RATES_USD,
  validateTemplate,
} from '../engine/templates';
import { PriorityMessageQueue } from '../engine/priorityQueue';
import { DeliveryTracker } from '../engine/deliveryQueue';
import { MetaMessageRouter } from '../engine/metaRouter';
import { CourierStatusGuard, otoCourierAdapter } from '../engine/courierAdapters';
import { InMemoryLedger } from '../engine/ledger';
import { formatMinorUnits, toMinorUnits } from '../engine/menaFormat';
import { lintWhatsAppTemplate } from '../engine/bidiLinter';
import { SettledCodCapiDispatcher } from '../engine/capiDispatcher';
import { assignHoldout, RECOMMENDED_HOLDOUT_PCT } from '../engine/holdout';
import { COPY, type Lang } from '../i18n';

const ADAPTER_LIST: AdapterName[] = ['social', 'visits', 'whatsapp', 'email', 'feedback'];
const MARKETS: MarketCode[] = ['EG', 'KW', 'SA', 'AE'];

export function EngineerLab({
  lang,
  onBackToStory,
}: {
  lang: Lang;
  onBackToStory: () => void;
}) {
  const t = COPY[lang].engineer;

  // 1. Swappable adapters state
  const [disabledAdapters, setDisabledAdapters] = useState<Partial<Record<AdapterName, boolean>>>({});
  const [useKlaviyo, setUseKlaviyo] = useState(false);
  const [activeEmailProvider, setActiveEmailProvider] = useState('usesend-sim');

  useEffect(() => {
    const base = createSimulatedAdapters({ disabled: disabledAdapters });
    const klaviyoMock: EmailAdapter = {
      name: 'klaviyo-adapter',
      async sendFollowUp(input) {
        return {
          status: 'ok',
          provider: 'klaviyo-adapter',
          data: {
            emailId: `KLV-${input.orderId}`,
            orderId: input.orderId,
            to: input.email,
            subject: `Thanks for your ${input.product}`,
            destination: 'test_inbox',
            includeOptOut: input.includeOptOut,
            sentAt: '2026-12-24T12:00:00.000Z',
          },
        };
      },
    };
    const adapters = {
      ...base,
      email: disabledAdapters.email ? null : useKlaviyo ? klaviyoMock : base.email,
    };

    void runFullJourney(
      {
        order: {
          journeyId: 'jrn2026lab01',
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
        delivery: { eventId: 'DEL-DEMO-2001', source: 'courier', status: 'delivered' },
      },
      adapters,
    ).then(res => {
      setActiveEmailProvider(
        res.steps.followUpEmail.status === 'disabled'
          ? 'disabled'
          : res.steps.followUpEmail.provider,
      );
    });
  }, [disabledAdapters, useKlaviyo]);

  // 2. 7 Core safeguards state
  const [stateTested, setStateTested] = useState<string | null>(null);
  const [dedupeResult, setDedupeResult] = useState<string | null>(null);
  const [market, setMarket] = useState<MarketCode>('KW');
  const [isRamadan, setIsRamadan] = useState(false);
  const [optedOut, setOptedOut] = useState(false);
  const [addDiscount, setAddDiscount] = useState(false);
  const [priorityOrder, setPriorityOrder] = useState<string[] | null>(null);
  const [dlqResult, setDlqResult] = useState<string | null>(null);

  // 3. V2 Chaos & Replay state
  const [otoChaos, setOtoChaos] = useState<string | null>(null);
  const [capChaos, setCapChaos] = useState<string | null>(null);
  const [rerouteChaos, setRerouteChaos] = useState<string | null>(null);
  const [replayChaos, setReplayChaos] = useState<string | null>(null);
  const [copiedAudit, setCopiedAudit] = useState(false);

  function runStateTest() {
    const res = transitionOrderState('returned', 'delivered');
    setStateTested(res.accepted ? 'Accepted' : t.tests.state.result);
  }

  async function runDedupeTest() {
    const store = new InMemoryDedupeStore();
    let sent = 0;
    const sendFn = async () => {
      await new Promise(r => setTimeout(r, 5));
      sent += 1;
      return `MSG-${sent}`;
    };
    const results = await Promise.all([
      dispatchWithDedupe(store, { webhookEventId: 'WH-99', orderId: 'ORD-2001', step: 'follow_up_email' }, sendFn),
      dispatchWithDedupe(store, { webhookEventId: 'WH-99', orderId: 'ORD-2001', step: 'follow_up_email' }, sendFn),
      dispatchWithDedupe(store, { webhookEventId: 'WH-99', orderId: 'ORD-2001', step: 'follow_up_email' }, sendFn),
    ]);
    const blocked = results.filter(r => !r.sent).length;
    setDedupeResult(`${t.tests.dedupe.resultPrefix} ${sent} sent, ${blocked} blocked (webhook_event_id)`);
  }

  const quietCheck = checkQuietHours({
    market,
    at: '2026-07-15T19:30:00Z',
    purpose: 'marketing',
    isRamadan,
  });

  const consentReg = new ConsentRegistry();
  consentReg.recordOptIn({
    customerId: 'CUST-1',
    channel: 'whatsapp',
    grantedAt: '2026-12-20T09:00:00.000Z',
    exactWording: 'I agree to receive updates on WhatsApp.',
  });
  if (optedOut) consentReg.recordOptOut('CUST-1', '2026-12-20T10:00:00.000Z');
  const consentCheck = consentReg.canSend({
    customerId: 'CUST-1',
    channel: 'whatsapp',
    isMarketing: true,
    messageBody: 'Restock alert. Reply STOP to unsubscribe.',
  });

  const templateCheck = validateTemplate({
    category: 'utility_confirmation',
    body: addDiscount
      ? 'Confirm order #2001 and get 10% off your next bag!'
      : 'Confirm your COD order #2001 for Weekend Roast.',
    buttons: ['Confirm', 'Change address', 'Cancel'],
  });

  function runPriorityTest() {
    const q = new PriorityMessageQueue<string>();
    q.enqueue('marketing', 'M1 (Marketing)', 'Promo 1');
    q.enqueue('marketing', 'M2 (Marketing)', 'Promo 2');
    q.enqueue('confirmation', 'C1 (Confirm)', 'Order #2001');
    q.enqueue('confirmation', 'C2 (Confirm)', 'Order #2002');
    setPriorityOrder(q.drainAll().map(item => item.id));
  }

  async function runDlqTest() {
    const tracker = new DeliveryTracker();
    await tracker.sendWithRetry(
      { id: 'JOB-1', orderId: 'ORD-2001', channel: 'email', destination: 'test_inbox' },
      async () => {
        throw new Error('provider_503');
      },
      { maxAttempts: 3, baseDelayMs: 500, sleep: async () => {}, now: () => '2026-12-24T12:00:00.000Z' },
    );
    if (tracker.getDeadLetterList().length === 1) {
      setDlqResult(t.tests.dlq.result);
    }
  }

  // ---- V2 Chaos runners ----
  function runOtoChaos() {
    const guard = new CourierStatusGuard();
    const delivered = otoCourierAdapter.parseWebhook({ webhookId: 'OTO-1', orderId: 'ORD-SA-10', status: 'delivered' });
    guard.ingest(delivered);
    const lateOfd = otoCourierAdapter.parseWebhook({ webhookId: 'OTO-LATE', orderId: 'ORD-SA-10', status: 'outForDelivery' });
    const res = guard.ingest(lateOfd);
    setOtoChaos(
      !res.accepted
        ? `Blocked (${res.reason}) · Order stays "${res.currentStatus}"`
        : 'Accepted',
    );
  }

  async function runCapChaos() {
    const router = new MetaMessageRouter();
    let hits = 0;
    await router.dispatch(
      {
        phoneNumberId: 'PN-1',
        recipientPhone: '+96550000002',
        templateName: 'winback_v2',
        declaredCategory: 'MARKETING',
        idempotencyKey: 'cap-1',
        nowMs: 1_000_000,
      },
      async () => {
        hits += 1;
        return { ok: false, errorCode: 131049, detail: 'Per-user frequency cap' };
      },
    );
    const retryBlocked = await router.dispatch(
      {
        phoneNumberId: 'PN-1',
        recipientPhone: '+96550000002',
        templateName: 'winback_v2',
        declaredCategory: 'MARKETING',
        idempotencyKey: 'cap-2',
        nowMs: 1_000_000 + 3_600_000,
      },
      async () => {
        hits += 1;
        return { ok: true, messageId: 'blocked' };
      },
    );
    const utilExempt = await router.dispatch(
      {
        phoneNumberId: 'PN-1',
        recipientPhone: '+96550000002',
        templateName: 'cod_confirm',
        declaredCategory: 'UTILITY',
        idempotencyKey: 'cap-3',
        nowMs: 1_000_000 + 3_600_000,
      },
      async () => ({ ok: true, messageId: 'wamid.util' }),
    );
    setCapChaos(`Marketing retry: ${retryBlocked.status} (transport hits=${hits}) · Utility confirm: ${utilExempt.status}`);
  }

  async function runRerouteChaos() {
    const router = new MetaMessageRouter();
    const res = await router.dispatch(
      {
        phoneNumberId: 'PN-1',
        recipientPhone: '+96550000001',
        templateName: 'promo_confirm_v1',
        declaredCategory: 'UTILITY',
        idempotencyKey: 'rr-1',
        nowMs: 1_000_000,
      },
      async endpoint => {
        if (endpoint.endsWith('/messages')) {
          return { ok: false, errorCode: 131063, detail: 'Reclassified as marketing' };
        }
        return { ok: true, messageId: 'wamid.mm.2026' };
      },
    );
    setRerouteChaos(
      res.status === 'sent'
        ? `131063 caught → rerouted idempotently to ${res.endpoint} (${res.messageId})`
        : res.status,
    );
  }

  function runReplayChaos() {
    const ledger = new InMemoryLedger();
    ledger.enqueueDeadLetter({
      dlqId: 'DLQ-POISON-1',
      tenantId: 'store-kw-1',
      sourcePlatform: 'oto',
      eventType: 'statusUpdate',
      idempotencyKey: 'oto::WH-POISON-1',
      rawPayload: { orderId: 'ORD-KW-1', status: 'delivered' },
      error: 'transient_parse_timeout',
      failedAt: '2026-12-24T08:05:00.000Z',
    });
    const r1 = ledger.replayDeadLetter('DLQ-POISON-1', raw => ({ ...raw, recovered: true }), '2026-12-24T08:10:00.000Z');
    const r2 = ledger.replayDeadLetter('DLQ-POISON-1', raw => ({ ...raw, recovered: true }), '2026-12-24T08:11:00.000Z');
    const ins1 = r1.replayed && r1.eventResult.inserted;
    const ins2 = r2.replayed && r2.eventResult.inserted;
    setReplayChaos(`Replay #1 inserted=${String(ins1)} · Replay #2 inserted=${String(ins2)} (events total=${ledger.listEvents().length})`);
  }

  // ---- Live V2 Inspector snapshot (real engine output) ----
  const sampleLedger = new InMemoryLedger();
  const sampleEvent = sampleLedger.appendEvent({
    eventId: 'EVT-KW-2001',
    tenantId: 'store-kw-1',
    sourcePlatform: 'salla',
    eventType: 'order.created',
    idempotencyKey: 'salla::WH-2001',
    occurredAt: '2026-12-24T08:00:00.000Z',
    canonicalPayload: { orderId: 'ORD-DEMO-2001', totalMinor: toMinorUnits('15.750', 'KWD'), currency: 'KWD' },
  });
  const sampleConsent = sampleLedger.appendConsent({
    consentId: 'CNS-PDPL-01',
    tenantId: 'store-eg-1',
    customerId: '+201012345678',
    channel: 'whatsapp',
    action: 'opt_in',
    exactWording: 'أوافق على استلام تحديثات الطلب عبر واتساب.',
    policyVersion: 'pdpl-2026-v1',
    recordedAt: '2026-12-24T08:00:00.000Z',
  });
  const bidiCheck = lintWhatsAppTemplate('تأكيد طلبك #ORD-2001 للرقم +96550000001 بنجاح.');
  const sampleCapi = new SettledCodCapiDispatcher();
  sampleCapi.recordInboundCtwaClick({
    orderId: 'ORD-DEMO-2001',
    phoneE164: '+96550000001',
    ctwaClid: 'ctwa_demo_965',
    capturedAt: '2026-12-23T12:00:00.000Z',
  });
  const sampleCapiDispatch = sampleCapi.dispatchSettledCod({
    orderId: 'ORD-DEMO-2001',
    phoneE164: '+96550000001',
    courierStatus: 'delivered',
    codCollectedMinor: 15750,
    currency: 'KWD',
    occurredAt: '2026-12-24T08:00:00.000Z',
    nowIso: '2026-12-24T08:30:00.000Z',
  });
  const sampleHoldout = assignHoldout({
    salt: 'growth-engine-v2',
    phoneE164: '+96550000001',
    experimentId: 'post_delivery_winback',
    holdoutPercent: RECOMMENDED_HOLDOUT_PCT.postDeliveryWinback,
  });

  async function copyAuditSnapshot() {
    const payload = {
      event: sampleEvent.inserted ? sampleEvent.row : null,
      consent_3yr_pdpl: sampleConsent,
      kwd_minor_units: { minor: toMinorUnits('15.750', 'KWD'), formatted: formatMinorUnits(15750, 'KWD') },
      bidi_lint: { issuesCaught: bidiCheck.issues.length, sanitized: bidiCheck.sanitized },
      capi_dispatch: sampleCapiDispatch,
      holdout_assignment: sampleHoldout,
    };
    try {
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      setCopiedAudit(true);
      setTimeout(() => setCopiedAudit(false), 2000);
    } catch {
      setCopiedAudit(false);
    }
  }

  return (
    <>
      <section className="hero">
        <p className="eyebrow">{t.eyebrow}</p>
        <h1>
          {t.titleLine1}
          <br />
          <em>{t.titleLine2}</em>
        </h1>
        <p className="lead">{t.lead}</p>
      </section>

      <section className="surface-card lab-section" aria-labelledby="adapters-heading">
        <h2 id="adapters-heading" className="card-heading">{t.adaptersHeading}</h2>
        <p className="muted-copy">{t.adaptersLead}</p>

        <div className="chips lab-chips">
          {ADAPTER_LIST.map(a => {
            const on = !disabledAdapters[a];
            return (
              <label key={a} className={`chip ${on ? 'on' : ''}`}>
                <input
                  type="checkbox"
                  checked={on}
                  onChange={() => setDisabledAdapters(prev => ({ ...prev, [a]: !prev[a] }))}
                />
                {t.adapters[a]}
              </label>
            );
          })}
          <label className={`chip chip-accent ${useKlaviyo ? 'on' : ''}`}>
            <input
              type="checkbox"
              checked={useKlaviyo}
              onChange={e => setUseKlaviyo(e.target.checked)}
              disabled={Boolean(disabledAdapters.email)}
            />
            {t.swapKlaviyo}
          </label>
        </div>

        <div className="lab-status-bar">
          <span>
            {t.journeyStatusLabel} <strong className="text-ok">{t.journeyIntact}</strong>
          </span>
          <span>
            {t.activeProviderLabel} <code dir="ltr">{activeEmailProvider}</code>
          </span>
        </div>
      </section>

      <section className="lab-section" aria-labelledby="safeguards-heading">
        <h2 id="safeguards-heading" className="card-heading">{t.safeguardsHeading}</h2>
        <p className="muted-copy section-sub">{t.safeguardsLead}</p>

        <div className="lab-grid">
          <article className="surface-card proof-card">
            <h3>{t.tests.state.title}</h3>
            <p className="muted-copy">{t.tests.state.desc}</p>
            <button type="button" className="btn-secondary" onClick={runStateTest}>
              {t.tests.state.button}
            </button>
            <p className={`proof-output ${stateTested ? 'out-block' : ''}`}>
              {stateTested ?? t.tests.state.idle}
            </p>
          </article>

          <article className="surface-card proof-card">
            <h3>{t.tests.dedupe.title}</h3>
            <p className="muted-copy">{t.tests.dedupe.desc}</p>
            <button type="button" className="btn-secondary" onClick={() => void runDedupeTest()}>
              {t.tests.dedupe.button}
            </button>
            <p className={`proof-output ${dedupeResult ? 'out-ok' : ''}`}>
              {dedupeResult ?? t.tests.dedupe.idle}
            </p>
          </article>

          <article className="surface-card proof-card">
            <h3>{t.tests.quiet.title}</h3>
            <p className="muted-copy">{t.tests.quiet.desc}</p>
            <div className="chips">
              {MARKETS.map(m => (
                <button
                  key={m}
                  type="button"
                  className={`chip ${market === m ? 'on' : ''}`}
                  onClick={() => setMarket(m)}
                >
                  {t.markets[m]}
                </button>
              ))}
            </div>
            {market === 'SA' && (
              <label className="check-row">
                <input type="checkbox" checked={isRamadan} onChange={e => setIsRamadan(e.target.checked)} />
                <span>{t.tests.quiet.ramadan}</span>
              </label>
            )}
            <p className={`proof-output ${quietCheck.allowed ? 'out-ok' : 'out-block'}`}>
              <bdi dir="ltr">{quietCheck.timeZone}</bdi> ({String(quietCheck.localHour).padStart(2, '0')}:30) ·{' '}
              {quietCheck.allowed ? 'Allowed' : 'Quiet hours blocked'} · {t.tests.quiet.confirmNote}
            </p>
          </article>

          <article className="surface-card proof-card">
            <h3>{t.tests.consent.title}</h3>
            <p className="muted-copy">{t.tests.consent.desc}</p>
            <div className="btn-row">
              <button type="button" className="btn-secondary" onClick={() => setOptedOut(false)}>
                {t.tests.consent.optInBtn}
              </button>
              <button type="button" className="btn-secondary" onClick={() => setOptedOut(true)}>
                {t.tests.consent.stopBtn}
              </button>
            </div>
            <p className={`proof-output ${consentCheck.allowed ? 'out-ok' : 'out-block'}`}>
              {consentCheck.allowed ? t.tests.consent.active : t.tests.consent.blocked}
            </p>
          </article>

          <article className="surface-card proof-card">
            <h3>{t.tests.template.title}</h3>
            <p className="muted-copy">{t.tests.template.desc}</p>
            <label className="check-row">
              <input type="checkbox" checked={addDiscount} onChange={e => setAddDiscount(e.target.checked)} />
              <span>{t.tests.template.toggle}</span>
            </label>
            <p className={`proof-output ${templateCheck.valid ? 'out-ok' : 'out-block'}`}>
              {templateCheck.valid ? t.tests.template.valid : t.tests.template.rejected}
            </p>
            <div className="rate-list" dir="ltr">
              {MARKETS.map(m => {
                const r = META_WHATSAPP_RATES_USD[m];
                return (
                  <span key={m} className="rate-pill">
                    {m}: ${r.utilityUsd.toFixed(4)} / ${r.marketingUsd.toFixed(4)}
                  </span>
                );
              })}
            </div>
            <p className="fine">{t.tests.template.rateNote}</p>
          </article>

          <article className="surface-card proof-card">
            <h3>{t.tests.priority.title}</h3>
            <p className="muted-copy">{t.tests.priority.desc}</p>
            <button type="button" className="btn-secondary" onClick={runPriorityTest}>
              {t.tests.priority.button}
            </button>
            <p className={`proof-output ${priorityOrder ? 'out-ok' : ''}`} dir="ltr">
              {priorityOrder ? priorityOrder.join(' → ') : t.tests.priority.idle}
            </p>
          </article>

          <article className="surface-card proof-card proof-wide">
            <h3>{t.tests.dlq.title}</h3>
            <p className="muted-copy">{t.tests.dlq.desc}</p>
            <button type="button" className="btn-secondary" onClick={() => void runDlqTest()}>
              {t.tests.dlq.button}
            </button>
            <p className={`proof-output ${dlqResult ? 'out-block' : ''}`}>
              {dlqResult ?? t.tests.dlq.idle}
            </p>
          </article>
        </div>
      </section>

      <section className="lab-section" aria-labelledby="chaos-heading">
        <h2 id="chaos-heading" className="card-heading">{t.chaosHeading}</h2>
        <p className="muted-copy section-sub">{t.chaosLead}</p>

        <div className="lab-grid">
          <article className="surface-card proof-card">
            <button type="button" className="btn-secondary" onClick={runOtoChaos}>
              {t.chaos.otoBtn}
            </button>
            <p className={`proof-output ${otoChaos ? 'out-block' : ''}`} dir="ltr">
              {otoChaos ?? t.chaos.otoIdle}
            </p>
          </article>

          <article className="surface-card proof-card">
            <button type="button" className="btn-secondary" onClick={() => void runCapChaos()}>
              {t.chaos.capBtn}
            </button>
            <p className={`proof-output ${capChaos ? 'out-ok' : ''}`} dir="ltr">
              {capChaos ?? t.chaos.capIdle}
            </p>
          </article>

          <article className="surface-card proof-card">
            <button type="button" className="btn-secondary" onClick={() => void runRerouteChaos()}>
              {t.chaos.rerouteBtn}
            </button>
            <p className={`proof-output ${rerouteChaos ? 'out-ok' : ''}`} dir="ltr">
              {rerouteChaos ?? t.chaos.rerouteIdle}
            </p>
          </article>

          <article className="surface-card proof-card">
            <button type="button" className="btn-secondary" onClick={runReplayChaos}>
              {t.chaos.replayBtn}
            </button>
            <p className={`proof-output ${replayChaos ? 'out-ok' : ''}`} dir="ltr">
              {replayChaos ?? t.chaos.replayIdle}
            </p>
          </article>
        </div>
      </section>

      <section className="surface-card lab-section" aria-labelledby="inspector-heading">
        <div className="outcome-head">
          <h2 id="inspector-heading" className="card-heading">{t.inspectorHeading}</h2>
          <button type="button" className="btn-secondary" onClick={() => void copyAuditSnapshot()}>
            {copiedAudit ? t.copiedAuditBtn : t.copyAuditBtn}
          </button>
        </div>
        <p className="muted-copy section-sub">{t.inspectorLead}</p>

        <dl className="inspector-list">
          <div>
            <dt>{t.inspectorLabels.eventRow}</dt>
            <dd dir="ltr">
              <code>
                {sampleEvent.inserted
                  ? `${sampleEvent.row.eventId} · ${sampleEvent.row.idempotencyKey} (UNIQUE)`
                  : 'duplicate'}
              </code>
            </dd>
          </div>
          <div>
            <dt>{t.inspectorLabels.consentRow}</dt>
            <dd dir="ltr">
              <code>
                {`${sampleConsent.consentId} · ${sampleConsent.policyVersion} · retainUntil=${sampleConsent.retainUntil.slice(0, 10)}`}
              </code>
            </dd>
          </div>
          <div>
            <dt>{t.inspectorLabels.kwdFormat}</dt>
            <dd dir="ltr">
              <code>{`toMinorUnits("15.750", "KWD") = ${toMinorUnits('15.750', 'KWD')} fils → ${formatMinorUnits(15750, 'KWD')}`}</code>
            </dd>
          </div>
          <div>
            <dt>{t.inspectorLabels.bidiCheck}</dt>
            <dd dir="ltr">
              <code>{`caught ${bidiCheck.issues.length} unisolated LTR tokens → wrapped in \\u2066…\\u2069`}</code>
            </dd>
          </div>
          <div>
            <dt>{t.inspectorLabels.capiKey}</dt>
            <dd dir="ltr">
              <code>
                {sampleCapiDispatch.status === 'dispatched'
                  ? `${sampleCapiDispatch.record.dispatchKey} · ${sampleCapiDispatch.record.actionSource} · ctwa_clid=${sampleCapiDispatch.record.ctwaClid}`
                  : sampleCapiDispatch.reason}
              </code>
            </dd>
          </div>
          <div>
            <dt>{t.inspectorLabels.holdoutRow}</dt>
            <dd dir="ltr">
              <code>
                {`bucket=${sampleHoldout.bucket}/99 · ${sampleHoldout.group} (${sampleHoldout.holdoutPercent}% winback holdout; confirm #1 = 0%)`}
              </code>
            </dd>
          </div>
        </dl>
      </section>

      <section className="surface-card tradeoff-card">
        <div className="outcome-head">
          <h2 className="card-heading small-heading">{t.tradeoffHeading}</h2>
          <span className="badge badge-done">{t.testsBadge}</span>
        </div>
        <p className="muted-copy">{t.tradeoffBody}</p>
        <p className="fine">{t.tradeoffSource}</p>
        <div className="tradeoff-actions">
          <button type="button" className="btn-secondary" onClick={onBackToStory}>
            {t.backToStory}
          </button>
        </div>
      </section>
    </>
  );
}
