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
  serviceUsd: number;
  freeServiceMonthlyTier: number;
  effectiveDate: string;
  source: string;
};

/**
 * Verified per-delivered-message USD rates reflecting Meta's Oct 1, 2026 overhaul:
 * - Kuwait (+965) moved from Rest of Middle East to standalone pricing ($0.0440 utility / $0.0792 marketing).
 * - Utility inside 24h CSW and service replies after the 1,000/mo free tier are billed at the market's utility rate.
 */
export const META_WHATSAPP_RATES_USD: Record<MarketCode, CountryRateCard> = {
  EG: {
    market: 'EG',
    countryLabel: 'Egypt (+20)',
    currency: 'USD',
    utilityUsd: 0.0036,
    marketingUsd: 0.0644,
    serviceUsd: 0.0036,
    freeServiceMonthlyTier: 1000,
    effectiveDate: '2026-10-01',
    source: 'Meta WhatsApp Business Platform USD rate card (partner-republished Oct–Dec 2026)',
  },
  SA: {
    market: 'SA',
    countryLabel: 'Saudi Arabia (+966)',
    currency: 'USD',
    utilityUsd: 0.0107,
    marketingUsd: 0.0576,
    serviceUsd: 0.0107,
    freeServiceMonthlyTier: 1000,
    effectiveDate: '2026-10-01',
    source: 'Meta WhatsApp Business Platform USD rate card (partner-republished Oct–Dec 2026)',
  },
  AE: {
    market: 'AE',
    countryLabel: 'UAE (+971)',
    currency: 'USD',
    utilityUsd: 0.0157,
    marketingUsd: 0.0576,
    serviceUsd: 0.0157,
    freeServiceMonthlyTier: 1000,
    effectiveDate: '2026-10-01',
    source: 'Meta WhatsApp Business Platform USD rate card (partner-republished Oct–Dec 2026)',
  },
  KW: {
    market: 'KW',
    countryLabel: 'Kuwait (+965, standalone Oct 2026 rate)',
    currency: 'USD',
    utilityUsd: 0.044,
    marketingUsd: 0.0792,
    serviceUsd: 0.044,
    freeServiceMonthlyTier: 1000,
    effectiveDate: '2026-10-01',
    source: 'Meta WhatsApp Business Platform standalone Kuwait rate (effective Oct 1, 2026)',
  },
};

export type FlowVsBotCostComparison = {
  market: MarketCode;
  countryLabel: string;
  oneStepFlowUsd: number;
  multiTurnBotUsd: number;
  botTurns: number;
  savedPerOrderUsd: number;
  source: string;
};

/**
 * Compares 1-screen Endpointless WhatsApp Flow (1 utility message + 1 free inbound nfm_reply)
 * against a multi-turn bot (1 utility message + N-1 billed outbound service replies after free tier).
 */
export function compareFlowVsBotCost(market: MarketCode, botTurns = 4): FlowVsBotCostComparison {
  const safeTurns = Math.max(1, Math.floor(botTurns));
  const card = META_WHATSAPP_RATES_USD[market];
  const oneStepFlowUsd = Number(card.utilityUsd.toFixed(4));
  const multiTurnBotUsd = Number((card.utilityUsd + (safeTurns - 1) * card.serviceUsd).toFixed(4));
  const savedPerOrderUsd = Number((multiTurnBotUsd - oneStepFlowUsd).toFixed(4));

  return {
    market: card.market,
    countryLabel: card.countryLabel,
    oneStepFlowUsd,
    multiTurnBotUsd,
    botTurns: safeTurns,
    savedPerOrderUsd,
    source: card.source,
  };
}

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
