export type MarketCode = 'EG' | 'KW' | 'SA' | 'AE';
export type MessagePurpose = 'order_confirmation' | 'marketing';

type QuietWindow = { startHour: number; endHour: number };

const MARKET_CONFIG: Record<MarketCode, {
  label: string;
  timeZone: string;
  standardQuiet: QuietWindow;
  ramadanQuiet?: QuietWindow;
}> = {
  EG: {
    label: 'Egypt (Cairo)',
    timeZone: 'Africa/Cairo',
    standardQuiet: { startHour: 22, endHour: 9 },
  },
  KW: {
    label: 'Kuwait',
    timeZone: 'Asia/Kuwait',
    standardQuiet: { startHour: 22, endHour: 9 },
  },
  SA: {
    label: 'Saudi Arabia (Riyadh)',
    timeZone: 'Asia/Riyadh',
    standardQuiet: { startHour: 22, endHour: 9 },
    ramadanQuiet: { startHour: 1, endHour: 12 },
  },
  AE: {
    label: 'UAE (Dubai)',
    timeZone: 'Asia/Dubai',
    standardQuiet: { startHour: 21, endHour: 7 },
  },
};

export type QuietHoursCheckInput = {
  market: MarketCode;
  at: Date | string;
  purpose: MessagePurpose;
  isRamadan?: boolean;
};

export type QuietHoursCheckResult = {
  allowed: boolean;
  exempt: boolean;
  market: MarketCode;
  timeZone: string;
  localHour: number;
  window: QuietWindow;
  reason: 'order_confirmation_exempt' | 'within_allowed_hours' | 'quiet_hours_blocked';
};

export function getLocalHour(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const hourPart = parts.find(p => p.type === 'hour')?.value;
  const hour = Number(hourPart);
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) {
    throw new Error(`Could not resolve local hour for ${timeZone}`);
  }
  return hour;
}

function isHourInQuietWindow(hour: number, window: QuietWindow): boolean {
  // Overnight window, e.g. 22:00 -> 09:00
  if (window.startHour > window.endHour) {
    return hour >= window.startHour || hour < window.endHour;
  }
  // Same-day window, e.g. KSA Ramadan 01:00 -> 12:00
  return hour >= window.startHour && hour < window.endHour;
}

export function checkQuietHours(input: QuietHoursCheckInput): QuietHoursCheckResult {
  const date = typeof input.at === 'string' ? new Date(input.at) : input.at;
  if (Number.isNaN(date.getTime())) {
    throw new Error('Invalid date provided to checkQuietHours');
  }

  const config = MARKET_CONFIG[input.market];
  const window = input.isRamadan && config.ramadanQuiet ? config.ramadanQuiet : config.standardQuiet;
  const localHour = getLocalHour(date, config.timeZone);

  if (input.purpose === 'order_confirmation') {
    return {
      allowed: true,
      exempt: true,
      market: input.market,
      timeZone: config.timeZone,
      localHour,
      window,
      reason: 'order_confirmation_exempt',
    };
  }

  const blocked = isHourInQuietWindow(localHour, window);
  return {
    allowed: !blocked,
    exempt: false,
    market: input.market,
    timeZone: config.timeZone,
    localHour,
    window,
    reason: blocked ? 'quiet_hours_blocked' : 'within_allowed_hours',
  };
}
