export type LedgerEventRow = {
  eventId: string;
  tenantId: string;
  sourcePlatform: string;
  eventType: string;
  idempotencyKey: string;
  occurredAt: string;
  canonicalPayload: Record<string, unknown>;
};

export type ConsentLedgerInput = {
  consentId: string;
  tenantId: string;
  customerId: string;
  channel: 'whatsapp' | 'email';
  action: 'opt_in' | 'opt_out';
  exactWording: string;
  policyVersion: string;
  recordedAt: string;
};

export type ConsentLedgerRow = ConsentLedgerInput & {
  /** 3-year retention expiry satisfying Egypt PDPL Law 151/2020 & KSA SDAIA PDPL audit logs. */
  retainUntil: string;
};

export type DeadLetterWebhookRow = {
  dlqId: string;
  tenantId: string;
  sourcePlatform: string;
  eventType: string;
  idempotencyKey: string;
  rawPayload: Record<string, unknown>;
  error: string;
  failedAt: string;
  replayedAt: string | null;
};

export type AppendEventResult =
  | { inserted: true; row: LedgerEventRow }
  | { inserted: false; reason: 'duplicate_idempotency_key' };

export type ReplayDlqResult =
  | { replayed: true; eventResult: AppendEventResult }
  | { replayed: false; reason: 'dlq_not_found' | 'processor_failed'; detail?: string };

export interface EventConsentLedger {
  appendEvent(row: LedgerEventRow): AppendEventResult;
  appendConsent(input: ConsentLedgerInput): ConsentLedgerRow;
  enqueueDeadLetter(input: Omit<DeadLetterWebhookRow, 'replayedAt'>): DeadLetterWebhookRow;
  replayDeadLetter(
    dlqId: string,
    processor: (raw: Record<string, unknown>) => Record<string, unknown>,
    nowIso?: string,
  ): ReplayDlqResult;
  listEvents(): readonly LedgerEventRow[];
  listConsents(): readonly ConsentLedgerRow[];
  listDeadLetters(): readonly DeadLetterWebhookRow[];
}

export function computeThreeYearRetention(recordedAtIso: string): string {
  const date = new Date(recordedAtIso);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid recordedAt ISO date: ${recordedAtIso}`);
  }
  const retain = new Date(date.getTime());
  retain.setUTCFullYear(retain.getUTCFullYear() + 3);
  return retain.toISOString();
}

export class InMemoryLedger implements EventConsentLedger {
  private readonly events: LedgerEventRow[] = [];
  private readonly seenIdempotencyKeys = new Set<string>();
  private readonly consents: ConsentLedgerRow[] = [];
  private readonly deadLetters = new Map<string, DeadLetterWebhookRow>();

  appendEvent(row: LedgerEventRow): AppendEventResult {
    const key = row.idempotencyKey.trim();
    if (!key) throw new Error('idempotencyKey is required');
    if (this.seenIdempotencyKeys.has(key)) {
      return { inserted: false, reason: 'duplicate_idempotency_key' };
    }
    const frozen: LedgerEventRow = {
      ...row,
      idempotencyKey: key,
      canonicalPayload: { ...row.canonicalPayload },
    };
    this.seenIdempotencyKeys.add(key);
    this.events.push(frozen);
    return { inserted: true, row: frozen };
  }

  appendConsent(input: ConsentLedgerInput): ConsentLedgerRow {
    if (!input.exactWording.trim()) throw new Error('exactWording is required for consent audit');
    const row: ConsentLedgerRow = {
      ...input,
      exactWording: input.exactWording.trim(),
      retainUntil: computeThreeYearRetention(input.recordedAt),
    };
    this.consents.push(row);
    return row;
  }

  enqueueDeadLetter(input: Omit<DeadLetterWebhookRow, 'replayedAt'>): DeadLetterWebhookRow {
    const row: DeadLetterWebhookRow = {
      ...input,
      rawPayload: { ...input.rawPayload },
      replayedAt: null,
    };
    this.deadLetters.set(row.dlqId, row);
    return row;
  }

  replayDeadLetter(
    dlqId: string,
    processor: (raw: Record<string, unknown>) => Record<string, unknown>,
    nowIso = new Date().toISOString(),
  ): ReplayDlqResult {
    const item = this.deadLetters.get(dlqId);
    if (!item) return { replayed: false, reason: 'dlq_not_found' };

    let canonicalPayload: Record<string, unknown>;
    try {
      canonicalPayload = processor(item.rawPayload);
    } catch (err) {
      return {
        replayed: false,
        reason: 'processor_failed',
        detail: err instanceof Error ? err.message : String(err),
      };
    }

    const eventResult = this.appendEvent({
      eventId: `REPLAY-${item.dlqId}`,
      tenantId: item.tenantId,
      sourcePlatform: item.sourcePlatform,
      eventType: item.eventType,
      idempotencyKey: item.idempotencyKey,
      occurredAt: nowIso,
      canonicalPayload,
    });

    this.deadLetters.set(dlqId, { ...item, replayedAt: nowIso });
    return { replayed: true, eventResult };
  }

  listEvents(): readonly LedgerEventRow[] {
    return [...this.events];
  }

  listConsents(): readonly ConsentLedgerRow[] {
    return [...this.consents];
  }

  listDeadLetters(): readonly DeadLetterWebhookRow[] {
    return [...this.deadLetters.values()];
  }
}
