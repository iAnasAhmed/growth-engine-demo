import { useState } from 'react';
import {
  attribution, feedbackExamples, replayDelivery, replayFeedback, runJourney, scenarios,
  type FeedbackExample, type Scenario,
} from './shopperSimulation';

const choices = Object.entries(scenarios) as [Scenario, (typeof scenarios)[Scenario]][];

const feedbackChoices = Object.keys(feedbackExamples) as FeedbackExample[];

export function ShopperJourney() {
  const [feedbackExample, setFeedbackExample] = useState<FeedbackExample>('routine');
  const [feedbackReplayed, setFeedbackReplayed] = useState(false);
  const [scenario, setScenario] = useState<Scenario>('delivered');
  const [journey, setJourney] = useState<ReturnType<typeof runJourney> | null>(null);
  const [replayMessage, setReplayMessage] = useState('');
  const deliveryConfirmed = journey?.delivery === 'delivered';
  const deliveryReason = journey?.delivery === 'pending' ? 'Delivery is pending' : 'Delivery status is unknown';

  function selectScenario(next: Scenario) {
    setScenario(next);
    clearResult();
  }

  function selectFeedback(next: FeedbackExample) {
    setFeedbackExample(next);
    clearResult();
  }

  function clearResult() {
    setJourney(null);
    setReplayMessage('');
    setFeedbackReplayed(false);
  }

  function run() {
    setJourney(runJourney(scenario, feedbackExample));
    setReplayMessage('');
    setFeedbackReplayed(false);
  }

  function replay() {
    if (!journey) return;
    const replayed = replayDelivery(journey, scenario);
    setJourney(replayed);
    if (replayed === journey) {
      setReplayMessage(`Duplicate delivery event ignored. ${journey.actions.length} simulated outreach actions total.`);
    }
  }

  function replayShopperFeedback() {
    if (!journey) return;
    const replayed = replayFeedback(journey);
    setJourney(replayed);
    setFeedbackReplayed(replayed === journey);
  }

  return (
    <>
      <section className="intro">
        <p className="eyebrow">Shopper simulation</p>
        <h1>From social post<br /><em>to shopper feedback.</em></h1>
        <p className="lead">Trace a fictional coffee order from its Bluesky campaign through delivery, follow-up eligibility, and feedback. All events and outcomes are simulated in this browser.</p>
      </section>

      <section className="card engine simulation-controls" aria-labelledby="scenario-heading">
        <h2 id="scenario-heading">Choose a delivery scenario</h2>
        <fieldset>
          <legend>Delivery and WhatsApp opt-in</legend>
          <div className="chips">
            {choices.map(([key, choice]) => (
              <label key={key} className={`chip ${scenario === key ? 'on' : ''}`}>
                <input type="radio" name="scenario" checked={scenario === key} onChange={() => selectScenario(key)} />
                {choice.label}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="feedback-options">
          <legend>Private shopper feedback</legend>
          <div className="chips">
            {feedbackChoices.map(key => (
              <label key={key} className={`chip ${feedbackExample === key ? 'on' : ''}`}>
                <input type="radio" name="feedback-example" checked={feedbackExample === key} onChange={() => selectFeedback(key)} />
                {feedbackExamples[key].label}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="footer-row">
          <div className="simulation-buttons">
            <button className="primary" onClick={run}>Run simulated journey</button>
            {journey && <button className="ghost" onClick={replay}>Replay delivery event</button>}
          </div>
          <p className="fine" role="status">
            {replayMessage || (journey && `${journey.actions.length} simulated outreach actions recorded.`)}
          </p>
        </div>
      </section>

      <div className="grid simulation-evidence">
        <section className="card" aria-labelledby="attribution-heading">
          <h2 id="attribution-heading">1. Social and visit</h2>
          <blockquote className="post">
            <p>{attribution.post}</p>
            <footer>Bluesky · Scheduled post fixture</footer>
          </blockquote>
          {journey && (
            <dl className="evidence">
              <div><dt>Attributed visit</dt><dd>{journey.attribution.visit}</dd></div>
              <div><dt>Source / medium</dt><dd>{journey.attribution.source} / {journey.attribution.medium}</dd></div>
              <div><dt>Campaign</dt><dd>{journey.attribution.campaign}</dd></div>
            </dl>
          )}
        </section>

        <section className="card" aria-labelledby="order-heading">
          <h2 id="order-heading">2. Order and delivery</h2>
          {journey ? (
            <dl className="evidence">
              <div><dt>Fictional order</dt><dd>{journey.order.id} · {journey.order.product}</dd></div>
              <div><dt>Shopper</dt><dd>{journey.order.shopper}</dd></div>
              <div><dt>Delivery</dt><dd className="delivery-value">{journey.delivery}</dd></div>
              <div><dt>WhatsApp opt-in</dt><dd>{journey.whatsappOptIn ? 'Recorded' : 'Missing'}</dd></div>
            </dl>
          ) : <p className="fine">Run the journey to record the order and its delivery status.</p>}
        </section>

        <section className="card" aria-labelledby="follow-up-heading">
          <h2 id="follow-up-heading">3. Test follow-up</h2>
          {journey ? (
            <dl className="evidence">
              <div><dt>Email</dt><dd>{journey.actions.includes('email') ? 'Eligible · simulation scheduled' : `Suppressed · ${deliveryReason}`}</dd></div>
              <div><dt>WhatsApp</dt><dd>{journey.actions.includes('whatsapp') ? 'Eligible · simulation scheduled' : `Suppressed · ${deliveryConfirmed ? 'Missing opt-in' : deliveryReason}`}</dd></div>
            </dl>
          ) : <p className="fine">Email and WhatsApp eligibility will appear here.</p>}
        </section>

        <section className="card" aria-labelledby="feedback-heading">
          <h2 id="feedback-heading">4. Review and feedback</h2>
          {journey ? (
            <>
              <dl className="evidence">
                <div><dt>Review request</dt><dd>{journey.actions.includes('review') ? 'Eligible · simulation scheduled' : `Suppressed · ${deliveryReason}`}</dd></div>
                <div><dt>Private shopper feedback</dt><dd>{journey.feedback ? <>{journey.feedback.rating}/5 · “{journey.feedback.comment}”</> : 'Awaiting confirmed delivery'}</dd></div>
                {journey.feedback && (
                  <div><dt>Simulated internal follow-up</dt><dd>{
                    journey.storeFollowUp ? '1 item for the store team'
                      : journey.feedback.linked ? '0 items · Routine feedback' : '0 items · Order link unverified'
                  }</dd></div>
                )}
                {journey.storeFollowUp && (
                  <>
                    <div><dt>Store task</dt><dd>{journey.storeFollowUp.id}</dd></div>
                    <div><dt>Matched evidence</dt><dd>{journey.storeFollowUp.orderId} · {journey.storeFollowUp.feedbackId}</dd></div>
                    <div><dt>Next step</dt><dd>{journey.storeFollowUp.nextStep}</dd></div>
                  </>
                )}
              </dl>
              {journey.feedback && (
                <div className="footer-row">
                  <button className="ghost" onClick={replayShopperFeedback}>Replay shopper feedback</button>
                  <p className="fine" role="status">{feedbackReplayed && (
                    journey.storeFollowUp ? 'Duplicate feedback ignored. Still 1 simulated internal item.'
                      : 'Duplicate feedback ignored. Still 0 simulated internal items.'
                  )}</p>
                </div>
              )}
            </>
          ) : <p className="fine">The review decision and any simulated response will appear here.</p>}
        </section>
      </div>

      {journey && (
        <section className="card simulation-takeaway" aria-labelledby="takeaway-heading">
          <h2 id="takeaway-heading">Operator takeaway</h2>
          <p className="muted">
            The {journey.attribution.source} campaign is linked to order {journey.order.id}. {
              !deliveryConfirmed
                ? 'Check the delivery record before scheduling either follow-up channel or a review request.'
                : journey.whatsappOptIn
                  ? 'Delivery and WhatsApp opt-in support both follow-up channels.'
                  : 'Email and the review request can proceed after delivery. Keep WhatsApp off until the shopper opts in.'
            }
          </p>
        </section>
      )}
    </>
  );
}
