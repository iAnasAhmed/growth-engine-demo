import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import fs from 'node:fs';
import test from 'node:test';
import { verifyMetaWebhook, verifyShopifyWebhook, verifyZidBasicAuth } from '../server/webhooks.ts';
import { createIpRateLimiter } from '../server/rateLimit.ts';

test('Security check 4a: Shopify webhook verifies valid HMAC and rejects mismatched lengths with 401 (no crash)', () => {
  const secret = 'test_shopify_secret_value';
  const rawBody = JSON.stringify({ id: 1042, financial_status: 'pending' });
  const validSig = createHmac('sha256', secret).update(rawBody).digest('base64');

  assert.deepEqual(verifyShopifyWebhook(rawBody, validSig, secret), { ok: true, status: 200 });

  // Different-length signature must return 401 and never throw RangeError
  const shortSig = verifyShopifyWebhook(rawBody, 'short', secret);
  assert.equal(shortSig.ok, false);
  assert.equal(shortSig.status, 401);

  const longSig = verifyShopifyWebhook(rawBody, `${validSig}extra_chars`, secret);
  assert.equal(longSig.ok, false);
  assert.equal(longSig.status, 401);

  // Tampered body with old signature
  const tampered = verifyShopifyWebhook(`${rawBody} `, validSig, secret);
  assert.equal(tampered.ok, false);
  assert.equal(tampered.status, 401);

  // Missing signature
  const missing = verifyShopifyWebhook(rawBody, undefined, secret);
  assert.equal(missing.ok, false);
  assert.equal(missing.status, 401);
});

test('Security check 4b: Meta X-Hub-Signature-256 verifies raw body and rejects forged customer reply with 401', () => {
  const appSecret = 'test_meta_app_secret';
  const realBody = JSON.stringify({ entry: [{ changes: [{ value: { messages: [{ text: { body: 'Confirm' } }] } }] }] });
  const validHeader = `sha256=${createHmac('sha256', appSecret).update(realBody).digest('hex')}`;

  assert.deepEqual(verifyMetaWebhook(realBody, validHeader, appSecret), { ok: true, status: 200 });

  // Forged "customer replied" message with invalid signature
  const forgedBody = JSON.stringify({ entry: [{ changes: [{ value: { messages: [{ text: { body: 'Cancel' } }] } }] }] });
  const forged = verifyMetaWebhook(forgedBody, validHeader, appSecret);
  assert.equal(forged.ok, false);
  assert.equal(forged.status, 401);

  // Forged message with missing or malformed signature
  assert.equal(verifyMetaWebhook(forgedBody, undefined, appSecret).status, 401);
  assert.equal(verifyMetaWebhook(forgedBody, 'sha256=not_hex', appSecret).status, 401);
  assert.equal(verifyMetaWebhook(forgedBody, 'sha256=deadbeef', appSecret).status, 401);
});

test('Security check 7: per-IP rate limiter blocks repeated sends with 429 and resets after cooldown', () => {
  const limiter = createIpRateLimiter(8000);

  const first = limiter.check('127.0.0.1', 1000);
  assert.equal(first.allowed, true);
  assert.equal(first.status, 200);

  const secondImmediate = limiter.check('127.0.0.1', 3000);
  assert.equal(secondImmediate.allowed, false);
  assert.equal(secondImmediate.status, 429);

  // Different IP is not blocked
  const otherIp = limiter.check('127.0.0.2', 3000);
  assert.equal(otherIp.allowed, true);

  // Same IP allowed again after 8000ms cooldown
  const afterCooldown = limiter.check('127.0.0.1', 9001);
  assert.equal(afterCooldown.allowed, true);
  assert.equal(afterCooldown.status, 200);
});

test('Security check 8: vite.config.ts binds both dev and preview strictly to 127.0.0.1 and enforces test-email + 413 guard', () => {
  const viteConfig = fs.readFileSync(new URL('../vite.config.ts', import.meta.url), 'utf8');
  assert.match(viteConfig, /server:\s*\{\s*host:\s*'127\.0\.0\.1'/);
  assert.match(viteConfig, /preview:\s*\{\s*host:\s*'127\.0\.0\.1'/);
  assert.match(viteConfig, /isTestEmail\(email\)/);
  assert.match(viteConfig, /send\(413,/);
});

test('Security V2: Zid Basic Auth enforces HTTPS and timing-safe credential check', () => {
  const validHeader = `Basic ${Buffer.from('zid_user:strong_pass_2026').toString('base64')}`;
  assert.deepEqual(verifyZidBasicAuth(validHeader, 'zid_user', 'strong_pass_2026', true), { ok: true, status: 200 });

  // Non-HTTPS rejected even with valid credentials
  assert.equal(verifyZidBasicAuth(validHeader, 'zid_user', 'strong_pass_2026', false).status, 401);

  // Wrong password or mismatched lengths rejected cleanly (no crash)
  const shortPass = `Basic ${Buffer.from('zid_user:x').toString('base64')}`;
  assert.equal(verifyZidBasicAuth(shortPass, 'zid_user', 'strong_pass_2026', true).status, 401);
  assert.equal(verifyZidBasicAuth(undefined, 'zid_user', 'strong_pass_2026', true).status, 401);
});

test('Security V2: rate limiter prunes expired IPs and stays bounded under IP flood', () => {
  const limiter = createIpRateLimiter(5000, 100);
  for (let i = 0; i < 250; i++) {
    limiter.check(`10.0.0.${i}`, 1000 + i * 10);
  }
  assert.ok(limiter.size() <= 100);
});

test('Security V2: public/_headers enforces CSP, X-Frame-Options DENY, and nosniff', () => {
  const headers = fs.readFileSync(new URL('../public/_headers', import.meta.url), 'utf8');
  assert.match(headers, /X-Frame-Options:\s*DENY/);
  assert.match(headers, /X-Content-Type-Options:\s*nosniff/);
  assert.match(headers, /Content-Security-Policy:/);
  assert.match(headers, /frame-ancestors 'none'/);
});
