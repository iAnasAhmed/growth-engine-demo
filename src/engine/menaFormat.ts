export type MenaCurrency = 'KWD' | 'SAR' | 'AED' | 'EGP';
export type MenaCountry = 'KW' | 'SA' | 'AE' | 'EG';

export const CURRENCY_DECIMALS: Record<MenaCurrency, number> = {
  KWD: 3, // Kuwaiti Dinar uses 1,000 fils (3 decimal places)
  SAR: 2,
  AED: 2,
  EGP: 2,
};

const ARABIC_INDIC_DIGITS: Record<string, string> = {
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
  '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
  '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
};

export function normalizeDigits(input: string): string {
  return input.replace(/[٠-٩۰-۹]/g, ch => ARABIC_INDIC_DIGITS[ch] ?? ch);
}

/**
 * Converts a major currency string or number to exact integer minor units
 * (3 decimals for KWD fils; 2 decimals for SAR/AED/EGP) without floating-point drift.
 */
export function toMinorUnits(amountMajor: number | string, currency: MenaCurrency): number {
  const decimals = CURRENCY_DECIMALS[currency];
  const raw = normalizeDigits(String(amountMajor)).trim();
  if (!/^-?\d+(?:\.\d+)?$/.test(raw)) {
    throw new Error(`Invalid currency amount "${amountMajor}" for ${currency}`);
  }
  const negative = raw.startsWith('-');
  const unsigned = negative ? raw.slice(1) : raw;
  const [wholePart, fracPart = ''] = unsigned.split('.');
  const paddedFrac = fracPart.padEnd(decimals, '0').slice(0, decimals);
  const minor = Number(wholePart) * 10 ** decimals + Number(paddedFrac);
  return negative ? -minor : minor;
}

export function formatMinorUnits(minorUnits: number, currency: MenaCurrency): string {
  const decimals = CURRENCY_DECIMALS[currency];
  const sign = minorUnits < 0 ? '-' : '';
  const abs = Math.abs(Math.trunc(minorUnits));
  const divisor = 10 ** decimals;
  const whole = Math.floor(abs / divisor);
  const frac = String(abs % divisor).padStart(decimals, '0');
  return `${sign}${whole}.${frac} ${currency}`;
}

const COUNTRY_CALLING_CODE: Record<MenaCountry, { code: string; localLengths: readonly number[] }> = {
  KW: { code: '965', localLengths: [8] },
  SA: { code: '966', localLengths: [9] },
  AE: { code: '971', localLengths: [9] },
  EG: { code: '20', localLengths: [10] },
};

/**
 * Normalizes GCC & Egypt phone numbers (including Arabic-Indic digits, 00 prefixes,
 * and local leading zeros) into strict E.164 format. Returns null if invalid.
 */
export function normalizeMenaPhone(raw: string, defaultCountry: MenaCountry): string | null {
  const cleaned = normalizeDigits(raw).replace(/[\s\-().]/g, '');
  if (!cleaned) return null;

  let digits = cleaned;
  if (digits.startsWith('+')) {
    digits = digits.slice(1);
  } else if (digits.startsWith('00')) {
    digits = digits.slice(2);
  } else {
    const spec = COUNTRY_CALLING_CODE[defaultCountry];
    if (!digits.startsWith(spec.code)) {
      const stripped = digits.startsWith('0') ? digits.slice(1) : digits;
      digits = `${spec.code}${stripped}`;
    }
  }

  if (!/^\d+$/.test(digits)) return null;

  for (const spec of Object.values(COUNTRY_CALLING_CODE)) {
    if (digits.startsWith(spec.code)) {
      const national = digits.slice(spec.code.length);
      if (spec.localLengths.includes(national.length)) {
        return `+${digits}`;
      }
      return null;
    }
  }
  return null;
}

const CITY_CANONICAL: Record<string, string> = {
  // Saudi Arabia
  'جده': 'Jeddah',
  'جدة': 'Jeddah',
  'jeddah': 'Jeddah',
  'الخبر': 'Al Khobar',
  'khobar': 'Al Khobar',
  'al khobar': 'Al Khobar',
  'al-khobar': 'Al Khobar',
  'الرياض': 'Riyadh',
  'riyadh': 'Riyadh',
  'الدمام': 'Dammam',
  'dammam': 'Dammam',
  // Kuwait
  'السالمية': 'Salmiya',
  'السالميه': 'Salmiya',
  'salmiya': 'Salmiya',
  'حولي': 'Hawalli',
  'hawalli': 'Hawalli',
  'hawally': 'Hawalli',
  'الكويت': 'Kuwait City',
  'kuwait city': 'Kuwait City',
  // UAE
  'دبي': 'Dubai',
  'dubai': 'Dubai',
  'ابوظبي': 'Abu Dhabi',
  'أبوظبي': 'Abu Dhabi',
  'abu dhabi': 'Abu Dhabi',
  // Egypt
  'القاهرة': 'Cairo',
  'القاهره': 'Cairo',
  'cairo': 'Cairo',
  'الجيزة': 'Giza',
  'الجيزه': 'Giza',
  'giza': 'Giza',
  'الاسكندرية': 'Alexandria',
  'الإسكندرية': 'Alexandria',
  'alexandria': 'Alexandria',
};

export function normalizeMenaCity(raw: string): string {
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (!trimmed) return '';
  return CITY_CANONICAL[trimmed.toLowerCase()] ?? CITY_CANONICAL[trimmed] ?? trimmed;
}
