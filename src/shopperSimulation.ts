export const attribution = {
  post: 'Small-batch coffee for slow mornings.',
  source: 'bluesky',
  medium: 'social',
  campaign: 'kiln_weekend_roast',
  visit: 'VISIT-DEMO-01',
};

export const order = {
  id: 'KILN-DEMO-1042',
  shopper: 'Rowan Vale',
  product: 'Weekend Roast',
};

export type Delivery = 'delivered' | 'pending' | 'unknown';

export const scenarios = {
  delivered: { label: 'Delivered with WhatsApp opt-in', delivery: 'delivered', whatsappOptIn: true },
  noOptIn: { label: 'Delivered without WhatsApp opt-in', delivery: 'delivered', whatsappOptIn: false },
  pending: { label: 'Delivery pending', delivery: 'pending', whatsappOptIn: true },
  unknown: { label: 'Delivery unknown', delivery: 'unknown', whatsappOptIn: true },
} as const satisfies Record<string, { label: string; delivery: Delivery; whatsappOptIn: boolean }>;

export type Scenario = keyof typeof scenarios;
type Action = 'email' | 'whatsapp' | 'review';

export const feedbackExamples = {
  routine: { label: 'Routine feedback', kind: 'routine', rating: 5, comment: 'The roast arrived fresh and on time.' },
  damaged: { label: 'Damaged parcel', kind: 'delivery-issue', rating: 2, comment: 'The parcel arrived damaged.' },
  unlinked: { label: 'Damaged parcel with missing order link', kind: 'delivery-issue', rating: 2, comment: 'The parcel arrived damaged.' },
} as const;

export type FeedbackExample = keyof typeof feedbackExamples;

type FeedbackEvent = {
  id: string | null;
  orderId: string | null;
  deliveryEventId: string | null;
  kind: 'routine' | 'delivery-issue';
  rating: number;
  comment: string;
};

type StoreFollowUp = {
  id: string;
  orderId: string;
  feedbackId: string;
  nextStep: string;
};

type Journey = {
  attribution: typeof attribution;
  order: typeof order;
  whatsappOptIn: boolean;
  delivery: Delivery | null;
  deliveryEventId: string | null;
  actions: Action[];
  feedback: (FeedbackEvent & { linked: boolean }) | null;
  storeFollowUp: StoreFollowUp | null;
};

type DeliveryEvent = { id: string; status: Delivery };

function recordDelivery(journey: Journey, event: DeliveryEvent): Journey {
  // Each run models one delivery event for one order. Its replay leaves the evidence intact.
  if (journey.deliveryEventId === event.id) return journey;

  const actions: Action[] = [];
  if (event.status === 'delivered') {
    actions.push('email');
    if (journey.whatsappOptIn) actions.push('whatsapp');
    actions.push('review');
  }

  return {
    ...journey,
    delivery: event.status,
    deliveryEventId: event.id,
    actions,
    feedback: null,
    storeFollowUp: null,
  };
}

function deliveryEvent(scenario: Scenario): DeliveryEvent {
  return { id: `${order.id}/delivery/${scenario}`, status: scenarios[scenario].delivery };
}

export function recordFeedback(journey: Journey, event: FeedbackEvent): Journey {
  if (journey.delivery !== 'delivered' || journey.feedback?.id === event.id) return journey;

  const { id, orderId, deliveryEventId } = event;
  const linked = Boolean(id && orderId && deliveryEventId)
    && orderId === journey.order.id
    && deliveryEventId === journey.deliveryEventId;
  const storeFollowUp = linked && id && orderId && event.kind === 'delivery-issue'
    ? {
        id: `STORE/${id}`,
        orderId,
        feedbackId: id,
        nextStep: 'Review the delivery issue before replying to the shopper.',
      }
    : null;

  return { ...journey, feedback: { ...event, linked }, storeFollowUp };
}

export function runJourney(scenario: Scenario, example: FeedbackExample = 'routine'): Journey {
  const delivery = deliveryEvent(scenario);
  const journey = recordDelivery({
    attribution,
    order,
    whatsappOptIn: scenarios[scenario].whatsappOptIn,
    delivery: null,
    deliveryEventId: null,
    actions: [],
    feedback: null,
    storeFollowUp: null,
  }, delivery);
  const { kind, rating, comment } = feedbackExamples[example];

  return recordFeedback(journey, {
    id: `FEEDBACK-DEMO/${example}`,
    orderId: example === 'unlinked' ? null : order.id,
    deliveryEventId: delivery.id,
    kind,
    rating,
    comment,
  });
}

export function replayDelivery(journey: Journey, scenario: Scenario): Journey {
  return recordDelivery(journey, deliveryEvent(scenario));
}

export function replayFeedback(journey: Journey): Journey {
  return journey.feedback ? recordFeedback(journey, journey.feedback) : journey;
}
