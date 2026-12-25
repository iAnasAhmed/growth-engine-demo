import type { AdapterName } from './engine/adapters';
import type { MarketCode } from './engine/quietHours';

export type Lang = 'en' | 'ar' | 'sq';
export type ViewMode = 'story' | 'engineer';
export type StoryScenarioId = 'confirmed' | 'silent' | 'blocked_shopify' | 'damaged' | 'refused_rto';

export type Copy = {
  brandName: string;
  brandBy: string;
  modeStory: string;
  modeEngineer: string;
  switchLang: string;
  openProviderDemo: string;
  backToEngine: string;
  story: {
    eyebrow: string;
    titleLine1: string;
    titleLine2: string;
    lead: string;
    scenariosLabel: string;
    scenarios: Record<StoryScenarioId, { title: string; subtitle: string }>;
    timelineHeading: string;
    previewHeading: string;
    waHeader: string;
    waSubheader: string;
    waBody: string;
    waUpdatedAddress: string;
    waHint: string;
    waButtons: {
      confirm: string;
      change_address: string;
      cancel: string;
      silent: string;
    };
    waCustomerReplyLabel: string;
    waReminderBubble: string;
    flowToggleLabel: string;
    flowTitle: string;
    flowShortAddrLabel: string;
    flowDateLabel: string;
    flowSubmitBtn: string;
    flowSavedPrefix: string;
    costStripTitle: string;
    costFlowLabel: string;
    costBotLabel: string;
    costSavedLabel: string;
    emailCardTitle: string;
    emailSentBadge: string;
    emailHeldBadge: string;
    emailSubject: string;
    emailBody: string;
    emailFooter: string;
    emailHeldReasons: {
      cancelled: string;
      shopify: string;
      pending: string;
      refused_rto: string;
    };
    capiTitle: string;
    capiSentBadge: string;
    capiWithheldBadge: string;
    capiSentBody: string;
    capiWithheldBody: string;
    savoTitle: string;
    savoBadge: string;
    savoBody: string;
    supportTitle: string;
    supportBadge: string;
    supportBody: string;
    steps: {
      social: { title: string; tool: string };
      visit: { title: string; tool: string };
      whatsapp: { title: string; tool: string };
      delivery: { title: string; tool: string };
      email: { title: string; tool: string };
      feedback: { title: string; tool: string };
    };
    stepStatus: {
      done: string;
      held: string;
      waiting: string;
      cancelled: string;
      off: string;
    };
    ctaTitle: string;
    ctaBody: string;
    ctaButton: string;
  };
  engineer: {
    eyebrow: string;
    titleLine1: string;
    titleLine2: string;
    lead: string;
    adaptersHeading: string;
    adaptersLead: string;
    adapters: Record<AdapterName, string>;
    swapKlaviyo: string;
    journeyStatusLabel: string;
    journeyIntact: string;
    activeProviderLabel: string;
    safeguardsHeading: string;
    safeguardsLead: string;
    tests: {
      state: { title: string; desc: string; button: string; idle: string; result: string };
      dedupe: { title: string; desc: string; button: string; idle: string; resultPrefix: string };
      quiet: { title: string; desc: string; ramadan: string; confirmNote: string };
      consent: { title: string; desc: string; optInBtn: string; stopBtn: string; active: string; blocked: string };
      template: { title: string; desc: string; toggle: string; valid: string; rejected: string; rateNote: string };
      priority: { title: string; desc: string; button: string; idle: string };
      dlq: { title: string; desc: string; button: string; idle: string; result: string };
    };
    chaosHeading: string;
    chaosLead: string;
    chaos: {
      otoBtn: string;
      otoIdle: string;
      capBtn: string;
      capIdle: string;
      rerouteBtn: string;
      rerouteIdle: string;
      replayBtn: string;
      replayIdle: string;
    };
    inspectorHeading: string;
    inspectorLead: string;
    inspectorLabels: {
      eventRow: string;
      consentRow: string;
      kwdFormat: string;
      bidiCheck: string;
      capiKey: string;
      holdoutRow: string;
    };
    copyAuditBtn: string;
    copiedAuditBtn: string;
    markets: Record<MarketCode, string>;
    tradeoffHeading: string;
    tradeoffBody: string;
    tradeoffSource: string;
    testsBadge: string;
    backToStory: string;
  };
  footerNote: string;
  portfolioLink: string;
};

