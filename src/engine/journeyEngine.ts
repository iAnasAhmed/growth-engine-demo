import type {
  AdapterResult,
  AttributedVisit,
  EmailOutboxItem,
  FeedbackRecord,
  FeedbackRequestItem,
  FeedbackResponseInput,
  JourneyAdapters,
  SocialPost,
  WhatsAppConfirmationAction,
  WhatsAppOutboxItem,
} from './adapters.ts';

export type CustomerReply = WhatsAppConfirmationAction | 'silent';

export type DeliverySource = 'courier' | 'shopify';
export type DeliveryStatus = 'delivered' | 'fulfilled' | 'pending' | 'unknown' | 'returned';

export type OrderState =
  | 'placed'
  | 'confirmed'
  | 'address_updated'
  | 'cancelled'
  | 'awaiting_call'
  | 'delivered';

export type DemoOrderInput = {
  journeyId: string;
  orderId: string;
  customerName: string;
  phone: string;
  email: string;
  product: string;
  address: string;
  whatsappOptIn: boolean;
  emailOptIn: boolean;
  privacyOptOut?: boolean;
};

export type JourneyRunInput = {
  order: DemoOrderInput;
  customerReply: CustomerReply;
  updatedAddress?: string;
  delivery: {
    eventId: string;
    source: DeliverySource;
    status: DeliveryStatus;
  };
  feedbackResponse?: FeedbackResponseInput;
};

export type SavoCallListHandoff = {
  orderId: string;
  customerName: string;
  reason: 'silent_after_reminder';
  target: 'savo_call_list';
  status: 'queued_for_handoff';
};

export type SupportTask = {
  id: string;
  orderId: string;
  feedbackId: string;
  nextStep: string;
};

export type JourneyRunResult = {
  journeyId: string;
  orderId: string;
  orderState: OrderState;
  shippingAddress: string;
  steps: {
    social: AdapterResult<SocialPost>;
    visit: AdapterResult<AttributedVisit>;
    whatsappConfirmation: AdapterResult<WhatsAppOutboxItem>;
    whatsappReminder: AdapterResult<WhatsAppOutboxItem>;
    followUpEmail: AdapterResult<EmailOutboxItem>;
    feedbackRequest: AdapterResult<FeedbackRequestItem>;
    feedbackResponse: AdapterResult<FeedbackRecord>;
  };
  savoCallListHandoff: SavoCallListHandoff | null;
  supportTask: SupportTask | null;
};

const CONFIRMATION_BUTTONS = ['confirm', 'change_address', 'cancel'] as const;

async function safeCall<T>(
  adapter: { readonly name: string } | null | undefined,
  fallbackName: string,
  fn: () => Promise<AdapterResult<T>>,
): Promise<AdapterResult<T>> {
  if (!adapter) {
    return { status: 'disabled', provider: fallbackName, reason: 'adapter_disabled' };
  }
  try {
    return await fn();
  } catch (err) {
    return {
      status: 'error',
      provider: adapter.name,
      reason: err instanceof Error ? err.message : 'adapter_error',
    };
  }
}

