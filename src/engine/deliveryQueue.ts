export type ReceiptStatus = 'queued' | 'retrying' | 'sent' | 'delivered' | 'read' | 'dead_letter';

export type DeliveryJob = {
  id: string;
  orderId: string;
  channel: 'whatsapp' | 'email';
  destination: string;
};

export type DeliveryReceipt = {
  jobId: string;
  status: ReceiptStatus;
  attempts: number;
  providerMessageId: string | null;
  updatedAt: string;
  lastError: string | null;
};

export type DeadLetterEntry = {
  job: DeliveryJob;
  attempts: number;
  delaysMs: number[];
  lastError: string;
  failedAt: string;
};

export type RetryOptions = {
  maxAttempts?: number;
  baseDelayMs?: number;
  sleep?: (ms: number) => Promise<void>;
  now?: () => string;
};

const RECEIPT_RANK: Record<ReceiptStatus, number> = {
  queued: 0,
  retrying: 1,
  sent: 2,
  delivered: 3,
  read: 4,
  dead_letter: 5,
};

export class DeliveryTracker {
  private readonly receipts = new Map<string, DeliveryReceipt>();
  private readonly deadLetters: DeadLetterEntry[] = [];

  async sendWithRetry(
    job: DeliveryJob,
    sendFn: (job: DeliveryJob, attempt: number) => Promise<{ providerMessageId: string }>,
    options?: RetryOptions,
  ): Promise<DeliveryReceipt> {
    const maxAttempts = options?.maxAttempts ?? 3;
    const baseDelayMs = options?.baseDelayMs ?? 1000;
    const sleep = options?.sleep ?? ((ms: number) => new Promise(resolve => setTimeout(resolve, ms)));
    const now = options?.now ?? (() => new Date().toISOString());

    const delaysMs: number[] = [];
    let lastError = 'unknown_error';

    this.receipts.set(job.id, {
      jobId: job.id,
      status: 'queued',
      attempts: 0,
      providerMessageId: null,
      updatedAt: now(),
      lastError: null,
    });

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const res = await sendFn(job, attempt);
        const receipt: DeliveryReceipt = {
          jobId: job.id,
          status: 'sent',
          attempts: attempt,
          providerMessageId: res.providerMessageId,
          updatedAt: now(),
          lastError: null,
        };
        this.receipts.set(job.id, receipt);
        return receipt;
      } catch (err) {
        lastError = err instanceof Error ? err.message : String(err);
        if (attempt < maxAttempts) {
          const delay = baseDelayMs * 2 ** (attempt - 1);
          delaysMs.push(delay);
          this.receipts.set(job.id, {
            jobId: job.id,
            status: 'retrying',
            attempts: attempt,
            providerMessageId: null,
            updatedAt: now(),
            lastError,
          });
          await sleep(delay);
        }
      }
    }

    const failedAt = now();
    const deadReceipt: DeliveryReceipt = {
      jobId: job.id,
      status: 'dead_letter',
      attempts: maxAttempts,
      providerMessageId: null,
      updatedAt: failedAt,
      lastError,
    };
    this.receipts.set(job.id, deadReceipt);
    this.deadLetters.push({
      job,
      attempts: maxAttempts,
      delaysMs,
      lastError,
      failedAt,
    });
    return deadReceipt;
  }

  recordProviderReceipt(jobId: string, status: 'delivered' | 'read', at: string): DeliveryReceipt | null {
    const existing = this.receipts.get(jobId);
    if (!existing || existing.status === 'dead_letter') return null;
    if (RECEIPT_RANK[status] <= RECEIPT_RANK[existing.status]) return existing;

    const updated: DeliveryReceipt = { ...existing, status, updatedAt: at };
    this.receipts.set(jobId, updated);
    return updated;
  }

  getReceipt(jobId: string): DeliveryReceipt | null {
    return this.receipts.get(jobId) ?? null;
  }

  getDeadLetterList(): readonly DeadLetterEntry[] {
    return this.deadLetters;
  }
}
