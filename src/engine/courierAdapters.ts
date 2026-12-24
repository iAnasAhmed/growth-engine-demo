import { toMinorUnits, type MenaCurrency } from './menaFormat.ts';

export type CourierProvider = 'bosta' | 'oto';

export type CanonicalCourierStatus =
  | 'in_transit'
  | 'out_for_delivery'
  | 'delivered'
  | 'rescheduled'
  | 'refused_open_box'
  | 'returning_to_origin'
  | 'returned'
  | 'failed_terminated'
  | 'awb_error'
  | 'unknown';

export type CanonicalCourierEvent = {
  courier: CourierProvider;
  webhookEventId: string;
  orderId: string;
  status: CanonicalCourierStatus;
  allowsPostDeliveryFollowUp: boolean;
  codCollectedMinor: number | null;
  currency: MenaCurrency | null;
  exceptionCode: number | null;
  occurredAt: string;
  rawState: string;
};

export interface CourierWebhookAdapter {
  readonly courier: CourierProvider;
  parseWebhook(payload: Record<string, unknown>): CanonicalCourierEvent;
}

/**
 * Bosta (Egypt) courier adapter:
 * - State 41 is reused: SEND -> out_for_delivery; RTO/EXCHANGE -> returning_to_origin.
 * - State 45 (Delivered) carries the collected COD amount.
 * - exceptionCode 4 = "customer wants to open shipment" (refusal/NDR).
 * - State 48 = auto-terminated after 3 failed delivery attempts.
 */
export const bostaCourierAdapter: CourierWebhookAdapter = {
  courier: 'bosta',
  parseWebhook(payload) {
    const orderId = String(payload.businessReference ?? payload.orderId ?? payload.trackingNumber ?? 'unknown');
    const type = String(payload.type ?? 'SEND').toUpperCase();
    const state = Number(payload.state);
    const exceptionCode = payload.exceptionCode != null ? Number(payload.exceptionCode) : null;
    const occurredAt = String(payload.timeStamp ?? payload.updatedAt ?? new Date().toISOString());
    const webhookEventId = String(payload._id ?? `bosta-${orderId}-${type}-${state}-${occurredAt}`);

    let status: CanonicalCourierStatus = 'unknown';
    let allowsPostDeliveryFollowUp = false;
    let codCollectedMinor: number | null = null;
    let currency: MenaCurrency | null = null;

    if (exceptionCode === 4) {
      status = 'refused_open_box';
    } else if (state === 41) {
      status = type === 'SEND' ? 'out_for_delivery' : 'returning_to_origin';
    } else if (state === 45) {
      status = 'delivered';
      allowsPostDeliveryFollowUp = type === 'SEND';
      if (payload.cod != null) {
        currency = 'EGP';
        codCollectedMinor = toMinorUnits(String(payload.cod), 'EGP');
      }
    } else if (state === 46) {
      status = 'returning_to_origin';
    } else if (state === 47) {
      status = 'returned';
    } else if (state === 48) {
      status = 'failed_terminated';
    } else if (state === 20 || state === 24) {
      status = 'in_transit';
    }

    return {
      courier: 'bosta',
      webhookEventId,
      orderId,
      status,
      allowsPostDeliveryFollowUp,
      codCollectedMinor,
      currency,
      exceptionCode,
      occurredAt,
      rawState: `${type}:${Number.isNaN(state) ? 'unknown' : state}`,
    };
  },
};

/**
 * OTO (GCC) courier aggregator adapter:
 * - Handles shipmentError (missing zip/city carrier handoff failure)
 * - Normalizes GCC courier statuses cleanly; unknown statuses never throw.
 */
