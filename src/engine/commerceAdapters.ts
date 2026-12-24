import {
  normalizeMenaCity,
  normalizeMenaPhone,
  toMinorUnits,
  type MenaCountry,
  type MenaCurrency,
} from './menaFormat.ts';

export type CommercePlatform = 'shopify' | 'salla' | 'zid';

export type CanonicalCommerceEvent =
  | {
      kind: 'order_created';
      platform: CommercePlatform;
      webhookEventId: string;
      orderId: string;
      isCod: boolean;
      currency: MenaCurrency;
      totalMinor: number;
      customerName: string;
      phoneE164: string | null;
      city: string;
      address: string;
      shortAddress: string | null;
      occurredAt: string;
    }
  | {
      kind: 'address_updated';
      platform: CommercePlatform;
      webhookEventId: string;
      orderId: string;
      city: string;
      address: string;
      shortAddress: string | null;
      occurredAt: string;
    }
  | {
      kind: 'delivery_confirmed';
      platform: CommercePlatform;
      webhookEventId: string;
      orderId: string;
      occurredAt: string;
    }
  | {
      kind: 'order_partially_reversed';
      platform: CommercePlatform;
      webhookEventId: string;
      orderId: string;
      occurredAt: string;
    }
  | {
      kind: 'ignored_non_delivery';
      platform: CommercePlatform;
      webhookEventId: string;
      orderId: string;
      reason: string;
    };

export interface CommerceWebhookAdapter {
  readonly platform: CommercePlatform;
  parseWebhook(
    topic: string,
    headers: Record<string, string | undefined>,
    payload: Record<string, unknown>,
    defaultCountry: MenaCountry,
  ): CanonicalCommerceEvent;
}

function headerLookup(headers: Record<string, string | undefined>, name: string): string | undefined {
  const lower = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === lower) return v;
  }
  return undefined;
}

function asCurrency(raw: unknown): MenaCurrency {
  const code = String(raw ?? 'SAR').toUpperCase();
  if (code === 'KWD' || code === 'SAR' || code === 'AED' || code === 'EGP') return code;
  return 'SAR';
}

