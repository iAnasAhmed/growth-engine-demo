import { DatabaseSync } from 'node:sqlite';
import {
  computeThreeYearRetention,
  type AppendEventResult,
  type ConsentLedgerInput,
  type ConsentLedgerRow,
  type DeadLetterWebhookRow,
  type EventConsentLedger,
  type LedgerEventRow,
  type ReplayDlqResult,
} from '../src/engine/ledger.ts';

/**
 * SQLite-backed append-only Event & 3-Year Consent Ledger + Webhook DLQ.
 * Enforces idempotency_key UNIQUE at the database level.
 */
export class SqliteLedger implements EventConsentLedger {
  private readonly db: DatabaseSync;

  constructor(filename = ':memory:') {
    this.db = new DatabaseSync(filename);
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS events (
        event_id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        source_platform TEXT NOT NULL,
        event_type TEXT NOT NULL,
        idempotency_key TEXT NOT NULL UNIQUE,
        occurred_at TEXT NOT NULL,
        canonical_payload TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS consent_ledger (
        consent_id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        customer_id TEXT NOT NULL,
        channel TEXT NOT NULL,
        action TEXT NOT NULL,
        exact_wording TEXT NOT NULL,
        policy_version TEXT NOT NULL,
        recorded_at TEXT NOT NULL,
        retain_until TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS webhook_dlq (
        dlq_id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        source_platform TEXT NOT NULL,
        event_type TEXT NOT NULL,
        idempotency_key TEXT NOT NULL,
        raw_payload TEXT NOT NULL,
        error TEXT NOT NULL,
        failed_at TEXT NOT NULL,
        replayed_at TEXT
      );
    `);
  }

  appendEvent(row: LedgerEventRow): AppendEventResult {
    const key = row.idempotencyKey.trim();
    if (!key) throw new Error('idempotencyKey is required');

    const stmt = this.db.prepare(`
      INSERT OR IGNORE INTO events
        (event_id, tenant_id, source_platform, event_type, idempotency_key, occurred_at, canonical_payload)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const res = stmt.run(
      row.eventId,
      row.tenantId,
      row.sourcePlatform,
      row.eventType,
      key,
      row.occurredAt,
      JSON.stringify(row.canonicalPayload),
    );
    if (res.changes === 0) {
      return { inserted: false, reason: 'duplicate_idempotency_key' };
    }
    return { inserted: true, row: { ...row, idempotencyKey: key } };
  }

  appendConsent(input: ConsentLedgerInput): ConsentLedgerRow {
    if (!input.exactWording.trim()) throw new Error('exactWording is required for consent audit');
    const row: ConsentLedgerRow = {
      ...input,
      exactWording: input.exactWording.trim(),
      retainUntil: computeThreeYearRetention(input.recordedAt),
    };
    this.db.prepare(`
      INSERT INTO consent_ledger
        (consent_id, tenant_id, customer_id, channel, action, exact_wording, policy_version, recorded_at, retain_until)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      row.consentId,
      row.tenantId,
      row.customerId,
      row.channel,
      row.action,
      row.exactWording,
      row.policyVersion,
      row.recordedAt,
      row.retainUntil,
    );
    return row;
  }

  enqueueDeadLetter(input: Omit<DeadLetterWebhookRow, 'replayedAt'>): DeadLetterWebhookRow {
    const row: DeadLetterWebhookRow = { ...input, replayedAt: null };
    this.db.prepare(`
      INSERT OR REPLACE INTO webhook_dlq
        (dlq_id, tenant_id, source_platform, event_type, idempotency_key, raw_payload, error, failed_at, replayed_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)
    `).run(
      row.dlqId,
      row.tenantId,
      row.sourcePlatform,
      row.eventType,
      row.idempotencyKey,
      JSON.stringify(row.rawPayload),
      row.error,
      row.failedAt,
    );
    return row;
  }

  replayDeadLetter(
    dlqId: string,
    processor: (raw: Record<string, unknown>) => Record<string, unknown>,
    nowIso = new Date().toISOString(),
  ): ReplayDlqResult {
    const rawRow = this.db.prepare('SELECT * FROM webhook_dlq WHERE dlq_id = ?').get(dlqId) as
      | Record<string, string | null>
      | undefined;
    if (!rawRow) return { replayed: false, reason: 'dlq_not_found' };

    let canonicalPayload: Record<string, unknown>;
    try {
      const parsed = JSON.parse(String(rawRow.raw_payload)) as Record<string, unknown>;
      canonicalPayload = processor(parsed);
    } catch (err) {
      return {
        replayed: false,
        reason: 'processor_failed',
        detail: err instanceof Error ? err.message : String(err),
      };
    }

    const eventResult = this.appendEvent({
      eventId: `REPLAY-${dlqId}`,
      tenantId: String(rawRow.tenant_id),
      sourcePlatform: String(rawRow.source_platform),
      eventType: String(rawRow.event_type),
      idempotencyKey: String(rawRow.idempotency_key),
      occurredAt: nowIso,
      canonicalPayload,
    });

    this.db.prepare('UPDATE webhook_dlq SET replayed_at = ? WHERE dlq_id = ?').run(nowIso, dlqId);
    return { replayed: true, eventResult };
  }

  listEvents(): readonly LedgerEventRow[] {
    const rows = this.db.prepare('SELECT * FROM events ORDER BY rowid ASC').all() as Record<string, string>[];
    return rows.map(r => ({
      eventId: r.event_id,
      tenantId: r.tenant_id,
      sourcePlatform: r.source_platform,
      eventType: r.event_type,
      idempotencyKey: r.idempotency_key,
      occurredAt: r.occurred_at,
      canonicalPayload: JSON.parse(r.canonical_payload) as Record<string, unknown>,
    }));
  }

  listConsents(): readonly ConsentLedgerRow[] {
    const rows = this.db.prepare('SELECT * FROM consent_ledger ORDER BY rowid ASC').all() as Record<string, string>[];
    return rows.map(r => ({
      consentId: r.consent_id,
      tenantId: r.tenant_id,
      customerId: r.customer_id,
      channel: r.channel as 'whatsapp' | 'email',
      action: r.action as 'opt_in' | 'opt_out',
      exactWording: r.exact_wording,
      policyVersion: r.policy_version,
      recordedAt: r.recorded_at,
      retainUntil: r.retain_until,
    }));
  }

  listDeadLetters(): readonly DeadLetterWebhookRow[] {
    const rows = this.db.prepare('SELECT * FROM webhook_dlq ORDER BY rowid ASC').all() as Record<string, string | null>[];
    return rows.map(r => ({
      dlqId: String(r.dlq_id),
      tenantId: String(r.tenant_id),
      sourcePlatform: String(r.source_platform),
      eventType: String(r.event_type),
      idempotencyKey: String(r.idempotency_key),
      rawPayload: JSON.parse(String(r.raw_payload)) as Record<string, unknown>,
      error: String(r.error),
      failedAt: String(r.failed_at),
      replayedAt: r.replayed_at,
    }));
  }

  close(): void {
    this.db.close();
  }
}
