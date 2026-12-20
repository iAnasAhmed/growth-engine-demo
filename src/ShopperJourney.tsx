import { useEffect, useState } from 'react';
import {
  createSimulatedAdapters,
  type AdapterName,
  type AdapterResult,
} from './engine/adapters';
import {
  runFullJourney,
  type CustomerReply,
  type JourneyRunResult,
} from './engine/journeyEngine';
import { transitionOrderState, type OrderTransitionResult } from './engine/orderState';
import { dispatchWithDedupe, InMemoryDedupeStore } from './engine/dedupeStore';
import { checkQuietHours, type MarketCode, type QuietHoursCheckResult } from './engine/quietHours';
import { ConsentRegistry, type ConsentCheckResult } from './engine/consent';
import { estimateMessageCost, validateTemplate, type TemplateValidationResult } from './engine/templates';
import { PriorityMessageQueue } from './engine/priorityQueue';
import { DeliveryTracker, type DeadLetterEntry } from './engine/deliveryQueue';
import {
  COPY,
  type DeliveryPreset,
  type FeedbackPreset,
  type Lang,
  type TimePreset,
} from './i18n';

const MARKETS: MarketCode[] = ['EG', 'KW', 'SA', 'AE'];
const TIMES: TimePreset[] = ['daytime', 'quiet_night', 'cairo_dst'];
const REPLIES: CustomerReply[] = ['confirm', 'change_address', 'cancel', 'silent'];
const DELIVERIES: DeliveryPreset[] = ['courier_delivered', 'shopify_fulfilled', 'pending', 'late_after_return'];
const FEEDBACKS: FeedbackPreset[] = ['routine', 'linked_complaint', 'unlinked_complaint'];
const ADAPTER_LIST: AdapterName[] = ['social', 'visits', 'whatsapp', 'email', 'feedback'];

function resolveTimestamp(market: MarketCode, timePreset: TimePreset): string {
  if (timePreset === 'cairo_dst') return '2026-07-15T19:30:00Z';
  const offsets: Record<MarketCode, number> = { EG: 2, KW: 3, SA: 3, AE: 4 };
  const targetLocalHour = timePreset === 'daytime' ? 14 : 22;
  const utcHour = (targetLocalHour - offsets[market] + 24) % 24;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `2026-01-15T${pad(utcHour)}:30:00Z`;
}

type RunSnapshot = {
  journey: JourneyRunResult;
  forwardCheck: OrderTransitionResult;
  quietMarketing: QuietHoursCheckResult;
  quietConfirm: QuietHoursCheckResult;
  consentWhatsApp: ConsentCheckResult;
  consentEmail: ConsentCheckResult;
  templateCheck: TemplateValidationResult;
  utilityCost: ReturnType<typeof estimateMessageCost>;
  marketingCost: ReturnType<typeof estimateMessageCost>;
  priorityOrder: string[];
  dedupeStore: InMemoryDedupeStore;
  dedupeSends: number;
  dedupeBlockedCount: number;
  lastDedupeLayer: 'webhook_event_id' | 'order_step' | null;
  deadLetters: readonly DeadLetterEntry[];
};

