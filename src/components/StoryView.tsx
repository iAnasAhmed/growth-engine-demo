import { useEffect, useState } from 'react';
import { createSimulatedAdapters } from '../engine/adapters';
import {
  runFullJourney,
  type CustomerReply,
  type JourneyRunResult,
} from '../engine/journeyEngine';
import { compareFlowVsBotCost } from '../engine/templates';
import { buildCodConfirmationFlow, parseFlowReply } from '../engine/whatsappFlow';
import { bostaCourierAdapter } from '../engine/courierAdapters';
import { SettledCodCapiDispatcher } from '../engine/capiDispatcher';
import { COPY, type Lang, type StoryScenarioId } from '../i18n';

const SCENARIO_IDS: StoryScenarioId[] = ['confirmed', 'silent', 'blocked_shopify', 'refused_rto', 'damaged'];
const REPLY_OPTIONS: CustomerReply[] = ['confirm', 'change_address', 'cancel', 'silent'];
const COST_MARKETS = ['KW', 'SA', 'EG'] as const;

type StoryConfig = {
  reply: CustomerReply;
  deliverySource: 'courier' | 'shopify';
  deliveryStatus: 'delivered' | 'fulfilled' | 'pending' | 'returned';
  feedbackKind: 'routine' | 'complaint';
};

const SCENARIO_PRESETS: Record<StoryScenarioId, StoryConfig> = {
  confirmed: {
    reply: 'confirm',
    deliverySource: 'courier',
    deliveryStatus: 'delivered',
    feedbackKind: 'routine',
  },
  silent: {
    reply: 'silent',
    deliverySource: 'courier',
    deliveryStatus: 'pending',
    feedbackKind: 'routine',
  },
  blocked_shopify: {
    reply: 'confirm',
    deliverySource: 'shopify',
    deliveryStatus: 'fulfilled',
    feedbackKind: 'routine',
  },
  refused_rto: {
    reply: 'confirm',
    deliverySource: 'courier',
    deliveryStatus: 'returned',
    feedbackKind: 'routine',
  },
  damaged: {
    reply: 'confirm',
    deliverySource: 'courier',
    deliveryStatus: 'delivered',
    feedbackKind: 'complaint',
  },
};

