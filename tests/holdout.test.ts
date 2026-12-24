import assert from 'node:assert/strict';
import test from 'node:test';
import { assignHoldout, RECOMMENDED_HOLDOUT_PCT } from '../src/engine/holdout.ts';

test('V2 Holdout: assignment is deterministic, never holds out confirmation #1 (0%), and distributes near target %', () => {
  const a1 = assignHoldout({
    salt: 's1',
    phoneE164: '+96550000001',
    experimentId: 'post_delivery_winback',
    holdoutPercent: RECOMMENDED_HOLDOUT_PCT.postDeliveryWinback,
  });
  const a2 = assignHoldout({
    salt: 's1',
    phoneE164: '+96550000001',
    experimentId: 'post_delivery_winback',
    holdoutPercent: RECOMMENDED_HOLDOUT_PCT.postDeliveryWinback,
  });
  assert.deepEqual(a1, a2);

  // 0% holdout for COD confirmation #1 always assigns treatment
  for (let i = 0; i < 50; i++) {
    const res = assignHoldout({
      salt: 's1',
      phoneE164: `+96550000${String(i).padStart(3, '0')}`,
      experimentId: 'cod_confirm_1',
      holdoutPercent: RECOMMENDED_HOLDOUT_PCT.codConfirmation1,
    });
    assert.equal(res.group, 'treatment');
  }

  // 15% holdout over 1000 synthetic phones should fall comfortably near 15% (10%-20%)
  let holdouts = 0;
  for (let i = 0; i < 1000; i++) {
    const res = assignHoldout({
      salt: 'exp-salt-2026',
      phoneE164: `+9665500${String(i).padStart(5, '0')}`,
      experimentId: 'winback_v2',
      holdoutPercent: 15,
    });
    if (res.group === 'holdout') holdouts += 1;
  }
  assert.ok(holdouts >= 100 && holdouts <= 200, `Expected ~150 holdouts out of 1000, got ${holdouts}`);

  assert.throws(() =>
    assignHoldout({ salt: 's1', phoneE164: '+96550000001', experimentId: 'bad', holdoutPercent: 80 }),
  );
});
