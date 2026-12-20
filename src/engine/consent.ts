export type ConsentChannel = 'whatsapp' | 'email';

export type ConsentRecord = {
  customerId: string;
  channel: ConsentChannel;
  grantedAt: string;
  exactWording: string;
  revokedAt: string | null;
};

export type ConsentCheckInput = {
  customerId: string;
  channel: ConsentChannel;
  isMarketing: boolean;
  messageBody: string;
};

export type ConsentCheckResult =
  | { allowed: true; record: ConsentRecord }
  | { allowed: false; reason: 'no_consent_record' | 'opted_out' | 'missing_opt_out_notice' };

const OPT_OUT_PATTERNS = [
  /\bstop\b/i,
  /\bunsubscribe\b/i,
  /\bopt[\s-]?out\b/i,
  /إلغاء الاشتراك/,
  /توقف/,
];

export function hasOptOutNotice(messageBody: string): boolean {
  return OPT_OUT_PATTERNS.some(pattern => pattern.test(messageBody));
}

export class ConsentRegistry {
  private readonly records = new Map<string, ConsentRecord>();
  private readonly globalOptOut = new Set<string>();

  private key(customerId: string, channel: ConsentChannel): string {
    return `${customerId.trim()}::${channel}`;
  }

  recordOptIn(input: {
    customerId: string;
    channel: ConsentChannel;
    grantedAt: string;
    exactWording: string;
  }): ConsentRecord {
    const customerId = input.customerId.trim();
    const exactWording = input.exactWording.trim();
    if (!customerId) throw new Error('customerId is required');
    if (!exactWording) throw new Error('exactWording is required');
    if (Number.isNaN(Date.parse(input.grantedAt))) throw new Error('grantedAt must be a valid ISO date');

    const record: ConsentRecord = {
      customerId,
      channel: input.channel,
      grantedAt: input.grantedAt,
      exactWording,
      revokedAt: null,
    };
    this.globalOptOut.delete(customerId);
    this.records.set(this.key(customerId, input.channel), record);
    return record;
  }

  recordOptOut(customerId: string, revokedAt: string, channel?: ConsentChannel): void {
    const id = customerId.trim();
    if (Number.isNaN(Date.parse(revokedAt))) throw new Error('revokedAt must be a valid ISO date');

    if (!channel) {
      this.globalOptOut.add(id);
      for (const ch of ['whatsapp', 'email'] as const) {
        const existing = this.records.get(this.key(id, ch));
        if (existing) {
          this.records.set(this.key(id, ch), { ...existing, revokedAt });
        }
      }
      return;
    }

    const existing = this.records.get(this.key(id, channel));
    if (existing) {
      this.records.set(this.key(id, channel), { ...existing, revokedAt });
    }
  }

  getRecord(customerId: string, channel: ConsentChannel): ConsentRecord | null {
    return this.records.get(this.key(customerId, channel)) ?? null;
  }

  canSend(input: ConsentCheckInput): ConsentCheckResult {
    const id = input.customerId.trim();
    if (this.globalOptOut.has(id)) {
      return { allowed: false, reason: 'opted_out' };
    }

    const record = this.records.get(this.key(id, input.channel));
    if (!record) {
      return { allowed: false, reason: 'no_consent_record' };
    }
    if (record.revokedAt !== null) {
      return { allowed: false, reason: 'opted_out' };
    }
    if (input.isMarketing && !hasOptOutNotice(input.messageBody)) {
      return { allowed: false, reason: 'missing_opt_out_notice' };
    }

    return { allowed: true, record };
  }
}