export const COPY: Record<Lang, Copy> = {
  en: {
    brandName: 'Growth Engine',
    brandBy: 'by Anas Ahmed',
    modeStory: 'Story View',
    modeEngineer: 'Engineer Lab',
    switchLang: 'عربي',
    openProviderDemo: 'Local tools',
    backToEngine: 'Back to Growth Engine',
    story: {
      eyebrow: 'Anas Ahmed / MarTech Engineer',
      titleLine1: 'What we say to each customer,',
      titleLine2: 'and when, with their permission.',
      lead: 'Pick a real MENA cash-on-delivery scenario below — or tap inside the WhatsApp Flow — to see how Growth Engine cuts wasted COD messages, gates on real courier delivery, and protects your Meta ad signal.',
      scenariosLabel: 'Try a real COD scenario',
      scenarios: {
        confirmed: {
          title: 'Confirmed COD order',
          subtitle: 'Happy path from social post to 5/5 review + CAPI',
        },
        silent: {
          title: 'Silent customer',
          subtitle: '1 polite reminder, then handed to Savo’s call list',
        },
        blocked_shopify: {
          title: 'Blocked before delivery',
          subtitle: 'Shopify says “fulfilled”, courier hasn’t delivered yet',
        },
        refused_rto: {
          title: 'Refused at door (RTO)',
          subtitle: 'Bosta exceptionCode 4 → email & Meta CAPI withheld',
        },
        damaged: {
          title: 'Damaged parcel',
          subtitle: 'Linked complaint creates 1 support task, never duplicates',
        },
      },
      timelineHeading: '6-step customer journey',
      previewHeading: 'What the customer & team see',
      waHeader: 'Store WhatsApp · 1-Screen Flow (Simulated)',
      waSubheader: 'Order #ORD-DEMO-2001 · 15.750 KWD · Nadia Al-Mansoor',
      waBody: 'Hi Nadia, thanks for your COD order of Weekend Roast (15.750 KWD). Confirm, fix address, or reschedule in one tap:',
      waUpdatedAddress: 'Updated delivery address saved: Hawalli Street 12, Kuwait.',
      waHint: 'Tap a customer reply or open the 1-screen Flow below:',
      waButtons: {
        confirm: 'Confirm order',
        change_address: 'Change address',
        cancel: 'Cancel order',
        silent: 'No reply (stay silent)',
      },
      waCustomerReplyLabel: 'Customer tapped:',
      waReminderBubble: 'Polite reminder (1 of 1): Hi Nadia, checking in on order #ORD-DEMO-2001. Reply to confirm or cancel anytime.',
      flowToggleLabel: 'Open 1-screen Flow (Short Address / Date)',
      flowTitle: 'Endpointless WhatsApp Flow · COD_CONFIRM_SCREEN',
      flowShortAddrLabel: 'Saudi Short Address (e.g. RRRD2929)',
      flowDateLabel: 'Or reschedule delivery date',
      flowSubmitBtn: 'Submit free inbound nfm_reply',
      flowSavedPrefix: 'Flow reply verified via flow_token:',
      costStripTitle: 'Oct 1, 2026 Meta Billing — 1-Step Flow vs 4-Turn Bot',
      costFlowLabel: '1-step Flow',
      costBotLabel: '4-turn bot',
      costSavedLabel: 'Saved / order',
      emailCardTitle: 'Post-delivery follow-up email',
      emailSentBadge: 'Sent to test inbox',
      emailHeldBadge: 'Held back safely',
      emailSubject: 'Subject: How is your Weekend Roast, Nadia?',
      emailBody: 'Your courier confirmed delivery today. Reply if anything arrived damaged, or share a 10-second rating.',
      emailFooter: 'Opt-in recorded · Unsubscribe / STOP link included · Test inbox only',
      emailHeldReasons: {
        cancelled: 'Held: customer cancelled on WhatsApp — no follow-up email or review request will ever go out.',
        shopify: 'Held: Shopify marked this order “fulfilled”, but the courier has not confirmed delivery yet. Follow-ups wait for the courier.',
        pending: 'Held: customer has not confirmed yet and delivery is still pending.',
        refused_rto: 'Held: courier reported refusal at door (Bosta exceptionCode 4 / RTO). Post-delivery email and review request are suppressed.',
      },
      capiTitle: 'Settled-COD Meta CAPI signal',
      capiSentBadge: 'Dispatched · business_messaging',
      capiWithheldBadge: 'Withheld · Protects ad spend',
      capiSentBody: 'Courier confirmed COD delivery within the 7-day ceiling → Purchase (15.750 KWD) dispatched once with captured ctwa_clid and local capi_dispatches dedupe.',
      capiWithheldBody: 'Order is not courier-delivered. Meta CAPI Purchase is withheld so your ad algorithm stops optimizing on fake or refused COD orders.',
      savoTitle: 'Handed to Savo’s call list',
      savoBadge: 'No spam · 1 reminder max',
      savoBody: 'Nadia stayed silent after 1 reminder. Instead of burning more WhatsApp messages, the engine queued ORD-DEMO-2001 for a quick human confirmation call in Savo.',
      supportTitle: 'Support task created',
      supportBadge: '1 task · Linked to order',
      supportBody: 'Nadia reported: “The parcel arrived damaged.” Verified against order #ORD-DEMO-2001 and courier delivery ID DEL-DEMO-2001 → 1 support task (SUPPORT/FB-COMP-2001) created.',
      steps: {
        social: { title: 'Social post starts the visit', tool: 'Postiz' },
        visit: { title: 'Visit attributed with UTMs', tool: 'OpenPanel' },
        whatsapp: { title: 'WhatsApp COD confirmation', tool: 'WhatsApp Flow' },
        delivery: { title: 'Courier marks “delivered”', tool: 'Bosta / OTO gate' },
        email: { title: 'Follow-up email + CAPI signal', tool: 'useSend · CAPI' },
        feedback: { title: 'Feedback & support task', tool: 'Formbricks' },
      },
      stepStatus: {
        done: 'Done',
        held: 'Held',
        waiting: 'Waiting',
        cancelled: 'Stopped',
        off: 'Tool off',
      },
      ctaTitle: 'Want to stress-test the V2 engineering underneath?',
      ctaBody: 'Unplug adapters, trigger Meta 131049 / 131063 failures, replay poison DLQ webhooks, and inspect the 3-year PDPL consent ledger.',
      ctaButton: 'Open Engineer Lab →',
    },
    engineer: {
      eyebrow: 'Engineer Lab / V2 Architecture & Safeguards',
      titleLine1: 'Swappable adapters.',
      titleLine2: 'MENA-hardened guardrails.',
      lead: 'Every commerce, courier, and messaging tool sits behind a typed adapter contract, covered by 64 automated tests. Run live engine modules, inject real MENA chaos events, and inspect the append-only ledger below.',
      adaptersHeading: '1. Swappable adapters (unplug any tool)',
      adaptersLead: 'Turn any adapter off — or swap useSend for a client’s Klaviyo adapter — without breaking the journey.',
      adapters: {
        social: 'Postiz (Social)',
        visits: 'OpenPanel (Visits)',
        whatsapp: 'WhatsApp Flow',
        email: 'useSend (Email)',
        feedback: 'Formbricks (Optional)',
      },
      swapKlaviyo: 'Swap useSend → Klaviyo',
      journeyStatusLabel: 'Journey status:',
      journeyIntact: 'Completed cleanly with 0 crashes',
      activeProviderLabel: 'Active email provider:',
      safeguardsHeading: '2. Stress-test the 7 core safeguards',
      safeguardsLead: 'Each card runs the real TypeScript module from src/engine/.',
      tests: {
        state: {
          title: '1. Forward-only order state',
          desc: 'A late courier “delivered” webhook arriving after a return must never trigger a follow-up.',
          button: 'Send late “delivered” after return',
          idle: 'Click to test terminal state protection.',
          result: 'Rejected (terminal_state_returned) · allowsFollowUp = false',
        },
        dedupe: {
          title: '2. Two-layer duplicate protection',
          desc: 'Enforces unique webhook event ID + unique (orderId, step) atomically (SQLite PRIMARY KEY on Node).',
          button: 'Replay same webhook 3× at once',
          idle: 'Click to fire 3 concurrent Promise.all replays.',
          resultPrefix: '3 concurrent replays →',
        },
        quiet: {
          title: '3. Quiet hours by real IANA time zone',
          desc: 'Handles Cairo DST, Kuwait, KSA (22:00–09:00; 01:00–12:00 in Ramadan), and UAE (21:00–07:00).',
          ramadan: 'Ramadan hours (KSA)',
          confirmNote: 'Order confirmations are always exempt.',
        },
        consent: {
          title: '4. Consent record & STOP opt-out',
          desc: 'Requires stored opt-in wording + opt-out notice on marketing sends. One opt-out stops everything.',
          optInBtn: 'Record opt-in',
          stopBtn: 'Customer sends STOP',
          active: 'Allowed · Stored wording: “I agree to receive updates on WhatsApp.”',
          blocked: 'Blocked (opted_out) · All further sends stopped immediately.',
        },
        template: {
          title: '5. Meta template guard & Oct 2026 USD rates',
          desc: 'Meta reclassifies mixed confirmation templates as Marketing. Kuwait jumped to $0.0440 utility on Oct 1, 2026.',
          toggle: 'Add “10% off” inside confirmation',
          valid: 'Valid Utility confirmation template',
          rejected: 'Rejected — Meta reclassifies as Marketing',
          rateNote: 'Oct 1, 2026 Meta USD rates (Utility / Marketing).',
        },
        priority: {
          title: '6. Priority lanes',
          desc: 'Order confirmations always jump ahead of queued marketing broadcasts.',
          button: 'Queue 2 marketing + 2 confirmations',
          idle: 'Click to drain the two-lane priority queue.',
        },
        dlq: {
          title: '7. Retries with backoff & dead-letter list',
          desc: 'Transient failures retry with exponential backoff before landing in the dead-letter queue.',
          button: 'Simulate 3× provider timeout',
          idle: 'Click to run DeliveryTracker.sendWithRetry().',
          result: '3 attempts (500ms, 1000ms backoff) → 1 item in dead-letter list',
        },
      },
      chaosHeading: '3. V2 Chaos & Replay simulator',
      chaosLead: 'Inject real late-2026 MENA webhook & Meta API failure modes in one click.',
      chaos: {
        otoBtn: 'Inject out-of-order OTO webhook',
        otoIdle: 'Tests CourierStatusGuard rejecting a late outForDelivery after delivered.',
        capBtn: 'Inject Meta 131049 frequency cap',
        capIdle: 'Tests 24h marketing cooldown (no blind retry) while Utility stays exempt.',
        rerouteBtn: 'Inject 131063 Cloud→MM reroute',
        rerouteIdle: 'Tests automatic idempotent reroute from /messages to /marketing_messages.',
        replayBtn: 'Poison webhook → DLQ → Replay 2×',
        replayIdle: 'Tests InMemoryLedger DLQ replay ingesting once and blocking duplicate replay.',
      },
      inspectorHeading: '4. Live Event Ledger, BiDi & CAPI Inspector',
      inspectorLead: 'Real output from InMemoryLedger, formatMinorUnits, lintWhatsAppTemplate, and SettledCodCapiDispatcher.',
      inspectorLabels: {
        eventRow: 'Append-only event row',
        consentRow: '3-year PDPL consent retention',
        kwdFormat: '3-decimal KWD minor-unit math',
        bidiCheck: 'BiDi Unicode isolate guard',
        capiKey: 'Local capi_dispatches key',
        holdoutRow: 'Deterministic incrementality holdout',
      },
      copyAuditBtn: 'Copy audit JSON',
      copiedAuditBtn: 'Copied JSON ✓',
      markets: {
        EG: 'Egypt (Cairo)',
        KW: 'Kuwait',
        SA: 'Saudi Arabia (Riyadh)',
        AE: 'UAE (Dubai)',
      },
      tradeoffHeading: '5. Honest trade-off: Self-host vs SaaS',
      tradeoffBody: 'Self-hosting Postiz, OpenPanel, useSend, and Formbricks avoids per-profile SaaS tiers (Klaviyo email-only is $100/mo at 5,000 profiles and $150/mo at 10,000), while avoiding Wati’s ~18–20% Meta markup. The catch is engineering upkeep: updates, backups, and email deliverability. Because every step sits behind an adapter, a store can start on managed SaaS and self-host only what pays for its upkeep.',
      tradeoffSource: 'Sources: Klaviyo official pricing & Oct 2026 Meta WhatsApp USD rate card.',
      testsBadge: '64 automated tests passing · Security gate PASSED',
      backToStory: '← Back to Story View',
    },
    footerNote: 'Demo data only · No real customers or live messages sent.',
    portfolioLink: 'ianasahmed.com',
  },
  ar: {
    brandName: 'محرك النمو',
    brandBy: 'من أنس أحمد',
    modeStory: 'عرض القصة',
    modeEngineer: 'مختبر المهندس',
    switchLang: 'English',
    openProviderDemo: 'الأدوات المحلية',
    backToEngine: 'العودة لمحرك النمو',
    story: {
      eyebrow: 'أنس أحمد / مهندس تقنيات التسويق',
      titleLine1: 'ماذا نقول لكل عميل،',
      titleLine2: 'ومتى، وبإذنه.',
      lead: 'اختر سيناريو حقيقي لطلبات الدفع عند الاستلام في الخليج ومصر — أو جرّب نموذج واتساب من شاشة واحدة — لترى كيف يقلل النظام تكلفة الرسائل ويحمي إشارات إعلانات ميتا.',
      scenariosLabel: 'جرّب سيناريو دفع عند الاستلام',
      scenarios: {
        confirmed: {
          title: 'طلب مؤكد بنجاح',
          subtitle: 'من المنشور الاجتماعي حتى التقييم وإرسال CAPI',
        },
        silent: {
          title: 'عميل لم يرد',
          subtitle: 'تذكير واحد مهذب ثم تحويله لقائمة اتصال Savo',
        },
        blocked_shopify: {
          title: 'حجب قبل التوصيل',
          subtitle: 'Shopify سجّل «مكتمل» لكن شركة الشحن لم توصّل بعد',
        },
        refused_rto: {
          title: 'رفض عند الباب (مرتجع)',
          subtitle: 'كود بوسطة 4 ← حجب البريد وإيقاف إشارة Meta CAPI',
        },
        damaged: {
          title: 'شحنة متضررة',
          subtitle: 'شكوى مرتبطة بالطلب تنشئ مهمة دعم واحدة دون تكرار',
        },
      },
      timelineHeading: 'رحلة العميل (6 خطوات)',
      previewHeading: 'ما يراه العميل وفريق المتجر',
      waHeader: 'واتساب المتجر · نموذج شاشة واحدة (محاكاة)',
      waSubheader: 'طلب #ORD-DEMO-2001 · 15.750 د.ك · نادية المنصور',
      waBody: 'مرحباً نادية، شكراً لطلبك Weekend Roast (15.750 د.ك — دفع عند الاستلام). أكدي الطلب أو عدّلي العنوان أو الموعد بضغطة واحدة:',
      waUpdatedAddress: 'تم حفظ العنوان الجديد: حولي شارع 12، الكويت.',
      waHint: 'اختر رد العميل أو افتح نموذج الشاشة الواحدة بالأسفل:',
      waButtons: {
        confirm: 'تأكيد الطلب',
        change_address: 'تغيير العنوان',
        cancel: 'إلغاء الطلب',
        silent: 'بدون رد (صامت)',
      },
      waCustomerReplyLabel: 'اختار العميل:',
      waReminderBubble: 'تذكير مهذب (1 من 1): مرحباً نادية، نتابع معك بخصوص الطلب #ORD-DEMO-2001. يمكنك التأكيد أو الإلغاء في أي وقت.',
      flowToggleLabel: 'افتح نموذج الشاشة الواحدة (العنوان المختصر / التاريخ)',
      flowTitle: 'نموذج واتساب بدون خادم · COD_CONFIRM_SCREEN',
      flowShortAddrLabel: 'العنوان الوطني المختصر (مثال RRRD2929)',
      flowDateLabel: 'أو إعادة جدولة تاريخ التوصيل',
      flowSubmitBtn: 'إرسال رد nfm_reply مجاني',
      flowSavedPrefix: 'تم التحقق من الرد عبر flow_token:',
      costStripTitle: 'تسعير ميتا (1 أكتوبر 2026) — نموذج شاشة واحدة مقابل بوت 4 رسائل',
      costFlowLabel: 'نموذج شاشة واحدة',
      costBotLabel: 'بوت 4 رسائل',
      costSavedLabel: 'التوفير / طلب',
      emailCardTitle: 'بريد المتابعة بعد التوصيل',
      emailSentBadge: 'أُرسل لبريد الاختبار',
      emailHeldBadge: 'محجوب لحماية العميل',
      emailSubject: 'العنوان: كيف كانت تجربتك مع Weekend Roast يا نادية؟',
      emailBody: 'أكدت شركة الشحن تسليم طلبك اليوم. أخبرنا إذا وصل أي منتج متضرراً أو شاركنا تقييمك في 10 ثوانٍ.',
      emailFooter: 'تم تسجيل الموافقة · يحتوي رابط إلغاء الاشتراك · بريد اختبار فقط',
      emailHeldReasons: {
        cancelled: 'محجوب: ألغى العميل الطلب عبر واتساب — لن يُرسل أي بريد متابعة أو طلب تقييم.',
        shopify: 'محجوب: سجّل Shopify الطلب «مكتمل»، لكن شركة الشحن لم تؤكد التوصيل بعد.',
        pending: 'محجوب: لم يؤكد العميل الطلب بعد وحالة التوصيل لا تزال قيد الانتظار.',
        refused_rto: 'محجوب: أبلغت شركة الشحن برفض الاستلام عند الباب (كود بوسطة 4 / مرتجع). تم إيقاف بريد المتابعة والتقييم.',
      },
      capiTitle: 'إشارة Meta CAPI للطلبات المسلّمة فقط',
      capiSentBadge: 'أُرسلت · business_messaging',
      capiWithheldBadge: 'محجوبة · حماية لميزانية الإعلانات',
      capiSentBody: 'أكدت شركة الشحن التحصيل خلال سقف الـ 7 أيام ← أُرسلت عملية الشراء (15.750 د.ك) مرة واحدة مع ctwa_clid وحماية تكرار محلية.',
      capiWithheldBody: 'الطلب لم يُسلّم بعد عبر شركة الشحن. تم حجب إشارة Purchase عن ميتا حتى لا تتعلم الخوارزمية على طلبات مرفوضة أو وهمية.',
      savoTitle: 'تم التحويل لقائمة اتصال Savo',
      savoBadge: 'بدون إزعاج · تذكير واحد كحد أقصى',
      savoBody: 'لم ترد نادية بعد تذكير واحد. بدلاً من استنزاف رسائل واتساب مدفوعة، أضاف النظام الطلب ORD-DEMO-2001 لقائمة اتصال في Savo.',
      supportTitle: 'تم إنشاء مهمة دعم',
      supportBadge: 'مهمة واحدة · مرتبطة بالطلب',
      supportBody: 'أبلغت نادية: «وصلت الشحنة متضررة.» بعد التحقق من رقم الطلب ORD-DEMO-2001 ورقم التوصيل DEL-DEMO-2001 ← تم إنشاء مهمة دعم واحدة (SUPPORT/FB-COMP-2001).',
      steps: {
        social: { title: 'منشور اجتماعي يبدأ الزيارة', tool: 'Postiz' },
        visit: { title: 'نسبة الزيارة بوسوم UTM', tool: 'OpenPanel' },
        whatsapp: { title: 'تأكيد واتساب للدفع عند الاستلام', tool: 'WhatsApp Flow' },
        delivery: { title: 'شركة الشحن تؤكد «تم التوصيل»', tool: 'بوابة Bosta / OTO' },
        email: { title: 'بريد المتابعة + إشارة CAPI', tool: 'useSend · CAPI' },
        feedback: { title: 'التقييم ومهمة الدعم', tool: 'Formbricks' },
      },
      stepStatus: {
        done: 'تم',
        held: 'محجوب',
        waiting: 'بانتظار الرد',
        cancelled: 'متوقف',
        off: 'الأداة متوقفة',
      },
      ctaTitle: 'تريد فحص هندسة الإصدار الثاني خلف الواجهة؟',
      ctaBody: 'افصل أي أداة، اختبر أعطال ميتا 131049 و131063، أعد تشغيل رسائل قائمة الفشل، وافحص سجل الموافقة لمدة 3 سنوات.',
      ctaButton: 'افتح مختبر المهندس ←',
    },
    engineer: {
      eyebrow: 'مختبر المهندس / بنية وضمانات V2',
      titleLine1: 'محولات قابلة للتبديل.',
      titleLine2: 'ضمانات مصممة لسوق الشرق الأوسط.',
      lead: 'كل أداة متجر أو شحن أو مراسلة تعمل خلف عقد برمجي موحد ومغطى بـ 64 اختباراً تلقائياً. اختبر محرك الكود الحقيقي وأعطال الويب هوك والسجل غير القابل للتعديل بالأسفل.',
      adaptersHeading: '1. محولات قابلة للتبديل (افصل أي أداة)',
      adaptersLead: 'أوقف أي أداة — أو بدّل useSend بمحول Klaviyo — دون أن تتعطل الرحلة.',
      adapters: {
        social: 'Postiz (المنشورات)',
        visits: 'OpenPanel (الزيارات)',
        whatsapp: 'WhatsApp Flow',
        email: 'useSend (البريد)',
        feedback: 'Formbricks (اختياري)',
      },
      swapKlaviyo: 'بدّل useSend ← Klaviyo',
      journeyStatusLabel: 'حالة الرحلة:',
      journeyIntact: 'اكتملت بنجاح دون أي خطأ',
      activeProviderLabel: 'مزوّد البريد النشط:',
      safeguardsHeading: '2. اختبر الضمانات السبع الأساسية',
      safeguardsLead: 'كل بطاقة تشغّل الوحدة البرمجية الحقيقية من src/engine/.',
      tests: {
        state: {
          title: '1. حالة طلب للأمام فقط',
          desc: 'وصول إشعار «تم التوصيل» متأخر بعد «مرتجع» لا يُطلق أي رسالة متابعة أبداً.',
          button: 'أرسل «تم التوصيل» بعد مرتجع',
          idle: 'اضغط لاختبار حماية الحالة النهائية.',
          result: 'مرفوض (terminal_state_returned) · allowsFollowUp = false',
        },
        dedupe: {
          title: '2. حماية التكرار بطبقتين',
          desc: 'تمنع تكرار معرف الحدث وتكرار (الطلب + الخطوة) معاً (وبقيود SQLite PRIMARY KEY).',
          button: 'أعد إرسال نفس الحدث 3 مرات معاً',
          idle: 'اضغط لتشغيل 3 طلبات متزامنة عبر Promise.all.',
          resultPrefix: '3 محاولات متزامنة ←',
        },
        quiet: {
          title: '3. ساعات الهدوء بالتوقيت الحقيقي',
          desc: 'تراعي التوقيت الصيفي للقاهرة، والكويت، والسعودية (22:00–09:00، وفي رمضان 01:00–12:00)، والإمارات (21:00–07:00).',
          ramadan: 'ساعات رمضان (السعودية)',
          confirmNote: 'رسائل تأكيد الطلبات معفاة دائماً.',
        },
        consent: {
          title: '4. سجل الموافقة وإلغاء الاشتراك',
          desc: 'تشترط نص موافقة مسجّل وخيار إلغاء اشتراك في الرسائل التسويقية. طلب إيقاف واحد يوقف كل الرسائل.',
          optInBtn: 'تسجيل الموافقة',
          stopBtn: 'العميل يرسل توقف',
          active: 'مسموح · النص المسجل: «أوافق على استلام تحديثات الطلب عبر واتساب.»',
          blocked: 'محجوب (opted_out) · توقفت كل الرسائل فوراً.',
        },
        template: {
          title: '5. فحص قوالب ميتا وأسعار أكتوبر 2026',
          desc: 'تعيد ميتا تصنيف أي رسالة تأكيد تحتوي خصماً كرسالة تسويقية. سعر الكويت ارتفع إلى $0.0440 للرسالة الخدمية في أكتوبر 2026.',
          toggle: 'أضف «خصم 10%» داخل رسالة التأكيد',
          valid: 'قالب تأكيد خدمي (Utility) صالح',
          rejected: 'مرفوض — ميتا تصنّفه كرسالة تسويقية',
          rateNote: 'أسعار ميتا بالدولار — أكتوبر 2026 (خدمي / تسويقي).',
        },
        priority: {
          title: '6. مسارات الأولوية',
          desc: 'تأكيدات الطلبات تتجاوز دائماً الرسائل التسويقية المنتظرة في الطابور.',
          button: 'أضف 2 تسويق + 2 تأكيد طلب',
          idle: 'اضغط لتفريغ طابور الأولوية.',
        },
        dlq: {
          title: '7. إعادة المحاولة وقائمة الفشل',
          desc: 'الأعطال المؤقتة تعيد المحاولة بتأخير متصاعد ثم تنتقل لقائمة الفشل للمراجعة.',
          button: 'محاكاة 3 أعطال متتالية',
          idle: 'اضغط لتشغيل DeliveryTracker.sendWithRetry().',
          result: '3 محاولات (تأخير 500ms ثم 1000ms) ← عنصر واحد في قائمة الفشل',
        },
      },
      chaosHeading: '3. محاكي الأعطال وإعادة التشغيل (V2)',
      chaosLead: 'اختبر أعطال ويب هوك الشحن وواجهات ميتا الحقيقية لعام 2026 بضغطة واحدة.',
      chaos: {
        otoBtn: 'إرسال ويب هوك OTO بترتيب خاطئ',
        otoIdle: 'يختبر CourierStatusGuard في رفض حالة قديمة بعد التسليم.',
        capBtn: 'محاكاة حد التكرار Meta 131049',
        capIdle: 'يختبر تهدئة 24 ساعة للتسويق دون إعادة محاولة عمياء مع إعفاء التأكيد.',
        rerouteBtn: 'محاكاة إعادة توجيه 131063 تلقائياً',
        rerouteIdle: 'يختبر التحويل التلقائي من /messages إلى /marketing_messages.',
        replayBtn: 'ويب هوك تالف ← قائمة الفشل ← إعادة تشغيل ×2',
        replayIdle: 'يختبر إعادة تشغيل DLQ مرة واحدة ومنع الإدخال المكرر.',
      },
      inspectorHeading: '4. فاحص السجل وBiDi وإشارات CAPI',
      inspectorLead: 'مخرجات حقيقية من InMemoryLedger وformatMinorUnits وlintWhatsAppTemplate وSettledCodCapiDispatcher.',
      inspectorLabels: {
        eventRow: 'سجل الأحداث غير القابل للتعديل',
        consentRow: 'حفظ سجل الموافقة 3 سنوات (PDPL)',
        kwdFormat: 'دقة 3 منازل عشرية للدينار الكويتي',
        bidiCheck: 'عزل الرموز اللاتينية في العربية (BiDi)',
        capiKey: 'مفتاح منع تكرار capi_dispatches',
        holdoutRow: 'مجموعة التحكم الحتمية (قياس الأثر)',
      },
      copyAuditBtn: 'نسخ JSON للتدقيق',
      copiedAuditBtn: 'تم النسخ ✓',
      markets: {
        EG: 'مصر (القاهرة)',
        KW: 'الكويت',
        SA: 'السعودية (الرياض)',
        AE: 'الإمارات (دبي)',
      },
      tradeoffHeading: '5. الموازنة الصادقة: الاستضافة الذاتية مقابل SaaS',
      tradeoffBody: 'الاستضافة الذاتية لـ Postiz وOpenPanel وuseSend وFormbricks توفّر اشتراكات المنصات (Klaviyo للبريد فقط $100/شهرياً عند 5,000 ملف و$150 عند 10,000) وتتفادى عمولة 18–20% على أسعار ميتا. لكن تكلفتها الحقيقية هي وقت الصيانة والتحديثات وسمعة البريد، ولذلك يبدأ المتجر بما يناسبه ويستضيف ذاتياً فقط ما يبرر صيانته.',
      tradeoffSource: 'المصادر: تسعير Klaviyo الرسمي وجدول أسعار Meta WhatsApp لأكتوبر 2026.',
      testsBadge: '64 اختباراً تلقائياً ناجحاً · بوابة الأمان PASSED',
      backToStory: '→ العودة لعرض القصة',
    },
    footerNote: 'بيانات تجريبية فقط · لا يوجد عملاء حقيقيون أو إرسال فعلي.',
    portfolioLink: 'ianasahmed.com',
  },
  sq: {
    brandName: 'Growth Engine',
    brandBy: 'nga Anas Ahmed',
    modeStory: 'Pamja e Historisë',
    modeEngineer: 'Laboratori Inxhinierik',
    switchLang: 'Shqip',
    openProviderDemo: 'Mjetet lokale',
    backToEngine: 'Kthehu te Growth Engine',
    story: {
      eyebrow: 'Anas Ahmed / Inxhinier MarTech',
      titleLine1: 'Çfarë i themi çdo klienti,',
      titleLine2: 'dhe kur, me lejen e tij.',
      lead: 'Zgjidhni një skenar real me pagesë në dorëzim (COD) më poshtë — ose prekni brenda WhatsApp Flow — për të parë si Growth Engine ul kostot e mesazheve, pret dorëzimin real nga korrieri dhe mbron sinjalin e reklamave në Meta.',
      scenariosLabel: 'Provoni një skenar real COD',
      scenarios: {
        confirmed: {
          title: 'Porosi COD e konfirmuar',
          subtitle: 'Rrugëtimi i plotë nga postimi social te vlerësimi 5/5 + CAPI',
        },
        silent: {
          title: 'Klient pa përgjigje',
          subtitle: '1 rikujtesë e sjellshme, pastaj kalon në listën e thirrjeve Savo',
        },
        blocked_shopify: {
          title: 'Bllokuar para dorëzimit',
          subtitle: 'Shopify shënon “fulfilled”, por korrieri s’e ka dorëzuar ende',
        },
        refused_rto: {
          title: 'Refuzuar te dera (RTO)',
          subtitle: 'Bosta exceptionCode 4 → emaili & Meta CAPI ndalohen',
        },
        damaged: {
          title: 'Pako e dëmtuar',
          subtitle: 'Ankesa e lidhur krijon 1 detyrë suporti, kurrë dublikatë',
        },
      },
      timelineHeading: 'Rrugëtimi 6-hapësh i klientit',
      previewHeading: 'Çfarë shohin klienti dhe ekipi',
      waHeader: 'WhatsApp i Dyqanit · Flow me 1 Ekran (Simulim)',
      waSubheader: 'Porosia #ORD-DEMO-2001 · 15.750 KWD · Nadia Al-Mansoor',
      waBody: 'Përshëndetje Nadia, faleminderit për porosinë tuaj COD Weekend Roast (15.750 KWD). Konfirmoni, rregulloni adresën ose ricaktoni datën me një prekje:',
      waUpdatedAddress: 'Adresa e re e dorëzimit u ruajt: Hawalli Street 12, Kuwait.',
      waHint: 'Prekni një përgjigje të klientit ose hapni Flow-n me 1 ekran më poshtë:',
      waButtons: {
        confirm: 'Konfirmo porosinë',
        change_address: 'Ndrysho adresën',
        cancel: 'Anulo porosinë',
        silent: 'Pa përgjigje (heshtje)',
      },
      waCustomerReplyLabel: 'Klienti zgjodhi:',
      waReminderBubble: 'Rikujtesë e sjellshme (1 nga 1): Përshëndetje Nadia, po ndjekim porosinë #ORD-DEMO-2001. Përgjigjuni për ta konfirmuar ose anuluar në çdo kohë.',
      flowToggleLabel: 'Hap Flow-n me 1 ekran (Adresa e Shkurtër / Data)',
      flowTitle: 'WhatsApp Flow pa server · COD_CONFIRM_SCREEN',
      flowShortAddrLabel: 'Adresa e Shkurtër Saudite (p.sh. RRRD2929)',
      flowDateLabel: 'Ose ricaktoni datën e dorëzimit',
      flowSubmitBtn: 'Dërgo nfm_reply hyrëse falas',
      flowSavedPrefix: 'Përgjigjja e Flow u verifikua përmes flow_token:',
      costStripTitle: 'Tarifimi Meta (1 Tetor 2026) — Flow me 1 hap vs Bot me 4 mesazhe',
      costFlowLabel: 'Flow me 1 hap',
      costBotLabel: 'Bot me 4 hapa',
      costSavedLabel: 'Kursyer / porosi',
      emailCardTitle: 'Email ndjekës pas dorëzimit',
      emailSentBadge: 'Dërguar në inbox-in e testimit',
      emailHeldBadge: 'Ndaluar në mënyrë të sigurt',
      emailSubject: 'Subjekti: Si ju duket Weekend Roast, Nadia?',
      emailBody: 'Korrieri konfirmoi dorëzimin sot. Na shkruani nëse diçka mbërriti e dëmtuar ose lini një vlerësim prej 10 sekondash.',
      emailFooter: 'Pëlqimi i regjistruar · Lidhja Unsubscribe / STOP e përfshirë · Vetëm inbox testimi',
      emailHeldReasons: {
        cancelled: 'Ndaluar: klienti e anuloi porosinë në WhatsApp — asnjë email ndjekës apo kërkesë vlerësimi nuk do të dërgohet.',
        shopify: 'Ndaluar: Shopify e shënoi porosinë “fulfilled”, por korrieri nuk ka konfirmuar ende dorëzimin. Mesazhet presin korrierin.',
        pending: 'Ndaluar: klienti nuk ka konfirmuar ende dhe dorëzimi është në pritje.',
        refused_rto: 'Ndaluar: korrieri raportoi refuzim te dera (Bosta exceptionCode 4 / RTO). Emaili pas dorëzimit dhe vlerësimi janë ndaluar.',
      },
      capiTitle: 'Sinjali Meta CAPI vetëm për COD të dorëzuara',
      capiSentBadge: 'Dërguar · business_messaging',
      capiWithheldBadge: 'Mbajtur pezull · Mbron buxhetin',
      capiSentBody: 'Korrieri konfirmoi dorëzimin COD brenda kufirit 7-ditor → Purchase (15.750 KWD) u dërgua një herë me ctwa_clid dhe mbrojtje lokale kundër dublikimit.',
      capiWithheldBody: 'Porosia nuk është dorëzuar nga korrieri. Sinjali Meta CAPI Purchase mbahet pezull që algoritmi i reklamave të mos optimizojë mbi porosi të refuzuara.',
      savoTitle: 'Kaluar në listën e thirrjeve Savo',
      savoBadge: 'Pa spam · Maksimumi 1 rikujtesë',
      savoBody: 'Nadia nuk u përgjigj pas 1 rikujtese. Në vend që të dërgojë mesazhe të tjera WhatsApp me pagesë, sistemi e vendosi ORD-DEMO-2001 në listën e thirrjeve Savo.',
      supportTitle: 'U krijua detyra e suportit',
      supportBadge: '1 detyrë · E lidhur me porosinë',
      supportBody: 'Nadia raportoi: “Pakoja mbërriti e dëmtuar.” Verifikuar me porosinë #ORD-DEMO-2001 dhe dorëzimin DEL-DEMO-2001 → u krijua 1 detyrë suporti (SUPPORT/FB-COMP-2001).',
      steps: {
        social: { title: 'Postimi social sjell vizitën', tool: 'Postiz' },
        visit: { title: 'Vizita atribuohet me UTM', tool: 'OpenPanel' },
        whatsapp: { title: 'Konfirmimi COD në WhatsApp', tool: 'WhatsApp Flow' },
        delivery: { title: 'Korrieri shënon “dorëzuar”', tool: 'Porta Bosta / OTO' },
        email: { title: 'Emaili ndjekës + sinjali CAPI', tool: 'useSend · CAPI' },
        feedback: { title: 'Vlerësimi dhe detyra e suportit', tool: 'Formbricks' },
      },
      stepStatus: {
        done: 'Kryer',
        held: 'Ndaluar',
        waiting: 'Në pritje',
        cancelled: 'Ndërprerë',
        off: 'Mjeti fikur',
      },
      ctaTitle: 'Doni të testoni inxhinierinë V2 në prapaskenë?',
      ctaBody: 'Çaktivizoni çdo adaptor, provoni gabimet Meta 131049 / 131063, riekzekutoni webhook-et nga DLQ dhe inspektoni regjistrin 3-vjeçar të pëlqimit PDPL.',
      ctaButton: 'Hap Laboratorin Inxhinierik →',
    },
    engineer: {
      eyebrow: 'Laboratori Inxhinierik / Arkitektura & Mbrojtjet V2',
      titleLine1: 'Adaptorë të këmbyeshëm.',
      titleLine2: 'Mbrojtje të testuara për tregun MENA.',
      lead: 'Çdo mjet tregtie, korrieri apo mesazhesh punon pas një kontrate të tipizuar, e mbuluar nga 64 teste të automatizuara. Ekzekutoni modulet reale, simuloni dështime dhe inspektoni regjistrin më poshtë.',
      adaptersHeading: '1. Adaptorë të këmbyeshëm (shkëput çdo mjet)',
      adaptersLead: 'Fikni çdo adaptor — ose zëvendësoni useSend me Klaviyo — pa thyer rrugëtimin apo rregullat.',
      adapters: {
        social: 'Postiz (Social)',
        visits: 'OpenPanel (Vizitat)',
        whatsapp: 'WhatsApp Flow',
        email: 'useSend (Email)',
        feedback: 'Formbricks (Opsional)',
      },
      swapKlaviyo: 'Ndërro useSend → Klaviyo',
      journeyStatusLabel: 'Statusi i rrugëtimit:',
      journeyIntact: 'Përfundoi pastër me 0 gabime',
      activeProviderLabel: 'Ofruesi aktiv i emailit:',
      safeguardsHeading: '2. Testoni 7 mbrojtjet bazë',
      safeguardsLead: 'Çdo kartë ekzekuton modulin real TypeScript nga src/engine/.',
      tests: {
        state: {
          title: '1. Gjendje porosie vetëm përpara',
          desc: 'Një webhook i vonuar “delivered” pas një kthimi nuk duhet të nisë kurrë mesazh ndjekës.',
          button: 'Dërgo “delivered” pas kthimit',
          idle: 'Klikoni për të testuar mbrojtjen e gjendjes përfundimtare.',
          result: 'Refuzuar (terminal_state_returned) · allowsFollowUp = false',
        },
        dedupe: {
          title: '2. Mbrojtje dy-shtresore nga dublikimi',
          desc: 'Zbaton ID unike të webhook-ut + (orderId, step) unik në mënyrë atomike (SQLite PRIMARY KEY në Node).',
          button: 'Riedito të njëjtin webhook 3× njëherësh',
          idle: 'Klikoni për të nisur 3 thirrje paralele Promise.all.',
          resultPrefix: '3 thirrje paralele →',
        },
        quiet: {
          title: '3. Orët e qeta sipas zonës reale IANA',
          desc: 'Trajton orën verore të Kajros, Kuvajtin, Arabinë Saudite (22:00–09:00; 01:00–12:00 në Ramazan) dhe EBA (21:00–07:00).',
          ramadan: 'Orari i Ramazanit (KSA)',
          confirmNote: 'Konfirmimet e porosive janë gjithmonë të përjashtuara.',
        },
        consent: {
          title: '4. Regjistri i pëlqimit & ndalimi STOP',
          desc: 'Kërkon tekstin e ruajtur të pëlqimit + opsionin opt-out në mesazhet e marketingut. Një STOP ndalon gjithçka.',
          optInBtn: 'Regjistro pëlqimin',
          stopBtn: 'Klienti dërgon STOP',
          active: 'Lejuar · Teksti i ruajtur: “I agree to receive updates on WhatsApp.”',
          blocked: 'Bllokuar (opted_out) · Të gjitha dërgimet u ndaluan menjëherë.',
        },
        template: {
          title: '5. Mbrojtja e shabllonit Meta & tarifat Tetor 2026',
          desc: 'Meta riklasifikon si Marketing çdo konfirmim me zbritje. Kuvajti u rrit në $0.0440 utility më 1 Tetor 2026.',
          toggle: 'Shto “10% off” brenda konfirmimit',
          valid: 'Shabllon i vlefshëm Utility për konfirmim',
          rejected: 'Refuzuar — Meta e riklasifikon si Marketing',
          rateNote: 'Tarifat Meta USD — 1 Tetor 2026 (Utility / Marketing).',
        },
        priority: {
          title: '6. Korsi me prioritet',
          desc: 'Konfirmimet e porosive kalojnë gjithmonë përpara fushatave të marketingut në radhë.',
          button: 'Shto 2 marketing + 2 konfirmime',
          idle: 'Klikoni për të zbrazur radhën me dy korsi.',
        },
        dlq: {
          title: '7. Riprovat me vonesë & lista Dead-Letter',
          desc: 'Dështimet e përkohshme riprovohen me vonesë eksponenciale para se të kalojnë në listën DLQ.',
          button: 'Simulo 3× timeout të ofruesit',
          idle: 'Klikoni për të ekzekutuar DeliveryTracker.sendWithRetry().',
          result: '3 tentativa (vonesë 500ms, 1000ms) → 1 element në listën dead-letter',
        },
      },
      chaosHeading: '3. Simuluesi V2 i Kaosit & Ripërsëritjes',
      chaosLead: 'Injektoni skenarë realë dështimi të webhook-eve MENA dhe Meta API 2026 me një klikim.',
      chaos: {
        otoBtn: 'Injekto webhook OTO jashtë radhe',
        otoIdle: 'Teston CourierStatusGuard që refuzon outForDelivery të vonuar pas dorëzimit.',
        capBtn: 'Injekto kufirin Meta 131049',
        capIdle: 'Teston pauzën 24h për marketing (pa riprovë të verbër) ndërsa Utility mbetet i lejuar.',
        rerouteBtn: 'Injekto ridrejtimin 131063 Cloud→MM',
        rerouteIdle: 'Teston ridrejtimin automatik idempotent nga /messages te /marketing_messages.',
        replayBtn: 'Webhook i dëmtuar → DLQ → Ripërsërit 2×',
        replayIdle: 'Teston InMemoryLedger DLQ duke regjistruar një herë dhe bllokuar dublikatën.',
      },
      inspectorHeading: '4. Inspektori i Regjistrit, BiDi & CAPI',
      inspectorLead: 'Rezultate reale nga InMemoryLedger, formatMinorUnits, lintWhatsAppTemplate dhe SettledCodCapiDispatcher.',
      inspectorLabels: {
        eventRow: 'Rreshti i pandryshueshëm i ngjarjes',
        consentRow: 'Ruajtja 3-vjeçare e pëlqimit PDPL',
        kwdFormat: 'Saktësia me 3 shifra pas presjes (KWD)',
        bidiCheck: 'Izolimi Unicode BiDi për tekstin arab',
        capiKey: 'Çelësi lokal capi_dispatches',
        holdoutRow: 'Grupi deterministik i kontrollit (Holdout)',
      },
      copyAuditBtn: 'Kopjo JSON e auditimit',
      copiedAuditBtn: 'JSON u kopjua ✓',
      markets: {
        EG: 'Egjipt (Kajro)',
        KW: 'Kuvajt',
        SA: 'Arabia Saudite (Riad)',
        AE: 'EBA (Dubai)',
      },
      tradeoffHeading: '5. Bilanci i sinqertë: Self-host vs SaaS',
      tradeoffBody: 'Vetë-hostimi i Postiz, OpenPanel, useSend dhe Formbricks shmang planet SaaS sipas numrit të profileve (p.sh. Klaviyo vetëm email kushton $100/muaj për 5,000 profile aktive dhe $150/muaj për 10,000) dhe marzhet ~18–20% mbi Meta. Kostoja reale është mirëmbajtja inxhinierike: përditësimet, rezervat dhe reputacioni i emailit. Falë adaptorëve, një dyqan nis me SaaS të menaxhuar dhe vetë-hoston vetëm pjesët që ia vlejnë.',
      tradeoffSource: 'Burimet: Çmimorja zyrtare e Klaviyo & tarifat Meta WhatsApp USD (Tetor 2026).',
      testsBadge: '64 teste të automatizuara të kaluara · Porta e sigurisë PASSED',
      backToStory: '← Kthehu te Pamja e Historisë',
    },
    footerNote: 'Vetëm të dhëna demonstruese · Asnjë klient real apo mesazh live nuk dërgohet.',
    portfolioLink: 'ianasahmed.com',
  },
};
