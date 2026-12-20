import { DatabaseSync } from 'node:sqlite';
import type { DedupeClaimInput, DedupeClaimResult, DedupeStore } from '../src/engine/dedupeStore.ts';

/**
 * SQLite-backed two-layer dedupe store.
 * Enforces unique webhookEventId AND unique (orderId, step) at the database level.
 */
export class SqliteDedupeStore implements DedupeStore {
  private readonly db: DatabaseSync;

  constructor(filename = ':memory:') {
    this.db = new DatabaseSync(filename);
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS webhook_events (
        event_id TEXT PRIMARY KEY,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS order_step_sends (
        order_id TEXT NOT NULL,
        step TEXT NOT NULL,
        event_id TEXT NOT NULL,
        created_at TEXT NOT NULL,
        PRIMARY KEY (order_id, step)
      );
    `);
  }

  claim(input: DedupeClaimInput): DedupeClaimResult {
    const eventId = input.webhookEventId.trim();
    const orderId = input.orderId.trim();
    const now = new Date().toISOString();

    this.db.exec('BEGIN IMMEDIATE');
    try {
      const insertEvent = this.db.prepare(
        'INSERT OR IGNORE INTO webhook_events (event_id, created_at) VALUES (?, ?)',
      );
      const eventResult = insertEvent.run(eventId, now);
      if (eventResult.changes === 0) {
        this.db.exec('ROLLBACK');
        return { allowed: false, layer: 'webhook_event_id' };
      }

      const insertOrderStep = this.db.prepare(
        'INSERT OR IGNORE INTO order_step_sends (order_id, step, event_id, created_at) VALUES (?, ?, ?, ?)',
      );
      const stepResult = insertOrderStep.run(orderId, input.step, eventId, now);
      if (stepResult.changes === 0) {
        this.db.exec('ROLLBACK');
        return { allowed: false, layer: 'order_step' };
      }

      this.db.exec('COMMIT');
      return { allowed: true };
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  close(): void {
    this.db.close();
  }
}
