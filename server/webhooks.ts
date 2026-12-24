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

/**
 * Verifies Salla's X-Salla-Signature header (HMAC-SHA256 hex) against the raw request body.
 * Rejects missing, malformed, or mismatched signatures with 401 (never crashes).
 */
export function verifySallaWebhook(
  rawBody: Buffer | string,
  signatureHeader: string | undefined,
  secret: string,
): WebhookVerificationResult {
  if (!secret) return { ok: false, status: 401, reason: 'missing_secret' };
  if (!signatureHeader || typeof signatureHeader !== 'string') {
    return { ok: false, status: 401, reason: 'missing_signature' };
  }

  const trimmed = signatureHeader.trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(trimmed)) {
    return { ok: false, status: 401, reason: 'malformed_salla_signature' };
  }

  const expectedHex = createHmac('sha256', secret).update(rawBody).digest('hex');
  if (!safeEqual(Buffer.from(trimmed, 'hex'), Buffer.from(expectedHex, 'hex'))) {
    return { ok: false, status: 401, reason: 'invalid_salla_signature' };
  }
  return { ok: true, status: 200 };
}

/**
 * Verifies Zid webhook Basic Auth over HTTPS (Zid has no built-in HMAC).
 * Enforces HTTPS and uses length-safe timingSafeEqual for both username and password.
 */
export function verifyZidBasicAuth(
  authHeader: string | undefined,
  expectedUser: string,
  expectedPass: string,
  isHttps: boolean,
): WebhookVerificationResult {
  if (!isHttps) return { ok: false, status: 401, reason: 'https_required' };
  if (!expectedUser || !expectedPass) return { ok: false, status: 401, reason: 'missing_credentials' };
  if (!authHeader || !authHeader.startsWith('Basic ')) {
    return { ok: false, status: 401, reason: 'missing_basic_auth' };
  }

  let decoded: string;
  try {
    decoded = Buffer.from(authHeader.slice('Basic '.length).trim(), 'base64').toString('utf8');
  } catch {
    return { ok: false, status: 401, reason: 'malformed_basic_auth' };
  }

  const sep = decoded.indexOf(':');
  if (sep === -1) return { ok: false, status: 401, reason: 'malformed_basic_auth' };

  const userOk = safeEqual(Buffer.from(decoded.slice(0, sep), 'utf8'), Buffer.from(expectedUser, 'utf8'));
  const passOk = safeEqual(Buffer.from(decoded.slice(sep + 1), 'utf8'), Buffer.from(expectedPass, 'utf8'));

  if (!userOk || !passOk) {
    return { ok: false, status: 401, reason: 'invalid_basic_auth' };
  }
  return { ok: true, status: 200 };
}
