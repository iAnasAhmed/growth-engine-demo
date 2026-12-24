import type { CanonicalCourierStatus } from './courierAdapters.ts';
import { CURRENCY_DECIMALS, type MenaCurrency } from './menaFormat.ts';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export type CtwaClickRecord = {
  orderId: string;
  phoneE164: string;
  ctwaClid: string;
  capturedAt: string;
};

export type SettledCodCapiInput = {
  orderId: string;
  phoneE164: string;
  courierStatus: CanonicalCourierStatus;
  codCollectedMinor: number | null;
  currency: MenaCurrency;
  occurredAt: string;
  nowIso?: string;
};

export type CapiDispatchRecord = {
  dispatchKey: string;
  orderId: string;
  eventName: 'Purchase';
  actionSource: 'business_messaging' | 'website';
  ctwaClid: string | null;
  currency: MenaCurrency;
  valueMajor: number;
  eventTimeSec: number;
  dispatchedAt: string;
};

export type CapiDispatchResult =
  | { status: 'dispatched'; record: CapiDispatchRecord }
  | {
      status: 'withheld';
      reason:
        | 'courier_not_delivered'
        | 'missing_cod_amount'
        | 'event_older_than_7_days'
        | 'duplicate_capi_dispatch';
    };

/**
 * Settled-COD Meta CAPI Dispatcher:
 * - Captures single-shot referral.ctwa_clid on first inbound WhatsApp message.
 * - Fires Purchase ONLY when courier confirms delivered / cod.settled (withheld on refused/RTO).
 * - Enforces Meta's 7-day age ceiling (prevents stale events from rejecting a batch).
 * - Enforces local capi_dispatches uniqueness because Meta does not dedupe business_messaging events.
 */
export class SettledCodCapiDispatcher {
  private readonly ctwaByOrder = new Map<string, CtwaClickRecord>();
  private readonly dispatches = new Map<string, CapiDispatchRecord>();

  recordInboundCtwaClick(input: CtwaClickRecord): boolean {
    const orderId = input.orderId.trim();
    const clid = input.ctwaClid.trim();
    if (!orderId || !clid) return false;
    // Single-shot field: preserve the very first captured ctwa_clid for the order.
    if (this.ctwaByOrder.has(orderId)) return false;
    this.ctwaByOrder.set(orderId, { ...input, orderId, ctwaClid: clid });
    return true;
  }

  getCtwaClick(orderId: string): CtwaClickRecord | null {
    return this.ctwaByOrder.get(orderId.trim()) ?? null;
  }

  dispatchSettledCod(input: SettledCodCapiInput): CapiDispatchResult {
    // 1. Only courier-confirmed delivered orders may fire Purchase
    if (input.courierStatus !== 'delivered') {
      return { status: 'withheld', reason: 'courier_not_delivered' };
    }

    if (input.codCollectedMinor == null || input.codCollectedMinor <= 0) {
      return { status: 'withheld', reason: 'missing_cod_amount' };
    }

    // 2. Enforce Meta's strict 7-day ceiling (one stale event rejects the entire batch)
    const eventMs = Date.parse(input.occurredAt);
    const nowMs = Date.parse(input.nowIso ?? new Date().toISOString());
    if (Number.isNaN(eventMs) || Number.isNaN(nowMs) || nowMs - eventMs > SEVEN_DAYS_MS) {
      return { status: 'withheld', reason: 'event_older_than_7_days' };
    }

    // 3. Local capi_dispatches uniqueness (Meta does not dedupe business_messaging events)
    const orderId = input.orderId.trim();
    const dispatchKey = `${orderId}::Purchase`;
    if (this.dispatches.has(dispatchKey)) {
      return { status: 'withheld', reason: 'duplicate_capi_dispatch' };
    }

    const ctwa = this.ctwaByOrder.get(orderId) ?? null;
    const decimals = CURRENCY_DECIMALS[input.currency];
    const valueMajor = Number((input.codCollectedMinor / 10 ** decimals).toFixed(decimals));

    const record: CapiDispatchRecord = {
      dispatchKey,
      orderId,
      eventName: 'Purchase',
      actionSource: ctwa ? 'business_messaging' : 'website',
      ctwaClid: ctwa ? ctwa.ctwaClid : null,
      currency: input.currency,
      valueMajor,
      eventTimeSec: Math.floor(eventMs / 1000),
      dispatchedAt: new Date(nowMs).toISOString(),
    };

    this.dispatches.set(dispatchKey, record);
    return { status: 'dispatched', record };
  }

  listDispatches(): readonly CapiDispatchRecord[] {
    return [...this.dispatches.values()];
  }
}