export function ShopperJourney({ lang }: { lang: Lang }) {
  const t = COPY[lang];

  const [market, setMarket] = useState<MarketCode>('KW');
  const [timePreset, setTimePreset] = useState<TimePreset>('daytime');
  const [isRamadan, setIsRamadan] = useState(false);
  const [reply, setReply] = useState<CustomerReply>('confirm');
  const [deliveryPreset, setDeliveryPreset] = useState<DeliveryPreset>('courier_delivered');
  const [feedbackPreset, setFeedbackPreset] = useState<FeedbackPreset>('routine');
  const [whatsappOptIn, setWhatsappOptIn] = useState(true);
  const [emailOptIn, setEmailOptIn] = useState(true);
  const [customerOptedOut, setCustomerOptedOut] = useState(false);
  const [addDiscountPromo, setAddDiscountPromo] = useState(false);
  const [disabledAdapters, setDisabledAdapters] = useState<Partial<Record<AdapterName, boolean>>>({});
  const [snapshot, setSnapshot] = useState<RunSnapshot | null>(null);

  async function executeJourney() {
    const at = resolveTimestamp(market, timePreset);
    const adapters = createSimulatedAdapters({ disabled: disabledAdapters, now: () => at });

    // Forward-only state check
    const forwardCheck =
      deliveryPreset === 'late_after_return'
        ? transitionOrderState('returned', 'delivered')
        : deliveryPreset === 'courier_delivered'
          ? transitionOrderState('confirmed', 'delivered')
          : transitionOrderState('placed', 'confirmed');

    // Consent registry
    const consent = new ConsentRegistry();
    if (whatsappOptIn) {
      consent.recordOptIn({
        customerId: 'CUST-DEMO-01',
        channel: 'whatsapp',
        grantedAt: '2026-12-20T09:00:00.000Z',
        exactWording: 'I agree to receive order updates on WhatsApp.',
      });
    }
    if (emailOptIn) {
      consent.recordOptIn({
        customerId: 'CUST-DEMO-01',
        channel: 'email',
        grantedAt: '2026-12-20T09:00:00.000Z',
        exactWording: 'I agree to receive post-delivery emails.',
      });
    }
    if (customerOptedOut) {
      consent.recordOptOut('CUST-DEMO-01', '2026-12-20T10:00:00.000Z');
    }

    const consentWhatsApp = consent.canSend({
      customerId: 'CUST-DEMO-01',
      channel: 'whatsapp',
      isMarketing: false,
      messageBody: 'Confirm order ORD-DEMO-2001.',
    });
    const consentEmail = consent.canSend({
      customerId: 'CUST-DEMO-01',
      channel: 'email',
      isMarketing: true,
      messageBody: 'How was your Weekend Roast? Reply STOP to unsubscribe.',
    });

    // Quiet hours
    const quietMarketing = checkQuietHours({ market, at, purpose: 'marketing', isRamadan });
    const quietConfirm = checkQuietHours({ market, at, purpose: 'order_confirmation', isRamadan });

    // Template rules & per-country Meta cost
    const templateBody = addDiscountPromo
      ? 'Confirm your COD order #2001 and enjoy 10% off your next order!'
      : 'Hi Nadia, please confirm your COD order #2001 for Weekend Roast.';
    const templateCheck = validateTemplate({
      category: 'utility_confirmation',
      body: templateBody,
      buttons: ['Confirm', 'Change address', 'Cancel'],
    });
    const utilityCost = estimateMessageCost(market, 'utility_confirmation');
    const marketingCost = estimateMessageCost(market, 'marketing');

    // Priority lane demonstration
    const queue = new PriorityMessageQueue<string>();
    queue.enqueue('marketing', 'M1', 'Promo');
    queue.enqueue('marketing', 'M2', 'Restock');
    queue.enqueue('confirmation', 'C1', 'Order #2001');
    queue.enqueue('confirmation', 'C2', 'Order #2002');
    const priorityOrder = queue.drainAll().map(item => item.id);

    // Build delivery event for journey engine
    const delivery =
      deliveryPreset === 'courier_delivered'
        ? { eventId: 'DEL-DEMO-2001', source: 'courier' as const, status: 'delivered' as const }
        : deliveryPreset === 'shopify_fulfilled'
          ? { eventId: 'SHP-FUL-2001', source: 'shopify' as const, status: 'fulfilled' as const }
          : deliveryPreset === 'late_after_return'
            ? { eventId: 'DEL-LATE-2001', source: 'courier' as const, status: 'returned' as const }
            : { eventId: 'DEL-PEND-2001', source: 'courier' as const, status: 'pending' as const };

    const feedbackResponse =
      feedbackPreset === 'routine'
        ? {
            id: 'FB-DEMO-2001',
            orderId: 'ORD-DEMO-2001',
            deliveryEventId: delivery.eventId,
            kind: 'routine' as const,
            rating: 5,
            comment: 'Arrived fresh and on time.',
          }
        : feedbackPreset === 'linked_complaint'
          ? {
              id: 'FB-COMP-2001',
              orderId: 'ORD-DEMO-2001',
              deliveryEventId: delivery.eventId,
              kind: 'complaint' as const,
              rating: 2,
              comment: 'The parcel arrived damaged.',
            }
          : {
              id: 'FB-UNLINKED-2001',
              orderId: null,
              deliveryEventId: delivery.eventId,
              kind: 'complaint' as const,
              rating: 2,
              comment: 'The parcel arrived damaged.',
            };

    const effectiveWhatsappOptIn = consentWhatsApp.allowed && templateCheck.valid;
    const effectiveEmailOptIn = consentEmail.allowed && quietMarketing.allowed;

    const journey = await runFullJourney(
      {
        order: {
          journeyId: 'jrn2026demo1',
          orderId: 'ORD-DEMO-2001',
          customerName: 'Nadia Al-Mansoor',
          phone: '+96550000001',
          email: 'nadia@example.test',
          product: 'Weekend Roast',
          address: 'Salmiya Block 4, Kuwait',
          whatsappOptIn: effectiveWhatsappOptIn,
          emailOptIn: effectiveEmailOptIn,
        },
        customerReply: reply,
        updatedAddress: 'Hawalli Street 12, Kuwait',
        delivery,
        feedbackResponse,
      },
      adapters,
    );

    const dedupeStore = new InMemoryDedupeStore();
    await dispatchWithDedupe(
      dedupeStore,
      { webhookEventId: delivery.eventId, orderId: 'ORD-DEMO-2001', step: 'follow_up_email' },
      async () => 'SENT-1',
    );

    setSnapshot({
      journey,
      forwardCheck,
      quietMarketing,
      quietConfirm,
      consentWhatsApp,
      consentEmail,
      templateCheck,
      utilityCost,
      marketingCost,
      priorityOrder,
      dedupeStore,
      dedupeSends: 1,
      dedupeBlockedCount: 0,
      lastDedupeLayer: null,
      deadLetters: [],
    });
  }

  useEffect(() => {
    void executeJourney();
    // Run an initial simulation on first mount so the page is immediately informative.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function replayDuplicate() {
    if (!snapshot) return;
    const eventId =
      deliveryPreset === 'courier_delivered'
        ? 'DEL-DEMO-2001'
        : deliveryPreset === 'shopify_fulfilled'
          ? 'SHP-FUL-2001'
          : deliveryPreset === 'late_after_return'
            ? 'DEL-LATE-2001'
            : 'DEL-PEND-2001';

    const res = await dispatchWithDedupe(
      snapshot.dedupeStore,
      { webhookEventId: eventId, orderId: 'ORD-DEMO-2001', step: 'follow_up_email' },
      async () => 'SHOULD-NOT-SEND',
    );
    if (!res.sent) {
      setSnapshot({
        ...snapshot,
        dedupeBlockedCount: snapshot.dedupeBlockedCount + 1,
        lastDedupeLayer: res.layer,
      });
    }
  }

  async function simulateDeadLetter() {
    if (!snapshot) return;
    const tracker = new DeliveryTracker();
    await tracker.sendWithRetry(
      { id: 'JOB-SIM-DLQ', orderId: 'ORD-DEMO-2001', channel: 'email', destination: 'test_inbox' },
      async () => {
        throw new Error('provider_timeout_503');
      },
      {
        maxAttempts: 3,
        baseDelayMs: 500,
        sleep: async () => {},
        now: () => '2026-12-20T12:05:00.000Z',
      },
    );
    setSnapshot({ ...snapshot, deadLetters: tracker.getDeadLetterList() });
  }

  function toggleAdapter(name: AdapterName) {
    setDisabledAdapters(prev => ({ ...prev, [name]: !prev[name] }));
  }

  function renderAdapterBadge<T>(res: AdapterResult<T>) {
    const label = t.statusText[res.status];
    return (
      <span className={`pill pill-${res.status}`}>
        {label} ({res.provider})
      </span>
    );
  }

  return (
    <>
      <section className="intro">
        <p className="eyebrow">{t.eyebrow}</p>
        <h1>
          {t.heroLine1}
          <br />
          <em>{t.heroLine2}</em>
        </h1>
        <p className="lead">{t.heroLead}</p>
      </section>

      <section className="card engine simulation-controls" aria-labelledby="controls-heading">
        <h2 id="controls-heading">{t.controlsTitle}</h2>

        <div className="controls-grid">
          <fieldset>
            <legend>{t.marketLegend}</legend>
            <div className="chips">
              {MARKETS.map(m => (
                <label key={m} className={`chip ${market === m ? 'on' : ''}`}>
                  <input type="radio" name="market" checked={market === m} onChange={() => setMarket(m)} />
                  {t.markets[m]}
                </label>
              ))}
            </div>
            {market === 'SA' && (
              <label className="check-row">
                <input type="checkbox" checked={isRamadan} onChange={e => setIsRamadan(e.target.checked)} />
                <span>{t.ramadanToggle}</span>
              </label>
            )}
          </fieldset>

          <fieldset>
            <legend>{t.timeLegend}</legend>
            <div className="chips">
              {TIMES.map(tp => (
                <label key={tp} className={`chip ${timePreset === tp ? 'on' : ''}`}>
                  <input type="radio" name="time" checked={timePreset === tp} onChange={() => setTimePreset(tp)} />
                  {t.times[tp]}
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend>{t.replyLegend}</legend>
            <div className="chips">
              {REPLIES.map(r => (
                <label key={r} className={`chip ${reply === r ? 'on' : ''}`}>
                  <input type="radio" name="reply" checked={reply === r} onChange={() => setReply(r)} />
                  {t.replies[r]}
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend>{t.deliveryLegend}</legend>
            <div className="chips">
              {DELIVERIES.map(d => (
                <label key={d} className={`chip ${deliveryPreset === d ? 'on' : ''}`}>
                  <input type="radio" name="delivery" checked={deliveryPreset === d} onChange={() => setDeliveryPreset(d)} />
                  {t.deliveries[d]}
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend>{t.feedbackLegend}</legend>
            <div className="chips">
              {FEEDBACKS.map(fb => (
                <label key={fb} className={`chip ${feedbackPreset === fb ? 'on' : ''}`}>
                  <input type="radio" name="feedback" checked={feedbackPreset === fb} onChange={() => setFeedbackPreset(fb)} />
                  {t.feedbacks[fb]}
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend>{t.safeguardsLegend}</legend>
            <div className="chips">
              <label className={`chip ${whatsappOptIn ? 'on' : ''}`}>
                <input type="checkbox" checked={whatsappOptIn} onChange={e => setWhatsappOptIn(e.target.checked)} />
                {t.optInWhatsapp}
              </label>
              <label className={`chip ${emailOptIn ? 'on' : ''}`}>
                <input type="checkbox" checked={emailOptIn} onChange={e => setEmailOptIn(e.target.checked)} />
                {t.optInEmail}
              </label>
              <label className={`chip ${customerOptedOut ? 'on' : ''}`}>
                <input type="checkbox" checked={customerOptedOut} onChange={e => setCustomerOptedOut(e.target.checked)} />
                {t.customerOptedOut}
              </label>
              <label className={`chip ${addDiscountPromo ? 'on' : ''}`}>
                <input type="checkbox" checked={addDiscountPromo} onChange={e => setAddDiscountPromo(e.target.checked)} />
                {t.addDiscountPromo}
              </label>
            </div>
          </fieldset>
        </div>

        <fieldset className="adapters-fieldset">
          <legend>{t.adaptersLegend}</legend>
          <div className="chips">
            {ADAPTER_LIST.map(a => {
              const isOn = !disabledAdapters[a];
              return (
                <label key={a} className={`chip ${isOn ? 'on' : ''}`}>
                  <input type="checkbox" checked={isOn} onChange={() => toggleAdapter(a)} />
                  {t.adapters[a]}
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="footer-row">
          <div className="simulation-buttons">
            <button type="button" className="primary" onClick={() => void executeJourney()}>
              {t.runJourney}
            </button>
            <button type="button" className="ghost" onClick={() => void replayDuplicate()} disabled={!snapshot}>
              {t.replayDuplicate}
            </button>
            <button type="button" className="ghost" onClick={() => void simulateDeadLetter()} disabled={!snapshot}>
              {t.simulateDeadLetter}
            </button>
          </div>
          <p className="fine">{t.resetNote}</p>
        </div>
      </section>

      {snapshot && (
        <div className="grid simulation-evidence">
          <section className="card" aria-labelledby="step1-heading">
            <h2 id="step1-heading">{t.cards.step1}</h2>
            <dl className="evidence">
              <div><dt>{t.labels.post}</dt><dd>{renderAdapterBadge(snapshot.journey.steps.social)}</dd></div>
              <div><dt>{t.labels.visit}</dt><dd>{renderAdapterBadge(snapshot.journey.steps.visit)}</dd></div>
              <div>
                <dt>{t.labels.utm}</dt>
                <dd>
                  {snapshot.journey.steps.visit.status === 'ok'
                    ? `${snapshot.journey.steps.visit.data.utmSource} / ${snapshot.journey.steps.visit.data.utmCampaign}`
                    : 'direct / unattributed'}
                </dd>
              </div>
            </dl>
          </section>

          <section className="card" aria-labelledby="step2-heading">
            <h2 id="step2-heading">{t.cards.step2}</h2>
            <dl className="evidence">
              <div><dt>{t.labels.confirmation}</dt><dd>{renderAdapterBadge(snapshot.journey.steps.whatsappConfirmation)}</dd></div>
              <div><dt>{t.labels.reminder}</dt><dd>{renderAdapterBadge(snapshot.journey.steps.whatsappReminder)}</dd></div>
              <div>
                <dt>{t.labels.savoHandoff}</dt>
                <dd>
                  {snapshot.journey.savoCallListHandoff
                    ? <span className="pill pill-warn">{t.statusText.queuedSavo}</span>
                    : t.statusText.none}
                </dd>
              </div>
            </dl>
          </section>

          <section className="card" aria-labelledby="step3-heading">
            <h2 id="step3-heading">{t.cards.step3}</h2>
            <dl className="evidence">
              <div><dt>{t.labels.orderState}</dt><dd className="delivery-value">{snapshot.journey.orderState}</dd></div>
              <div><dt>{t.labels.address}</dt><dd>{snapshot.journey.shippingAddress}</dd></div>
              <div>
                <dt>{t.labels.forwardRule}</dt>
                <dd>
                  {snapshot.forwardCheck.accepted
                    ? `${snapshot.forwardCheck.from} → ${snapshot.forwardCheck.to}`
                    : `${t.statusText.blocked}: ${snapshot.forwardCheck.reason}`}
                </dd>
              </div>
            </dl>
          </section>

          <section className="card" aria-labelledby="step4-heading">
            <h2 id="step4-heading">{t.cards.step4}</h2>
            <dl className="evidence">
              <div><dt>{t.labels.emailStatus}</dt><dd>{renderAdapterBadge(snapshot.journey.steps.followUpEmail)}</dd></div>
              <div>
                <dt>{t.labels.consentCheck}</dt>
                <dd>
                  {snapshot.consentEmail.allowed
                    ? <>{t.statusText.allowed} · <bdi dir="ltr">“{snapshot.consentEmail.record.exactWording}”</bdi></>
                    : `${t.statusText.blocked} (${snapshot.consentEmail.reason})`}
                </dd>
              </div>
              <div>
                <dt>{t.labels.quietHours}</dt>
                <dd>
                  {`${snapshot.quietMarketing.timeZone} (${String(snapshot.quietMarketing.localHour).padStart(2, '0')}:30) · ${
                    snapshot.quietMarketing.allowed ? t.statusText.allowed : t.statusText.blocked
                  } · ${t.statusText.exempt}`}
                </dd>
              </div>
            </dl>
          </section>

          <section className="card" aria-labelledby="step5-heading">
            <h2 id="step5-heading">{t.cards.step5}</h2>
            <dl className="evidence">
              <div><dt>{t.labels.feedbackReq}</dt><dd>{renderAdapterBadge(snapshot.journey.steps.feedbackRequest)}</dd></div>
              <div><dt>{t.labels.feedbackRes}</dt><dd>{renderAdapterBadge(snapshot.journey.steps.feedbackResponse)}</dd></div>
              <div>
                <dt>{t.labels.supportTask}</dt>
                <dd>
                  {snapshot.journey.supportTask
                    ? <span className="pill pill-warn">{t.statusText.oneSupportTask} ({snapshot.journey.supportTask.id})</span>
                    : t.statusText.zeroTasks}
                </dd>
              </div>
            </dl>
          </section>

          <section className="card" aria-labelledby="step6-heading">
            <h2 id="step6-heading">{t.cards.step6}</h2>
            <dl className="evidence">
              <div>
                <dt>{t.labels.dedupe}</dt>
                <dd>
                  {snapshot.dedupeBlockedCount > 0
                    ? `${t.statusText.dedupeBlocked} (${snapshot.dedupeBlockedCount}×, ${snapshot.lastDedupeLayer})`
                    : t.statusText.dedupeFirst}
                </dd>
              </div>
              <div>
                <dt>{t.labels.priorityLane}</dt>
                <dd>{snapshot.priorityOrder.join(' → ')}</dd>
              </div>
              <div>
                <dt>{t.labels.templateCheck}</dt>
                <dd>
                  {snapshot.templateCheck.valid
                    ? <span className="pill pill-ok">{t.statusText.templateValid}</span>
                    : <span className="pill pill-error">{t.statusText.templateRejected}</span>}
                </dd>
              </div>
              <div>
                <dt>{t.labels.messageCost}</dt>
                <dd>
                  {`${snapshot.utilityCost.countryLabel}: Utility $${snapshot.utilityCost.costUsd.toFixed(4)} · Marketing $${snapshot.marketingCost.costUsd.toFixed(4)}`}
                </dd>
              </div>
              <div>
                <dt>{t.labels.deadLetter}</dt>
                <dd>
                  {snapshot.deadLetters.length > 0
                    ? <span className="pill pill-error">{t.statusText.deadLetterRecorded}</span>
                    : t.statusText.deadLetterNone}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      )}
    </>
  );
}