export function StoryView({
  lang,
  scenario,
  onScenarioChange,
  onOpenEngineerLab,
}: {
  lang: Lang;
  scenario: StoryScenarioId;
  onScenarioChange: (next: StoryScenarioId) => void;
  onOpenEngineerLab: () => void;
}) {
  const t = COPY[lang].story;
  const [reply, setReply] = useState<CustomerReply>(SCENARIO_PRESETS[scenario].reply);
  const [result, setResult] = useState<JourneyRunResult | null>(null);

  // Interactive 1-screen Endpointless WhatsApp Flow sheet
  const [flowOpen, setFlowOpen] = useState(false);
  const [shortAddrInput, setShortAddrInput] = useState('RRRD2929');
  const [rescheduleDate, setRescheduleDate] = useState('2026-12-27');
  const [flowResultNote, setFlowResultNote] = useState<string | null>(null);

  const preset = SCENARIO_PRESETS[scenario];

  useEffect(() => {
    let active = true;
    const deliveryEventId =
      preset.deliverySource === 'shopify'
        ? 'SHP-FUL-2001'
        : preset.deliveryStatus === 'delivered'
          ? 'DEL-DEMO-2001'
          : preset.deliveryStatus === 'returned'
            ? 'BOSTA-EX4-2001'
            : 'DEL-PEND-2001';

    const effectiveStatus = reply === 'silent' ? 'pending' : preset.deliveryStatus;
    const effectiveSource = reply === 'silent' ? 'courier' : preset.deliverySource;

    void runFullJourney(
      {
        order: {
          journeyId: 'jrn2026story',
          orderId: 'ORD-DEMO-2001',
          customerName: 'Nadia Al-Mansoor',
          phone: '+96550000001',
          email: 'nadia@example.test',
          product: 'Weekend Roast',
          address: 'Salmiya Block 4, Kuwait',
          whatsappOptIn: true,
          emailOptIn: true,
        },
        customerReply: reply,
        updatedAddress: 'Hawalli Street 12, Kuwait',
        delivery: {
          eventId: deliveryEventId,
          source: effectiveSource,
          status: effectiveStatus,
        },
        feedbackResponse: {
          id: preset.feedbackKind === 'complaint' ? 'FB-COMP-2001' : 'FB-DEMO-2001',
          orderId: 'ORD-DEMO-2001',
          deliveryEventId,
          kind: preset.feedbackKind,
          rating: preset.feedbackKind === 'complaint' ? 2 : 5,
          comment:
            preset.feedbackKind === 'complaint'
              ? 'The parcel arrived damaged.'
              : 'Arrived fresh and on time.',
        },
      },
      createSimulatedAdapters(),
    ).then(res => {
      if (active) setResult(res);
    });

    return () => {
      active = false;
    };
  }, [scenario, reply, preset.deliverySource, preset.deliveryStatus, preset.feedbackKind]);

  function pickScenario(id: StoryScenarioId) {
    onScenarioChange(id);
    setReply(SCENARIO_PRESETS[id].reply);
    setFlowResultNote(null);
  }

  function submitWhatsAppFlow() {
    const flowPayload = buildCodConfirmationFlow({
      flowId: 'FLOW-COD-GCC-1',
      orderId: 'ORD-DEMO-2001',
      customerName: 'Nadia Al-Mansoor',
      codTotalFormatted: '15.750 KWD',
      city: 'Salmiya',
      currentAddress: 'Salmiya Block 4, Kuwait',
      shortAddress: shortAddrInput,
      locale: lang,
    });
    const parsed = parseFlowReply(
      JSON.stringify(
        shortAddrInput.trim()
          ? {
              flow_token: flowPayload.flowToken,
              action: 'change_address',
              short_address: shortAddrInput.trim(),
              updated_address: `National Short Address ${shortAddrInput.trim().toUpperCase()}`,
            }
          : {
              flow_token: flowPayload.flowToken,
              action: 'reschedule',
              delivery_date: rescheduleDate,
            },
      ),
    );

    if (parsed.ok) {
      setReply('change_address');
      if (parsed.action === 'change_address') {
        setFlowResultNote(
          `${t.flowSavedPrefix} ${parsed.flowId} / ${parsed.orderId} → ${parsed.shortAddress ?? parsed.updatedAddress}`,
        );
      } else if (parsed.action === 'reschedule') {
        setFlowResultNote(
          `${t.flowSavedPrefix} ${parsed.flowId} / ${parsed.orderId} → ${parsed.deliveryDate}`,
        );
      }
    } else {
      setFlowResultNote(`Flow validation: ${parsed.reason}`);
    }
  }

  const courierDelivered = result?.orderState === 'delivered';
  const emailSent = result?.steps.followUpEmail.status === 'ok';
  const isCancelled = reply === 'cancel';
  const isSilent = reply === 'silent';
  const isRefusedRto = !isCancelled && !isSilent && scenario === 'refused_rto';
  const isShopifyOnly = !isCancelled && !isSilent && preset.deliverySource === 'shopify';

  // Run real Bosta + Settled-COD Meta CAPI dispatcher to compute live CAPI signal status
  const bostaEvent = isRefusedRto
    ? bostaCourierAdapter.parseWebhook({
        _id: 'BOSTA-EX4-2001',
        businessReference: 'ORD-DEMO-2001',
        type: 'SEND',
        state: 41,
        exceptionCode: 4,
      })
    : null;

  const capi = new SettledCodCapiDispatcher();
  capi.recordInboundCtwaClick({
    orderId: 'ORD-DEMO-2001',
    phoneE164: '+96550000001',
    ctwaClid: 'ctwa_demo_965',
    capturedAt: '2026-12-23T12:00:00.000Z',
  });
  const capiResult = capi.dispatchSettledCod({
    orderId: 'ORD-DEMO-2001',
    phoneE164: '+96550000001',
    courierStatus: isRefusedRto
      ? (bostaEvent?.status ?? 'refused_open_box')
      : courierDelivered
        ? 'delivered'
        : 'out_for_delivery',
    codCollectedMinor: 15750,
    currency: 'KWD',
    occurredAt: '2026-12-24T08:00:00.000Z',
    nowIso: '2026-12-24T08:30:00.000Z',
  });
  const capiDispatched = capiResult.status === 'dispatched';

  const heldReason = isCancelled
    ? t.emailHeldReasons.cancelled
    : isRefusedRto
      ? t.emailHeldReasons.refused_rto
      : isShopifyOnly
        ? t.emailHeldReasons.shopify
        : t.emailHeldReasons.pending;

  const timelineItems = [
    {
      key: 'social',
      title: t.steps.social.title,
      tool: t.steps.social.tool,
      tone: 'done' as const,
      statusLabel: t.stepStatus.done,
    },
    {
      key: 'visit',
      title: t.steps.visit.title,
      tool: t.steps.visit.tool,
      tone: 'done' as const,
      statusLabel: t.stepStatus.done,
    },
    {
      key: 'whatsapp',
      title: t.steps.whatsapp.title,
      tool: t.steps.whatsapp.tool,
      tone: isCancelled ? ('cancelled' as const) : isSilent ? ('waiting' as const) : ('done' as const),
      statusLabel: isCancelled
        ? t.stepStatus.cancelled
        : isSilent
          ? t.stepStatus.waiting
          : t.stepStatus.done,
    },
    {
      key: 'delivery',
      title: t.steps.delivery.title,
      tool: t.steps.delivery.tool,
      tone: courierDelivered
        ? ('done' as const)
        : isCancelled || isRefusedRto
          ? ('cancelled' as const)
          : ('held' as const),
      statusLabel: courierDelivered
        ? t.stepStatus.done
        : isCancelled || isRefusedRto
          ? t.stepStatus.cancelled
          : t.stepStatus.held,
    },
    {
      key: 'email',
      title: t.steps.email.title,
      tool: t.steps.email.tool,
      tone: emailSent
        ? ('done' as const)
        : isCancelled || isRefusedRto
          ? ('cancelled' as const)
          : ('held' as const),
      statusLabel: emailSent
        ? t.stepStatus.done
        : isCancelled || isRefusedRto
          ? t.stepStatus.cancelled
          : t.stepStatus.held,
    },
    {
      key: 'feedback',
      title: t.steps.feedback.title,
      tool: t.steps.feedback.tool,
      tone: courierDelivered
        ? ('done' as const)
        : isCancelled || isRefusedRto
          ? ('cancelled' as const)
          : ('held' as const),
      statusLabel: courierDelivered
        ? t.stepStatus.done
        : isCancelled || isRefusedRto
          ? t.stepStatus.cancelled
          : t.stepStatus.held,
    },
  ];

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

      <section className="scenarios-block" aria-labelledby="scenarios-heading">
        <p id="scenarios-heading" className="section-label">{t.scenariosLabel}</p>
        <div className="scenario-grid scenario-grid-5">
          {SCENARIO_IDS.map(id => {
            const active = scenario === id;
            return (
              <button
                key={id}
                type="button"
                className={`scenario-card ${active ? 'active' : ''}`}
                onClick={() => pickScenario(id)}
                aria-pressed={active}
              >
                <span className="scenario-title">{t.scenarios[id].title}</span>
                <span className="scenario-sub">{t.scenarios[id].subtitle}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="stage-grid">
        <div className="surface-card">
          <h2 className="card-heading">{t.timelineHeading}</h2>
          <ol className="timeline">
            {timelineItems.map((item, idx) => (
              <li key={item.key} className={`timeline-item tone-${item.tone}`}>
                <span className="step-num">{idx + 1}</span>
                <div className="step-body">
                  <div className="step-top">
                    <span className="step-title">{item.title}</span>
                    <span className={`badge badge-${item.tone}`}>{item.statusLabel}</span>
                  </div>
                  <span className="tool-chip">{item.tool}</span>
                </div>
              </li>
            ))}
          </ol>

          <div className="cost-strip">
            <p className="cost-strip-title">{t.costStripTitle}</p>
            <div className="cost-strip-grid" dir="ltr">
              {COST_MARKETS.map(m => {
                const cmp = compareFlowVsBotCost(m, 4);
                return (
                  <div key={m} className="cost-cell">
                    <strong>{m}</strong>
                    <span>{t.costFlowLabel}: ${cmp.oneStepFlowUsd.toFixed(4)}</span>
                    <span>{t.costBotLabel}: ${cmp.multiTurnBotUsd.toFixed(4)}</span>
                    <span className="text-ok">{t.costSavedLabel}: ${cmp.savedPerOrderUsd.toFixed(4)}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="preview-stack">
          <div className="surface-card wa-card">
            <div className="wa-head">
              <div>
                <h2 className="card-heading small-heading">{t.waHeader}</h2>
                <p className="fine">{t.waSubheader}</p>
              </div>
            </div>

            <div className="wa-thread">
              <div className="wa-bubble wa-in">
                <p>{t.waBody}</p>
                <p className="wa-hint">{t.waHint}</p>
                <div className="wa-actions">
                  {REPLY_OPTIONS.map(opt => (
                    <button
                      key={opt}
                      type="button"
                      className={`wa-btn ${reply === opt ? 'selected' : ''}`}
                      onClick={() => setReply(opt)}
                      aria-pressed={reply === opt}
                    >
                      {t.waButtons[opt]}
                    </button>
                  ))}
                </div>

                <div className="flow-drawer-wrap">
                  <button
                    type="button"
                    className="btn-secondary flow-toggle-btn"
                    onClick={() => setFlowOpen(o => !o)}
                    aria-expanded={flowOpen}
                  >
                    {t.flowToggleLabel}
                  </button>

                  {flowOpen && (
                    <div className="flow-sheet">
                      <p className="flow-sheet-title" dir="ltr">{t.flowTitle}</p>
                      <label className="flow-field">
                        <span>{t.flowShortAddrLabel}</span>
                        <input
                          type="text"
                          value={shortAddrInput}
                          onChange={e => setShortAddrInput(e.target.value)}
                          placeholder="RRRD2929"
                          dir="ltr"
                        />
                      </label>
                      <label className="flow-field">
                        <span>{t.flowDateLabel}</span>
                        <input
                          type="date"
                          value={rescheduleDate}
                          onChange={e => setRescheduleDate(e.target.value)}
                          dir="ltr"
                        />
                      </label>
                      <button type="button" className="btn-primary flow-submit" onClick={submitWhatsAppFlow}>
                        {t.flowSubmitBtn}
                      </button>
                      {flowResultNote && <p className="proof-output out-ok" dir="ltr">{flowResultNote}</p>}
                    </div>
                  )}
                </div>
              </div>

              {reply !== 'silent' ? (
                <div className="wa-bubble wa-out">
                  <span className="wa-reply-label">{t.waCustomerReplyLabel}</span>{' '}
                  <strong>{t.waButtons[reply]}</strong>
                  {reply === 'change_address' && (
                    <p className="wa-address-note">{t.waUpdatedAddress}</p>
                  )}
                </div>
              ) : (
                <div className="wa-bubble wa-in wa-reminder">
                  <p>{t.waReminderBubble}</p>
                </div>
              )}
            </div>
          </div>

          {result?.savoCallListHandoff && (
            <div className="surface-card outcome-card tone-warn-card">
              <div className="outcome-head">
                <h3 className="outcome-title">{t.savoTitle}</h3>
                <span className="badge badge-waiting">{t.savoBadge}</span>
              </div>
              <p className="outcome-copy">{t.savoBody}</p>
            </div>
          )}

          <div className={`surface-card outcome-card ${emailSent ? 'tone-ok-card' : 'tone-muted-card'}`}>
            <div className="outcome-head">
              <h3 className="outcome-title">{t.emailCardTitle}</h3>
              <span className={`badge ${emailSent ? 'badge-done' : 'badge-held'}`}>
                {emailSent ? t.emailSentBadge : t.emailHeldBadge}
              </span>
            </div>
            {emailSent ? (
              <div className="email-preview">
                <p className="email-subject">{t.emailSubject}</p>
                <p className="outcome-copy">{t.emailBody}</p>
                <p className="fine">{t.emailFooter}</p>
              </div>
            ) : (
              <p className="outcome-copy">{heldReason}</p>
            )}
          </div>

          <div className={`surface-card outcome-card ${capiDispatched ? 'tone-ok-card' : 'tone-warn-card'}`}>
            <div className="outcome-head">
              <h3 className="outcome-title">{t.capiTitle}</h3>
              <span className={`badge ${capiDispatched ? 'badge-done' : 'badge-cancelled'}`}>
                {capiDispatched ? t.capiSentBadge : t.capiWithheldBadge}
              </span>
            </div>
            <p className="outcome-copy">{capiDispatched ? t.capiSentBody : t.capiWithheldBody}</p>
          </div>

          {result?.supportTask && (
            <div className="surface-card outcome-card tone-warn-card">
              <div className="outcome-head">
                <h3 className="outcome-title">{t.supportTitle}</h3>
                <span className="badge badge-waiting">{t.supportBadge}</span>
              </div>
              <p className="outcome-copy">{t.supportBody}</p>
            </div>
          )}
        </div>
      </section>

      <section className="surface-card engineer-cta">
        <div>
          <h2 className="card-heading small-heading">{t.ctaTitle}</h2>
          <p className="muted-copy">{t.ctaBody}</p>
        </div>
        <button type="button" className="btn-primary" onClick={onOpenEngineerLab}>
          {t.ctaButton}
        </button>
      </section>
    </>
  );
}