function asRecord(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

function normalizeShortAddress(raw: unknown): string | null {
  const s = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  return s || null;
}

function isCodPayment(raw: unknown): boolean {
  const text = String(raw ?? '').toLowerCase();
  return text.includes('cod') || text.includes('cash on delivery') || text.includes('cash_on_delivery');
}

export const shopifyCommerceAdapter: CommerceWebhookAdapter = {
  platform: 'shopify',
  parseWebhook(topic, headers, payload, defaultCountry) {
    const webhookEventId = headerLookup(headers, 'x-shopify-webhook-id') ?? `shopify-${String(payload.id ?? 'unknown')}`;
    const orderId = String(payload.order_id ?? payload.name ?? payload.id ?? 'unknown');
    const occurredAt = String(payload.updated_at ?? payload.created_at ?? new Date().toISOString());

    if (topic === 'orders/fulfilled') {
      return {
        kind: 'ignored_non_delivery',
        platform: 'shopify',
        webhookEventId,
        orderId,
        reason: 'shopify_fulfilled_is_not_courier_delivered',
      };
    }

    if (topic === 'fulfillment_events/create') {
      if (String(payload.status ?? '').toLowerCase() === 'delivered') {
        return { kind: 'delivery_confirmed', platform: 'shopify', webhookEventId, orderId, occurredAt };
      }
      return {
        kind: 'ignored_non_delivery',
        platform: 'shopify',
        webhookEventId,
        orderId,
        reason: `shopify_fulfillment_status_${String(payload.status ?? 'unknown')}`,
      };
    }

    if (topic === 'orders/create') {
      const shipping = asRecord(payload.shipping_address);
      const customer = asRecord(payload.customer);
      const gateways = Array.isArray(payload.payment_gateway_names) ? payload.payment_gateway_names : [];
      const isCod = isCodPayment(payload.gateway) || gateways.some(isCodPayment);
      const currency = asCurrency(payload.currency);
      const totalMinor = toMinorUnits(String(payload.total_price ?? '0'), currency);
      const phoneRaw = String(shipping.phone ?? customer.phone ?? payload.phone ?? '');

      return {
        kind: 'order_created',
        platform: 'shopify',
        webhookEventId,
        orderId,
        isCod,
        currency,
        totalMinor,
        customerName: String(shipping.name ?? customer.first_name ?? 'Customer').trim(),
        phoneE164: normalizeMenaPhone(phoneRaw, defaultCountry),
        city: normalizeMenaCity(String(shipping.city ?? '')),
        address: String(shipping.address1 ?? '').trim(),
        shortAddress: normalizeShortAddress(shipping.address2),
        occurredAt,
      };
    }

    return {
      kind: 'ignored_non_delivery',
      platform: 'shopify',
      webhookEventId,
      orderId,
      reason: `unsupported_topic_${topic}`,
    };
  },
};

export const sallaCommerceAdapter: CommerceWebhookAdapter = {
  platform: 'salla',
  parseWebhook(topic, headers, payload, defaultCountry) {
    const data = asRecord(payload.data ?? payload);
    const webhookEventId =
      headerLookup(headers, 'x-salla-event-id') ??
      String(payload.event_id ?? `salla-${topic}-${String(data.id ?? 'unknown')}`);
    const orderId = String(data.reference_id ?? data.order_id ?? data.id ?? 'unknown');
    const occurredAt = String(payload.created_at ?? data.updated_at ?? new Date().toISOString());

    if (topic === 'order.created') {
      const amounts = asRecord(data.amounts);
      const total = asRecord(amounts.total);
      const customer = asRecord(data.customer);
      const shipping = asRecord(data.shipping);
      const address = asRecord(shipping.address);
      const currency = asCurrency(total.currency ?? data.currency);
      const totalMinor = toMinorUnits(String(total.amount ?? data.total ?? '0'), currency);
      const phoneRaw = String(customer.mobile_code ? `${customer.mobile_code}${customer.mobile ?? ''}` : customer.mobile ?? '');

      return {
        kind: 'order_created',
        platform: 'salla',
        webhookEventId,
        orderId,
        isCod: isCodPayment(data.payment_method),
        currency,
        totalMinor,
        customerName: `${String(customer.first_name ?? '')} ${String(customer.last_name ?? '')}`.trim() || 'Customer',
        phoneE164: normalizeMenaPhone(phoneRaw, defaultCountry),
        city: normalizeMenaCity(String(address.city ?? '')),
        address: String(address.street ?? address.shipping_address ?? '').trim(),
        shortAddress: normalizeShortAddress(address.short_address),
        occurredAt,
      };
    }

    if (topic === 'order.shipping.address.updated') {
      const address = asRecord(data.address ?? data);
      return {
        kind: 'address_updated',
        platform: 'salla',
        webhookEventId,
        orderId,
        city: normalizeMenaCity(String(address.city ?? '')),
        address: String(address.street ?? address.shipping_address ?? '').trim(),
        shortAddress: normalizeShortAddress(address.short_address),
        occurredAt,
      };
    }

    if (topic === 'shipment.updated') {
      if (String(data.status ?? '').toLowerCase() === 'delivered') {
        return { kind: 'delivery_confirmed', platform: 'salla', webhookEventId, orderId, occurredAt };
      }
      return {
        kind: 'ignored_non_delivery',
        platform: 'salla',
        webhookEventId,
        orderId,
        reason: `salla_shipment_${String(data.status ?? 'unknown')}`,
      };
    }

    return {
      kind: 'ignored_non_delivery',
      platform: 'salla',
      webhookEventId,
      orderId,
      reason: `unsupported_topic_${topic}`,
    };
  },
};

export const zidCommerceAdapter: CommerceWebhookAdapter = {
  platform: 'zid',
  parseWebhook(topic, headers, payload, defaultCountry) {
    const webhookEventId =
      headerLookup(headers, 'x-zid-event-id') ??
      String(payload.event_id ?? `zid-${topic}-${String(payload.id ?? 'unknown')}`);
    const orderId = String(payload.order_code ?? payload.id ?? 'unknown');
    const occurredAt = String(payload.updated_at ?? payload.created_at ?? new Date().toISOString());

    if (topic === 'order.create') {
      const customer = asRecord(payload.customer);
      const shipping = asRecord(payload.shipping);
      const address = asRecord(shipping.address);
      const currency = asCurrency(payload.currency_code ?? payload.currency);
      const totalMinor = toMinorUnits(String(payload.order_total ?? '0'), currency);

      return {
        kind: 'order_created',
        platform: 'zid',
        webhookEventId,
        orderId,
        isCod: isCodPayment(payload.payment_method),
        currency,
        totalMinor,
        customerName: String(customer.name ?? 'Customer').trim(),
        phoneE164: normalizeMenaPhone(String(customer.mobile ?? ''), defaultCountry),
        city: normalizeMenaCity(String(address.city ?? '')),
        address: String(address.street ?? '').trim(),
        shortAddress: normalizeShortAddress(address.short_address),
        occurredAt,
      };
    }

    if (topic === 'order.address.update') {
      const address = asRecord(payload.address ?? payload);
      return {
        kind: 'address_updated',
        platform: 'zid',
        webhookEventId,
        orderId,
        city: normalizeMenaCity(String(address.city ?? '')),
        address: String(address.street ?? '').trim(),
        shortAddress: normalizeShortAddress(address.short_address),
        occurredAt,
      };
    }

    if (topic === 'order.status.update') {
      const status = String(payload.order_status ?? payload.status ?? '').toLowerCase();
      if (status === 'delivered') {
        return { kind: 'delivery_confirmed', platform: 'zid', webhookEventId, orderId, occurredAt };
      }
      if (status === 'partially_reversed') {
        return { kind: 'order_partially_reversed', platform: 'zid', webhookEventId, orderId, occurredAt };
      }
      return {
        kind: 'ignored_non_delivery',
        platform: 'zid',
        webhookEventId,
        orderId,
        reason: `zid_status_${status || 'unknown'}`,
      };
    }

    return {
      kind: 'ignored_non_delivery',
      platform: 'zid',
      webhookEventId,
      orderId,
      reason: `unsupported_topic_${topic}`,
    };
  },
};
