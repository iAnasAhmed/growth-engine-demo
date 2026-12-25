export type CodFlowDecision = 'confirm' | 'change_address' | 'reschedule' | 'cancel';

export type CodFlowInitInput = {
  flowId: string;
  orderId: string;
  customerName: string;
  codTotalFormatted: string;
  city: string;
  currentAddress: string;
  shortAddress?: string;
  locale: 'en' | 'ar' | 'sq';
};

export type EndpointlessFlowPayload = {
  mode: 'endpointless';
  flowId: string;
  /** Meta nfm_reply webhooks omit flow_id, so we encode flowId + orderId inside flow_token. */
  flowToken: string;
  screen: 'COD_CONFIRM_SCREEN';
  flowActionPayload: {
    screen: 'COD_CONFIRM_SCREEN';
    data: {
      order_id: string;
      customer_name: string;
      cod_total: string;
      city: string;
      current_address: string;
      short_address: string;
      locale: 'en' | 'ar' | 'sq';
    };
  };
};

export function encodeFlowToken(flowId: string, orderId: string): string {
  const f = flowId.trim();
  const o = orderId.trim();
  if (!f || !o || f.includes('::') || o.includes('::')) {
    throw new Error('flowId and orderId must be non-empty and must not contain "::"');
  }
  return `v2::${f}::${o}`;
}

export function decodeFlowToken(token: string): { flowId: string; orderId: string } | null {
  const parts = token.trim().split('::');
  if (parts.length !== 3 || parts[0] !== 'v2' || !parts[1] || !parts[2]) {
    return null;
  }
  return { flowId: parts[1], orderId: parts[2] };
}

/**
 * Builds a single-screen endpointless WhatsApp Flow payload.
 * Resolves Confirm / Address fix / Reschedule / Cancel in 1 free inbound nfm_reply
 * instead of burning multiple billed outbound service turns (especially costly in Kuwait at $0.044/msg).
 */
export function buildCodConfirmationFlow(input: CodFlowInitInput): EndpointlessFlowPayload {
  const flowToken = encodeFlowToken(input.flowId, input.orderId);
  return {
    mode: 'endpointless',
    flowId: input.flowId.trim(),
    flowToken,
    screen: 'COD_CONFIRM_SCREEN',
    flowActionPayload: {
      screen: 'COD_CONFIRM_SCREEN',
      data: {
        order_id: input.orderId.trim(),
        customer_name: input.customerName.trim(),
        cod_total: input.codTotalFormatted.trim(),
        city: input.city.trim(),
        current_address: input.currentAddress.trim(),
        short_address: (input.shortAddress ?? '').trim(),
        locale: input.locale,
      },
    },
  };
}

export type ParsedFlowReply =
  | { ok: true; flowId: string; orderId: string; action: 'confirm' }
  | {
      ok: true;
      flowId: string;
      orderId: string;
      action: 'change_address';
      updatedAddress: string;
      shortAddress: string | null;
    }
  | { ok: true; flowId: string; orderId: string; action: 'reschedule'; deliveryDate: string }
  | { ok: true; flowId: string; orderId: string; action: 'cancel'; reason: string | null }
  | { ok: false; reason: string };

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
// Saudi National Short Address format: 4 letters + 4 digits (e.g., RRRD2929)
const SAUDI_SHORT_ADDRESS_RE = /^[A-Z]{4}\d{4}$/;

export function isValidSaudiShortAddress(value: string): boolean {
  return SAUDI_SHORT_ADDRESS_RE.test(value.trim().toUpperCase());
}

/**
 * Parses an inbound WhatsApp nfm_reply webhook payload safely.
 */
export function parseFlowReply(rawResponseJson: string): ParsedFlowReply {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawResponseJson);
  } catch {
    return { ok: false, reason: 'invalid_json' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, reason: 'payload_not_object' };
  }

  const obj = parsed as Record<string, unknown>;
  const tokenStr = typeof obj.flow_token === 'string' ? obj.flow_token : '';
  const decoded = decodeFlowToken(tokenStr);
  if (!decoded) {
    return { ok: false, reason: 'invalid_flow_token' };
  }

  const action = obj.action;
  if (action === 'confirm') {
    return { ok: true, ...decoded, action: 'confirm' };
  }

  if (action === 'change_address') {
    const updatedAddress = typeof obj.updated_address === 'string' ? obj.updated_address.trim() : '';
    const shortRaw = typeof obj.short_address === 'string' ? obj.short_address.trim().toUpperCase() : '';
    if (!updatedAddress && !shortRaw) {
      return { ok: false, reason: 'missing_updated_address' };
    }
    if (shortRaw && !isValidSaudiShortAddress(shortRaw)) {
      return { ok: false, reason: 'invalid_saudi_short_address' };
    }
    return {
      ok: true,
      ...decoded,
      action: 'change_address',
      updatedAddress: updatedAddress || shortRaw,
      shortAddress: shortRaw || null,
    };
  }

  if (action === 'reschedule') {
    const deliveryDate = typeof obj.delivery_date === 'string' ? obj.delivery_date.trim() : '';
    if (!ISO_DATE_RE.test(deliveryDate) || Number.isNaN(Date.parse(deliveryDate))) {
      return { ok: false, reason: 'invalid_reschedule_date' };
    }
    return { ok: true, ...decoded, action: 'reschedule', deliveryDate };
  }

  if (action === 'cancel') {
    const reason = typeof obj.cancel_reason === 'string' && obj.cancel_reason.trim()
      ? obj.cancel_reason.trim().slice(0, 140)
      : null;
    return { ok: true, ...decoded, action: 'cancel', reason };
  }

  return { ok: false, reason: 'unsupported_action' };
}
