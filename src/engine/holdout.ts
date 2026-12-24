export type HoldoutGroup = 'holdout' | 'treatment';

export type HoldoutAssignmentInput = {
  salt: string;
  phoneE164: string;
  experimentId: string;
  holdoutPercent: number;
};

export type HoldoutAssignment = {
  experimentId: string;
  phoneE164: string;
  bucket: number;
  holdoutPercent: number;
  group: HoldoutGroup;
};

export const RECOMMENDED_HOLDOUT_PCT = {
  /** Never hold out COD confirmation #1 on high-RTO stores. */
  codConfirmation1: 0,
  /** 5% holdout on COD reminder #2 to measure incremental delivery lift. */
  codReminder2: 5,
  /** 15% holdout on post-delivery winback/reviews (10-20% recommended). */
  postDeliveryWinback: 15,
} as const;

/**
 * Deterministic 32-bit FNV-1a hash mapped cleanly to 0..99 (browser & Node safe, zero dependencies).
 */
export function deterministicBucket(salt: string, phoneE164: string, experimentId: string): number {
  const key = `${salt.trim()}:${phoneE164.trim()}:${experimentId.trim()}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0) % 100;
}

export function assignHoldout(input: HoldoutAssignmentInput): HoldoutAssignment {
  if (!Number.isInteger(input.holdoutPercent) || input.holdoutPercent < 0 || input.holdoutPercent > 50) {
    throw new Error('holdoutPercent must be an integer between 0 and 50');
  }
  const bucket = deterministicBucket(input.salt, input.phoneE164, input.experimentId);
  const group: HoldoutGroup = bucket < input.holdoutPercent ? 'holdout' : 'treatment';
  return {
    experimentId: input.experimentId.trim(),
    phoneE164: input.phoneE164.trim(),
    bucket,
    holdoutPercent: input.holdoutPercent,
    group,
  };
}
