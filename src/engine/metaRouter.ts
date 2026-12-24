export type MetaTemplateCategory = 'UTILITY' | 'MARKETING';
export type MetaEndpoint = '/messages' | '/marketing_messages';

export type MetaSendRequest = {
  phoneNumberId: string;
  recipientPhone: string;
  templateName: string;
  declaredCategory: MetaTemplateCategory;
  idempotencyKey: string;
  nowMs?: number;
};

export type MetaTransportResponse =
  | { ok: true; messageId: string }
  | { ok: false; errorCode: number; detail: string };

export type MetaTransport = (
  endpoint: string,
  req: MetaSendRequest & { resolvedCategory: MetaTemplateCategory },
) => Promise<MetaTransportResponse>;

export type MetaRouteResult =
  | {
      status: 'sent';
      endpoint: MetaEndpoint;
      resolvedCategory: MetaTemplateCategory;
      messageId: string;
      reroutedFromCloud: boolean;
    }
  | {
      status: 'blocked_cooldown_131049';
      cooldownUntilMs: number;
      reason: 'per_user_frequency_cap_24h';
    }
  | {
      status: 'blocked_template_paused_132015';
      templateName: string;
      reason: 'template_paused_quality';
    }
  | {
      status: 'failed';
      endpoint: MetaEndpoint;
      errorCode: number;
      detail: string;
    };

export type TemplateCategoryUpdateEvent = {
  templateName: string;
  phase: 'warning' | 'completed';
  newCategory: MetaTemplateCategory;
};

const COOLDOWN_24H_MS = 24 * 60 * 60 * 1000;

/**
 * Dual-endpoint Meta router built for the 2026-2027 Cloud API -> Marketing Messages API split:
 * - UTILITY -> /{PHONE_NUMBER_ID}/messages
 * - MARKETING -> /{PHONE_NUMBER_ID}/marketing_messages
 * - Updates category cache ONLY on completed template_category_update (ignores 24h warning)
 * - Auto-reroutes 131063 once idempotently to /marketing_messages
 * - Enforces 24h marketing cooldown on 131049 (never blind-retry; Utility stays exempt)
 * - Pauses template on 132015
 */
export class MetaMessageRouter {
  private readonly categoryOverrides = new Map<string, MetaTemplateCategory>();
  private readonly pausedTemplates = new Set<string>();
  private readonly marketingCooldowns = new Map<string, number>();

  handleCategoryUpdate(event: TemplateCategoryUpdateEvent): { updated: boolean } {
    if (event.phase !== 'completed') {
      return { updated: false };
    }
    this.categoryOverrides.set(event.templateName, event.newCategory);
    return { updated: true };
  }

  unpauseTemplate(templateName: string): void {
    this.pausedTemplates.delete(templateName);
  }

  getResolvedCategory(templateName: string, declared: MetaTemplateCategory): MetaTemplateCategory {
    return this.categoryOverrides.get(templateName) ?? declared;
  }

  getMarketingCooldownUntil(recipientPhone: string): number | null {
    return this.marketingCooldowns.get(recipientPhone.trim()) ?? null;
  }

  isTemplatePaused(templateName: string): boolean {
    return this.pausedTemplates.has(templateName);
  }

  private endpointFor(category: MetaTemplateCategory): MetaEndpoint {
    return category === 'UTILITY' ? '/messages' : '/marketing_messages';
  }

  async dispatch(req: MetaSendRequest, transport: MetaTransport): Promise<MetaRouteResult> {
    const now = req.nowMs ?? Date.now();
    const phoneKey = req.recipientPhone.trim();

    if (this.pausedTemplates.has(req.templateName)) {
      return {
        status: 'blocked_template_paused_132015',
        templateName: req.templateName,
        reason: 'template_paused_quality',
      };
    }

    const resolvedCategory = this.getResolvedCategory(req.templateName, req.declaredCategory);

    // 131049 frequency-cap cooldown applies strictly to MARKETING; UTILITY is exempt.
    if (resolvedCategory === 'MARKETING') {
      const until = this.marketingCooldowns.get(phoneKey);
      if (until !== undefined && now < until) {
        return {
          status: 'blocked_cooldown_131049',
          cooldownUntilMs: until,
          reason: 'per_user_frequency_cap_24h',
        };
      }
    }

    const endpoint = this.endpointFor(resolvedCategory);
    const fullPath = `/${req.phoneNumberId}${endpoint}`;
    const res = await transport(fullPath, { ...req, resolvedCategory });

    if (res.ok) {
      return {
        status: 'sent',
        endpoint,
        resolvedCategory,
        messageId: res.messageId,
        reroutedFromCloud: false,
      };
    }

    // 131063: Cloud API rejected a template reclassified as Marketing -> update cache & reroute once idempotently.
    if (res.errorCode === 131063 && endpoint === '/messages') {
      this.categoryOverrides.set(req.templateName, 'MARKETING');

      const until = this.marketingCooldowns.get(phoneKey);
      if (until !== undefined && now < until) {
        return {
          status: 'blocked_cooldown_131049',
          cooldownUntilMs: until,
          reason: 'per_user_frequency_cap_24h',
        };
      }

      const mmPath = `/${req.phoneNumberId}/marketing_messages`;
      const rerouted = await transport(mmPath, { ...req, resolvedCategory: 'MARKETING' });
      if (rerouted.ok) {
        return {
          status: 'sent',
          endpoint: '/marketing_messages',
          resolvedCategory: 'MARKETING',
          messageId: rerouted.messageId,
          reroutedFromCloud: true,
        };
      }
      return this.handleError(rerouted.errorCode, rerouted.detail, '/marketing_messages', req.templateName, phoneKey, now);
    }

    return this.handleError(res.errorCode, res.detail, endpoint, req.templateName, phoneKey, now);
  }

  private handleError(
    errorCode: number,
    detail: string,
    endpoint: MetaEndpoint,
    templateName: string,
    phoneKey: string,
    now: number,
  ): MetaRouteResult {
    if (errorCode === 131049) {
      const cooldownUntilMs = now + COOLDOWN_24H_MS;
      this.marketingCooldowns.set(phoneKey, cooldownUntilMs);
      return {
        status: 'blocked_cooldown_131049',
        cooldownUntilMs,
        reason: 'per_user_frequency_cap_24h',
      };
    }

    if (errorCode === 132015) {
      this.pausedTemplates.add(templateName);
      return {
        status: 'blocked_template_paused_132015',
        templateName,
        reason: 'template_paused_quality',
      };
    }

    return {
      status: 'failed',
      endpoint,
      errorCode,
      detail,
    };
  }
}
