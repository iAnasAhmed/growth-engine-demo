export type SendStep =
  | 'whatsapp_confirmation'
  | 'whatsapp_reminder'
  | 'follow_up_email'
  | 'feedback_request';

export type DedupeClaimInput = {
  webhookEventId: string;
  orderId: string;
  step: SendStep;
};

export type DedupeClaimResult =
  | { allowed: true }
  | { allowed: false; layer: 'webhook_event_id' | 'order_step' };

export interface DedupeStore {
  claim(input: DedupeClaimInput): DedupeClaimResult;
}

/**
 * Browser-safe atomic in-memory two-layer dedupe store.
 * Checks and records both layers synchronously before any async send begins,
 * so concurrent replays of the same event at the same moment still send once.
 */
export class InMemoryDedupeStore implements DedupeStore {
  private readonly seenWebhookEvents = new Set<string>();
  private readonly sentOrderSteps = new Set<string>();

  claim(input: DedupeClaimInput): DedupeClaimResult {
    const eventKey = input.webhookEventId.trim();
    const orderStepKey = `${input.orderId.trim()}::${input.step}`;

    if (this.seenWebhookEvents.has(eventKey)) {
      return { allowed: false, layer: 'webhook_event_id' };
    }
    if (this.sentOrderSteps.has(orderStepKey)) {
      return { allowed: false, layer: 'order_step' };
    }

    this.seenWebhookEvents.add(eventKey);
    this.sentOrderSteps.add(orderStepKey);
    return { allowed: true };
  }
}

export type DedupeDispatchResult<T> =
  | { sent: true; value: T }
  | { sent: false; layer: 'webhook_event_id' | 'order_step' };

export async function dispatchWithDedupe<T>(
  store: DedupeStore,
  input: DedupeClaimInput,
  send: () => Promise<T>,
): Promise<DedupeDispatchResult<T>> {
  const claim = store.claim(input);
  if (!claim.allowed) {
    return { sent: false, layer: claim.layer };
  }
  const value = await send();
  return { sent: true, value };
}