export async function runFullJourney(
  input: JourneyRunInput,
  adapters: JourneyAdapters,
): Promise<JourneyRunResult> {
  const { order, customerReply, delivery } = input;
  let orderState: OrderState = 'placed';
  let shippingAddress = order.address;

  // Step 1: Social post -> UTM-tracked visit -> Order
  const social = await safeCall(adapters.social, 'social', () => adapters.social!.getCampaignPost());

  const utmSource = social.status === 'ok' ? social.data.utmSource : 'direct';
  const utmMedium = social.status === 'ok' ? social.data.utmMedium : 'none';
  const utmCampaign = social.status === 'ok' ? social.data.campaign : 'unattributed';

  const visit = await safeCall(adapters.visits, 'visits', () =>
    adapters.visits!.recordVisit({
      journeyId: order.journeyId,
      utmSource,
      utmMedium,
      utmCampaign,
      respectsPrivacySignal: order.privacyOptOut,
    }),
  );

  // Step 2: WhatsApp confirmation (Confirm / Change address / Cancel) + 1 reminder + Savo call list
  let whatsappConfirmation: AdapterResult<WhatsAppOutboxItem>;
  let whatsappReminder: AdapterResult<WhatsAppOutboxItem> = {
    status: 'skipped',
    provider: adapters.whatsapp?.name ?? 'whatsapp',
    reason: 'not_needed',
  };
  let savoCallListHandoff: SavoCallListHandoff | null = null;

  if (!order.whatsappOptIn) {
    whatsappConfirmation = {
      status: 'skipped',
      provider: adapters.whatsapp?.name ?? 'whatsapp',
      reason: 'missing_whatsapp_opt_in',
    };
    whatsappReminder = {
      status: 'skipped',
      provider: adapters.whatsapp?.name ?? 'whatsapp',
      reason: 'missing_whatsapp_opt_in',
    };
  } else {
    whatsappConfirmation = await safeCall(adapters.whatsapp, 'whatsapp', () =>
      adapters.whatsapp!.sendConfirmation({
        orderId: order.orderId,
        customerName: order.customerName,
        phone: order.phone,
        product: order.product,
        buttons: CONFIRMATION_BUTTONS,
      }),
    );

    if (customerReply === 'confirm') {
      orderState = 'confirmed';
    } else if (customerReply === 'change_address') {
      orderState = 'address_updated';
      if (input.updatedAddress?.trim()) {
        shippingAddress = input.updatedAddress.trim();
      }
    } else if (customerReply === 'cancel') {
      orderState = 'cancelled';
    } else {
      // Customer stayed silent: send at most 1 reminder, then queue for Savo's call list.
      whatsappReminder = await safeCall(adapters.whatsapp, 'whatsapp', () =>
        adapters.whatsapp!.sendReminder({
          orderId: order.orderId,
          customerName: order.customerName,
          phone: order.phone,
          reminderNumber: 1,
        }),
      );
      orderState = 'awaiting_call';
      savoCallListHandoff = {
        orderId: order.orderId,
        customerName: order.customerName,
        reason: 'silent_after_reminder',
        target: 'savo_call_list',
        status: 'queued_for_handoff',
      };
    }
  }

  // Step 3: Courier delivery gate (never trigger on Shopify "fulfilled", pending, unknown, or cancelled orders)
  const courierDelivered =
    orderState !== 'cancelled' &&
    delivery.source === 'courier' &&
    delivery.status === 'delivered';

  if (courierDelivered) {
    orderState = 'delivered';
  }

  const gateReason =
    orderState === 'cancelled'
      ? 'order_cancelled'
      : delivery.source !== 'courier'
        ? 'not_courier_delivered'
        : `delivery_${delivery.status}`;

  // Step 4: Follow-up email
  let followUpEmail: AdapterResult<EmailOutboxItem>;
  if (!courierDelivered) {
    followUpEmail = {
      status: 'skipped',
      provider: adapters.email?.name ?? 'email',
      reason: gateReason,
    };
  } else if (!order.emailOptIn) {
    followUpEmail = {
      status: 'skipped',
      provider: adapters.email?.name ?? 'email',
      reason: 'missing_email_opt_in',
    };
  } else {
    followUpEmail = await safeCall(adapters.email, 'email', () =>
      adapters.email!.sendFollowUp({
        orderId: order.orderId,
        customerName: order.customerName,
        email: order.email,
        product: order.product,
        includeOptOut: true,
      }),
    );
  }

  // Step 5: Feedback request (optional adapter)
  let feedbackRequest: AdapterResult<FeedbackRequestItem>;
  let feedbackResponse: AdapterResult<FeedbackRecord>;
  let supportTask: SupportTask | null = null;

  if (!courierDelivered) {
    feedbackRequest = {
      status: 'skipped',
      provider: adapters.feedback?.name ?? 'feedback',
      reason: gateReason,
    };
    feedbackResponse = {
      status: 'skipped',
      provider: adapters.feedback?.name ?? 'feedback',
      reason: gateReason,
    };
  } else {
    feedbackRequest = await safeCall(adapters.feedback, 'feedback', () =>
      adapters.feedback!.requestFeedback({
        orderId: order.orderId,
        deliveryEventId: delivery.eventId,
        customerName: order.customerName,
      }),
    );

    if (!input.feedbackResponse) {
      feedbackResponse = {
        status: 'skipped',
        provider: adapters.feedback?.name ?? 'feedback',
        reason: 'no_response_yet',
      };
    } else {
      feedbackResponse = await safeCall(adapters.feedback, 'feedback', () =>
        adapters.feedback!.recordResponse(input.feedbackResponse!, order.orderId, delivery.eventId),
      );

      // Step 6: Linked complaint creates 1 support task
      if (
        feedbackResponse.status === 'ok' &&
        feedbackResponse.data.linked &&
        feedbackResponse.data.kind === 'complaint' &&
        feedbackResponse.data.id
      ) {
        supportTask = {
          id: `SUPPORT/${feedbackResponse.data.id}`,
          orderId: order.orderId,
          feedbackId: feedbackResponse.data.id,
          nextStep: 'Review the delivery issue before replying to the shopper.',
        };
      }
    }
  }

  return {
    journeyId: order.journeyId,
    orderId: order.orderId,
    orderState,
    shippingAddress,
    steps: {
      social,
      visit,
      whatsappConfirmation,
      whatsappReminder,
      followUpEmail,
      feedbackRequest,
      feedbackResponse,
    },
    savoCallListHandoff,
    supportTask,
  };
}
