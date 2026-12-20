import { createHmac, timingSafeEqual } from 'node:crypto';

export type WebhookVerificationResult =
  | { ok: true; status: 200 }
  | { ok: false; status: 401; reason: string };

function safeEqual(a: Buffer, b: Buffer): boolean {
  // Always compare byte lengths before timingSafeEqual so mismatched lengths never throw.
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Verifies Shopify's X-Shopify-Hmac-Sha256 header against the raw request body.
 * Rejects missing, malformed, or different-length signatures with 401 (never crashes).
 */
export function verifyShopifyWebhook(
  rawBody: Buffer | string,
  signatureHeader: string | undefined,
  secret: string,
): WebhookVerificationResult {
  if (!secret) return { ok: false, status: 401, reason: 'missing_secret' };
  if (!signatureHeader || typeof signatureHeader !== 'string') {
    return { ok: false, status: 401, reason: 'missing_signature' };
  }

  const provided = Buffer.from(signatureHeader.trim(), 'utf8');
  const expectedBase64 = createHmac('sha256', secret).update(rawBody).digest('base64');
  const expected = Buffer.from(expectedBase64, 'utf8');

  if (!safeEqual(provided, expected)) {
    return { ok: false, status: 401, reason: 'invalid_shopify_hmac' };
  }
  return { ok: true, status: 200 };
}

/**
 * Verifies Meta/WhatsApp's X-Hub-Signature-256 header ("sha256=<64-hex>") against the raw request body.
 * Rejects forged "customer replied" webhooks with 401.
 */
export function verifyMetaWebhook(
  rawBody: Buffer | string,
  signatureHeader: string | undefined,
  appSecret: string,
): WebhookVerificationResult {
  if (!appSecret) return { ok: false, status: 401, reason: 'missing_secret' };
  if (!signatureHeader || typeof signatureHeader !== 'string') {
    return { ok: false, status: 401, reason: 'missing_signature' };
  }

  const trimmed = signatureHeader.trim();
  if (!/^sha256=[0-9a-f]{64}$/i.test(trimmed)) {
    return { ok: false, status: 401, reason: 'malformed_meta_signature' };
  }

  const providedHex = trimmed.slice('sha256='.length).toLowerCase();
  const expectedHex = createHmac('sha256', appSecret).update(rawBody).digest('hex');

  if (!safeEqual(Buffer.from(providedHex, 'hex'), Buffer.from(expectedHex, 'hex'))) {
    return { ok: false, status: 401, reason: 'invalid_meta_signature' };
  }
  return { ok: true, status: 200 };
}
