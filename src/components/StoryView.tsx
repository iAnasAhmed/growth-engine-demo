import { useEffect, useState } from 'react';
import { createSimulatedAdapters } from '../engine/adapters';
import {
  runFullJourney,
  type CustomerReply,
  type JourneyRunResult,
} from '../engine/journeyEngine';
import { COPY, type Lang, type StoryScenarioId } from '../i18n';

const SCENARIO_IDS: StoryScenarioId[] = ['confirmed', 'silent', 'blocked_shopify', 'damaged'];
const REPLY_OPTIONS: CustomerReply[] = ['confirm', 'change_address', 'cancel', 'silent'];

type StoryConfig = {
  reply: CustomerReply;
  deliverySource: 'courier' | 'shopify';
  deliveryStatus: 'delivered' | 'fulfilled' | 'pending';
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
  damaged: {
    reply: 'confirm',
    deliverySource: 'courier',
    deliveryStatus: 'delivered',
    feedbackKind: 'complaint',
  },
};

export function StoryView({
  lang,
  onOpenEngineerLab,
}: {
  lang: Lang;
  onOpenEngineerLab: () => void;
}) {
  const t = COPY[lang].story;
  const [scenario, setScenario] = useState<StoryScenarioId>('confirmed');
  const [reply, setReply] = useState<CustomerReply>('confirm');
  const [result, setResult] = useState<JourneyRunResult | null>(null);

  const preset = SCENARIO_PRESETS[scenario];

  useEffect(() => {
    let active = true;
    const deliveryEventId =
      preset.deliverySource === 'shopify'
        ? 'SHP-FUL-2001'
        : preset.deliveryStatus === 'delivered'
          ? 'DEL-DEMO-2001'
          : 'DEL-PEND-2001';

    const effectiveStatus =
      reply === 'silent' ? 'pending' : preset.deliveryStatus;
    const effectiveSource =
      reply === 'silent' ? 'courier' : preset.deliverySource;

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
    setScenario(id);
    setReply(SCENARIO_PRESETS[id].reply);
  }

  const courierDelivered = result?.orderState === 'delivered';
  const emailSent = result?.steps.followUpEmail.status === 'ok';
  const isCancelled = reply === 'cancel';
  const isSilent = reply === 'silent';
  const isShopifyOnly = !isCancelled && !isSilent && preset.deliverySource === 'shopify';

  const heldReason = isCancelled
    ? t.emailHeldReasons.cancelled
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
      tone: courierDelivered ? ('done' as const) : isCancelled ? ('cancelled' as const) : ('held' as const),
      statusLabel: courierDelivered
        ? t.stepStatus.done
        : isCancelled
          ? t.stepStatus.cancelled
          : t.stepStatus.held,
    },
    {
      key: 'email',
      title: t.steps.email.title,
      tool: t.steps.email.tool,
      tone: emailSent ? ('done' as const) : isCancelled ? ('cancelled' as const) : ('held' as const),
      statusLabel: emailSent
        ? t.stepStatus.done
        : isCancelled
          ? t.stepStatus.cancelled
          : t.stepStatus.held,
    },
    {
      key: 'feedback',
      title: t.steps.feedback.title,
      tool: t.steps.feedback.tool,
      tone: courierDelivered ? ('done' as const) : isCancelled ? ('cancelled' as const) : ('held' as const),
      statusLabel: courierDelivered
        ? t.stepStatus.done
        : isCancelled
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
        <div className="scenario-grid">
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
