export type AdapterName = 'social' | 'visits' | 'whatsapp' | 'email' | 'feedback';

export type AdapterResult<T> =
  | { status: 'ok'; provider: string; data: T }
  | { status: 'disabled'; provider: string; reason: string }
  | { status: 'skipped'; provider: string; reason: string }
  | { status: 'error'; provider: string; reason: string };

export type SocialPost = {
  id: string;
  network: string;
  text: string;
  campaign: string;
  utmSource: string;
  utmMedium: string;
  publishedAt: string;
};

export type VisitInput = {
  journeyId: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  respectsPrivacySignal?: boolean;
};

export type AttributedVisit = {
  visitId: string;
  journeyId: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  recordedAt: string;
};

export type WhatsAppConfirmationAction = 'confirm' | 'change_address' | 'cancel';

export type WhatsAppConfirmationInput = {
  orderId: string;
  customerName: string;
  phone: string;
  product: string;
  buttons: readonly [WhatsAppConfirmationAction, WhatsAppConfirmationAction, WhatsAppConfirmationAction];
};

export type WhatsAppReminderInput = {
  orderId: string;
  customerName: string;
  phone: string;
  reminderNumber: 1;
};

export type WhatsAppOutboxItem = {
  messageId: string;
  orderId: string;
  kind: 'confirmation' | 'reminder';
  to: string;
  destination: 'simulated_outbox';
  buttons?: readonly WhatsAppConfirmationAction[];
  sentAt: string;
};

export type FollowUpEmailInput = {
  orderId: string;
  customerName: string;
  email: string;
  product: string;
  includeOptOut: boolean;
};

export type EmailOutboxItem = {
  emailId: string;
  orderId: string;
  to: string;
  subject: string;
  destination: 'test_inbox';
  includeOptOut: boolean;
  sentAt: string;
};

export type FeedbackRequestInput = {
  orderId: string;
  deliveryEventId: string;
  customerName: string;
};

export type FeedbackRequestItem = {
  requestId: string;
  orderId: string;
  deliveryEventId: string;
  sentAt: string;
};

export type FeedbackResponseInput = {
  id: string | null;
  orderId: string | null;
  deliveryEventId: string | null;
  kind: 'routine' | 'complaint';
  rating: number;
  comment: string;
};

export type FeedbackRecord = FeedbackResponseInput & {
  linked: boolean;
  recordedAt: string;
};

export interface SocialAdapter {
  readonly name: string;
  getCampaignPost(): Promise<AdapterResult<SocialPost>>;
}

export interface VisitsAdapter {
  readonly name: string;
  recordVisit(input: VisitInput): Promise<AdapterResult<AttributedVisit>>;
}

export interface WhatsAppAdapter {
  readonly name: string;
  sendConfirmation(input: WhatsAppConfirmationInput): Promise<AdapterResult<WhatsAppOutboxItem>>;
  sendReminder(input: WhatsAppReminderInput): Promise<AdapterResult<WhatsAppOutboxItem>>;
}

export interface EmailAdapter {
  readonly name: string;
  sendFollowUp(input: FollowUpEmailInput): Promise<AdapterResult<EmailOutboxItem>>;
}

export interface FeedbackAdapter {
  readonly name: string;
  requestFeedback(input: FeedbackRequestInput): Promise<AdapterResult<FeedbackRequestItem>>;
  recordResponse(input: FeedbackResponseInput, expectedOrderId: string, expectedDeliveryEventId: string): Promise<AdapterResult<FeedbackRecord>>;
}

export type JourneyAdapters = {
  social: SocialAdapter | null;
  visits: VisitsAdapter | null;
  whatsapp: WhatsAppAdapter | null;
  email: EmailAdapter | null;
  feedback?: FeedbackAdapter | null;
};

const TEST_EMAIL_DOMAINS = ['@example.test', '@example.com', '@test.local'];

export function isTestEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  return TEST_EMAIL_DOMAINS.some(domain => normalized.endsWith(domain));
}