export const otoCourierAdapter: CourierWebhookAdapter = {
  courier: 'oto',
  parseWebhook(payload) {
    const orderId = String(payload.orderId ?? payload.order_id ?? 'unknown');
    const eventType = String(payload.eventType ?? payload.event ?? 'statusUpdate');
    const rawStatus = String(payload.status ?? '').trim();
    const normalized = rawStatus.toLowerCase().replace(/[\s_-]+/g, '');
    const occurredAt = String(payload.timestamp ?? new Date().toISOString());
    const webhookEventId = String(payload.webhookId ?? payload.eventId ?? `oto-${orderId}-${eventType}-${rawStatus}-${occurredAt}`);

    let status: CanonicalCourierStatus = 'unknown';
    let allowsPostDeliveryFollowUp = false;

    if (eventType === 'shipmentError' || normalized === 'shipmenterror') {
      status = 'awb_error';
    } else if (normalized === 'delivered') {
      status = 'delivered';
      allowsPostDeliveryFollowUp = true;
    } else if (normalized === 'outfordelivery') {
      status = 'out_for_delivery';
    } else if (normalized === 'intransit' || normalized === 'pickedup') {
      status = 'in_transit';
    } else if (normalized === 'rescheduled') {
      status = 'rescheduled';
    } else if (normalized === 'rto' || normalized === 'returnintransit') {
      status = 'returning_to_origin';
    } else if (normalized === 'returned') {
      status = 'returned';
    } else if (normalized === 'canceled' || normalized === 'cancelled' || normalized === 'terminated') {
      status = 'failed_terminated';
    }

    const currencyRaw = String(payload.currency ?? '').toUpperCase();
    const currency: MenaCurrency | null =
      currencyRaw === 'KWD' || currencyRaw === 'SAR' || currencyRaw === 'AED' || currencyRaw === 'EGP'
        ? currencyRaw
        : null;
    const codCollectedMinor =
      status === 'delivered' && payload.codAmount != null && currency
        ? toMinorUnits(String(payload.codAmount), currency)
        : null;

    return {
      courier: 'oto',
      webhookEventId,
      orderId,
      status,
      allowsPostDeliveryFollowUp,
      codCollectedMinor,
      currency,
      exceptionCode: null,
      occurredAt,
      rawState: `${eventType}:${rawStatus || 'none'}`,
    };
  },
};

const TERMINAL_COURIER_STATUSES = new Set<CanonicalCourierStatus>(['returned', 'failed_terminated']);

const COURIER_RANK: Record<CanonicalCourierStatus, number> = {
  unknown: 0,
  awb_error: 1,
  in_transit: 2,
  rescheduled: 3,
  out_for_delivery: 4,
  refused_open_box: 5,
  returning_to_origin: 6,
  delivered: 7,
  returned: 8,
  failed_terminated: 8,
};

export type CourierGuardResult =
  | { accepted: true; event: CanonicalCourierEvent }
  | { accepted: false; reason: 'duplicate_webhook' | 'out_of_order_regression' | 'terminal_locked'; currentStatus: CanonicalCourierStatus };

/**
 * Protects against duplicate and out-of-order courier webhooks (common in OTO/Bosta).
 */
export class CourierStatusGuard {
  private readonly seenWebhookIds = new Set<string>();
  private readonly latestStatus = new Map<string, CanonicalCourierStatus>();

  ingest(event: CanonicalCourierEvent): CourierGuardResult {
    const current = this.latestStatus.get(event.orderId) ?? 'unknown';

    if (this.seenWebhookIds.has(event.webhookEventId)) {
      return { accepted: false, reason: 'duplicate_webhook', currentStatus: current };
    }

    if (TERMINAL_COURIER_STATUSES.has(current)) {
      this.seenWebhookIds.add(event.webhookEventId);
      return { accepted: false, reason: 'terminal_locked', currentStatus: current };
    }

    // Do not allow an older in_transit/out_for_delivery event to regress delivered/returning
    if (COURIER_RANK[event.status] < COURIER_RANK[current] && event.status !== 'returned') {
      this.seenWebhookIds.add(event.webhookEventId);
      return { accepted: false, reason: 'out_of_order_regression', currentStatus: current };
    }

    this.seenWebhookIds.add(event.webhookEventId);
    this.latestStatus.set(event.orderId, event.status);
    return { accepted: true, event };
  }

  getStatus(orderId: string): CanonicalCourierStatus {
    return this.latestStatus.get(orderId) ?? 'unknown';
  }
}
