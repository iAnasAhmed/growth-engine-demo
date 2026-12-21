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
  estimateMessageCost,
  META_WHATSAPP_RATES_USD,
  validateTemplate,
} from '../engine/templates';
import { PriorityMessageQueue } from '../engine/priorityQueue';
import { DeliveryTracker } from '../engine/deliveryQueue';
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
            sentAt: '2026-12-21T12:00:00.000Z',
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

  // 2. 7 Safeguards interactive proofs
  const [stateTested, setStateTested] = useState<string | null>(null);
  const [dedupeResult, setDedupeResult] = useState<string | null>(null);
  const [market, setMarket] = useState<MarketCode>('SA');
  const [isRamadan, setIsRamadan] = useState(false);
  const [optedOut, setOptedOut] = useState(false);
  const [addDiscount, setAddDiscount] = useState(false);
  const [priorityOrder, setPriorityOrder] = useState<string[] | null>(null);
  const [dlqResult, setDlqResult] = useState<string | null>(null);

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

  // Quiet hours evaluated live for 19:30 UTC (July 15 -> Cairo DST 22:30, Riyadh 22:30, Dubai 23:30, Kuwait 22:30)
  const quietCheck = checkQuietHours({
    market,
    at: '2026-07-15T19:30:00Z',
    purpose: 'marketing',
    isRamadan,
  });

  // Consent evaluated live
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

  // Template guard evaluated live
  const templateCheck = validateTemplate({
    category: 'utility_confirmation',
    body: addDiscount
      ? 'Confirm order #2001 and get 10% off your next bag!'
      : 'Confirm your COD order #2001 for Weekend Roast.',
    buttons: ['Confirm', 'Change address', 'Cancel'],
  });
  const rateEG = estimateMessageCost('EG', 'utility_confirmation');
  const rateEGMarketing = estimateMessageCost('EG', 'marketing');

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
      { maxAttempts: 3, baseDelayMs: 500, sleep: async () => {}, now: () => '2026-12-21T12:00:00.000Z' },
    );
    if (tracker.getDeadLetterList().length === 1) {
      setDlqResult(t.tests.dlq.result);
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
            <p className="fine">
              {t.tests.template.rateNote} (EG: ${rateEG.costUsd.toFixed(4)} vs ${rateEGMarketing.costUsd.toFixed(4)})
            </p>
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
