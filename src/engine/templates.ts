import type { MarketCode } from './quietHours.ts';

export type TemplateCategory = 'utility_confirmation' | 'marketing';

export type TemplateValidationInput = {
  category: TemplateCategory;
  body: string;
  buttons?: readonly string[];
};

export type TemplateValidationResult =
  | { valid: true; category: TemplateCategory }
  | {
      valid: false;
      reclassifiedAs: 'marketing';
      reason: 'promotional_content_in_confirmation';
      matchedTerm: string;
    };

const PROMOTIONAL_PATTERNS: readonly [string, RegExp][] = [
  ['percentage_discount', /\b\d{1,2}\s*%\s*off\b/i],
  ['discount', /\bdiscount\b/i],
  ['promo_code', /\bpromo(\s+code)?\b/i],
  ['coupon', /\bcoupon\b/i],
  ['voucher', /\bvoucher\b/i],
  ['special_offer', /\b(special\s+)?offer\b/i],
  ['sale', /\b(flash\s+)?sale\b/i],
  ['save_now', /\bsave\s+(\$?\d+|now)\b/i],
  ['arabic_discount', /خصم/],
  ['arabic_coupon', /كوبون/],
  ['arabic_offer', /عرض\s+خاص/],
];

/**
 * Meta reclassifies any mixed Utility + promotional template as Marketing.
 * Confirmation templates must stay strictly transactional.
 */
export function validateTemplate(input: TemplateValidationInput): TemplateValidationResult {
  if (input.category === 'marketing') {
    return { valid: true, category: 'marketing' };
  }

  const combined = [input.body, ...(input.buttons ?? [])].join(' ');
  for (const [label, pattern] of PROMOTIONAL_PATTERNS) {
    if (pattern.test(combined)) {
      return {
        valid: false,
        reclassifiedAs: 'marketing',
        reason: 'promotional_content_in_confirmation',
        matchedTerm: label,
      };
    }
  }

  return { valid: true, category: 'utility_confirmation' };
}

export type CountryRateCard = {
  market: MarketCode;
  countryLabel: string;
  currency: 'USD';
  utilityUsd: number;
  marketingUsd: number;
  source: string;
};

/**
 * Verified per-delivered-message USD rates from Meta WhatsApp Business Platform
 * rate card (checked Dec 2026). Kuwait maps to Meta's Rest of Middle East tier.
 */
export const META_WHATSAPP_RATES_USD: Record<MarketCode, CountryRateCard> = {
  EG: {
    market: 'EG',
    countryLabel: 'Egypt (+20)',
    currency: 'USD',
    utilityUsd: 0.0036,
    marketingUsd: 0.0644,
    source: 'Meta WhatsApp Business Platform USD rate card (checked Dec 2026)',
  },
  SA: {
    market: 'SA',
    countryLabel: 'Saudi Arabia (+966)',
    currency: 'USD',
    utilityUsd: 0.0107,
    marketingUsd: 0.0576,
    source: 'Meta WhatsApp Business Platform USD rate card (checked Dec 2026)',
  },
  AE: {
    market: 'AE',
    countryLabel: 'UAE (+971)',
    currency: 'USD',
    utilityUsd: 0.0157,
    marketingUsd: 0.0576,
    source: 'Meta WhatsApp Business Platform USD rate card (checked Dec 2026)',
  },
  KW: {
    market: 'KW',
    countryLabel: 'Kuwait (+965, Rest of Middle East tier)',
    currency: 'USD',
    utilityUsd: 0.0091,
    marketingUsd: 0.0392,
    source: 'Meta WhatsApp Business Platform USD rate card — Rest of Middle East tier (checked Dec 2026)',
  },
};

export function estimateMessageCost(market: MarketCode, category: TemplateCategory) {
  const card = META_WHATSAPP_RATES_USD[market];
  const costUsd = category === 'utility_confirmation' ? card.utilityUsd : card.marketingUsd;
  return {
    market: card.market,
    countryLabel: card.countryLabel,
    category,
    costUsd,
    currency: card.currency,
    source: card.source,
  };
}