export function createSimulatedAdapters(options?: {
  disabled?: Partial<Record<AdapterName, boolean>>;
  now?: () => string;
}): JourneyAdapters {
  const disabled = options?.disabled ?? {};
  const now = options?.now ?? (() => '2026-12-20T12:00:00.000Z');

  const social: SocialAdapter | null = disabled.social
    ? null
    : {
        name: 'postiz-sim',
        async getCampaignPost() {
          return {
            status: 'ok',
            provider: 'postiz-sim',
            data: {
              id: 'POST-DEMO-01',
              network: 'bluesky',
              text: 'Small-batch coffee for slow mornings.',
              campaign: 'kiln_weekend_roast',
              utmSource: 'bluesky',
              utmMedium: 'social',
              publishedAt: now(),
            },
          };
        },
      };

  const visits: VisitsAdapter | null = disabled.visits
    ? null
    : {
        name: 'openpanel-sim',
        async recordVisit(input) {
          if (input.respectsPrivacySignal) {
            return {
              status: 'skipped',
              provider: 'openpanel-sim',
              reason: 'privacy_signal_opt_out',
            };
          }
          return {
            status: 'ok',
            provider: 'openpanel-sim',
            data: {
              visitId: `VISIT-${input.journeyId}`,
              journeyId: input.journeyId,
              utmSource: input.utmSource,
              utmMedium: input.utmMedium,
              utmCampaign: input.utmCampaign,
              recordedAt: now(),
            },
          };
        },
      };

  const whatsapp: WhatsAppAdapter | null = disabled.whatsapp
    ? null
    : {
        name: 'whatsapp-outbox-sim',
        async sendConfirmation(input) {
          return {
            status: 'ok',
            provider: 'whatsapp-outbox-sim',
            data: {
              messageId: `WA-CONF-${input.orderId}`,
              orderId: input.orderId,
              kind: 'confirmation',
              to: input.phone,
              destination: 'simulated_outbox',
              buttons: input.buttons,
              sentAt: now(),
            },
          };
        },
        async sendReminder(input) {
          return {
            status: 'ok',
            provider: 'whatsapp-outbox-sim',
            data: {
              messageId: `WA-REM-${input.orderId}-1`,
              orderId: input.orderId,
              kind: 'reminder',
              to: input.phone,
              destination: 'simulated_outbox',
              sentAt: now(),
            },
          };
        },
      };

  const email: EmailAdapter | null = disabled.email
    ? null
    : {
        name: 'usesend-sim',
        async sendFollowUp(input) {
          if (!isTestEmail(input.email)) {
            return {
              status: 'error',
              provider: 'usesend-sim',
              reason: 'non_test_email_blocked',
            };
          }
          return {
            status: 'ok',
            provider: 'usesend-sim',
            data: {
              emailId: `MAIL-${input.orderId}`,
              orderId: input.orderId,
              to: input.email,
              subject: `How is your ${input.product}?`,
              destination: 'test_inbox',
              includeOptOut: input.includeOptOut,
              sentAt: now(),
            },
          };
        },
      };

  const feedback: FeedbackAdapter | null = disabled.feedback
    ? null
    : {
        name: 'formbricks-sim',
        async requestFeedback(input) {
          return {
            status: 'ok',
            provider: 'formbricks-sim',
            data: {
              requestId: `FB-REQ-${input.orderId}`,
              orderId: input.orderId,
              deliveryEventId: input.deliveryEventId,
              sentAt: now(),
            },
          };
        },
        async recordResponse(input, expectedOrderId, expectedDeliveryEventId) {
          const linked = Boolean(input.id && input.orderId && input.deliveryEventId)
            && input.orderId === expectedOrderId
            && input.deliveryEventId === expectedDeliveryEventId;
          return {
            status: 'ok',
            provider: 'formbricks-sim',
            data: {
              ...input,
              linked,
              recordedAt: now(),
            },
          };
        },
      };

  return { social, visits, whatsapp, email, feedback };
}
