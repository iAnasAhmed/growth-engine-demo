export type ForwardOrderState =
  | 'placed'
  | 'confirmed'
  | 'address_updated'
  | 'awaiting_call'
  | 'delivered'
  | 'returned'
  | 'cancelled';

export type OrderTransitionResult =
  | { accepted: true; from: ForwardOrderState; to: ForwardOrderState; allowsFollowUp: boolean }
  | { accepted: false; from: ForwardOrderState; attempted: ForwardOrderState; reason: string; allowsFollowUp: false };

const ALLOWED_TRANSITIONS: Record<ForwardOrderState, readonly ForwardOrderState[]> = {
  placed: ['confirmed', 'address_updated', 'awaiting_call', 'delivered', 'returned', 'cancelled'],
  confirmed: ['delivered', 'returned', 'cancelled'],
  address_updated: ['delivered', 'returned', 'cancelled'],
  awaiting_call: ['confirmed', 'delivered', 'returned', 'cancelled'],
  delivered: ['returned'],
  returned: [],
  cancelled: [],
};

export function isTerminalOrderState(state: ForwardOrderState): boolean {
  return state === 'returned' || state === 'cancelled';
}

export function transitionOrderState(
  current: ForwardOrderState,
  next: ForwardOrderState,
): OrderTransitionResult {
  if (current === next) {
    return {
      accepted: false,
      from: current,
      attempted: next,
      reason: 'duplicate_state',
      allowsFollowUp: false,
    };
  }

  if (isTerminalOrderState(current)) {
    return {
      accepted: false,
      from: current,
      attempted: next,
      reason: `terminal_state_${current}`,
      allowsFollowUp: false,
    };
  }

  if (!ALLOWED_TRANSITIONS[current].includes(next)) {
    return {
      accepted: false,
      from: current,
      attempted: next,
      reason: 'backward_transition_rejected',
      allowsFollowUp: false,
    };
  }

  return {
    accepted: true,
    from: current,
    to: next,
    allowsFollowUp: next === 'delivered',
  };
}
