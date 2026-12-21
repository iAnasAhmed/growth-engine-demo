import type { AdapterName } from './engine/adapters';
import type { MarketCode } from './engine/quietHours';

export type Lang = 'en' | 'ar';
export type ViewMode = 'story' | 'engineer';
export type StoryScenarioId = 'confirmed' | 'silent' | 'blocked_shopify' | 'damaged';

export type Copy = {
  brandName: string;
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
    };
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
    modeStory: 'Story View',
    modeEngineer: 'Engineer Lab',
    switchLang: 'عربي',
    openProviderDemo: 'Local tools',
    backToEngine: 'Back to Growth Engine',
    story: {
      eyebrow: 'Anas Ahmed / MarTech Engineer',
      titleLine1: 'What we say to each customer,',
      titleLine2: 'and when, with their permission.',
      lead: 'Pick a real cash-on-delivery scenario below — or click a button inside the WhatsApp message — to see how the engine protects your brand, respects consent, and never spams customers.',
      scenariosLabel: 'Try a real COD scenario',
      scenarios: {
        confirmed: {
          title: 'Confirmed COD order',
          subtitle: 'Happy path from social post to 5/5 review',
        },
        silent: {
          title: 'Silent customer',
          subtitle: '1 polite reminder, then handed to Savo’s call list',
        },
        blocked_shopify: {
          title: 'Blocked before delivery',
          subtitle: 'Shopify says “fulfilled”, courier hasn’t delivered yet',
        },
        damaged: {
          title: 'Damaged parcel',
          subtitle: 'Linked complaint creates 1 support task, never duplicates',
        },
      },
      timelineHeading: '6-step customer journey',
      previewHeading: 'What the customer & team see',
      waHeader: 'Store WhatsApp · Simulated Outbox',
      waSubheader: 'Order #ORD-DEMO-2001 · Nadia Al-Mansoor · Kuwait',
      waBody: 'Hi Nadia, thanks for your order of Weekend Roast (Cash on Delivery). Please confirm so we can ship it today:',
      waUpdatedAddress: 'Updated delivery address saved: Hawalli Street 12, Kuwait.',
      waHint: 'Click any customer reply below to see the journey react:',
      waButtons: {
        confirm: 'Confirm order',
        change_address: 'Change address',
        cancel: 'Cancel order',
        silent: 'No reply (stay silent)',
      },
      waCustomerReplyLabel: 'Customer tapped:',
      waReminderBubble: 'Polite reminder (1 of 1): Hi Nadia, just checking in on order #ORD-DEMO-2001. Reply to confirm or cancel anytime.',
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
      },
      savoTitle: 'Handed to Savo’s call list',
      savoBadge: 'No spam · 1 reminder max',
      savoBody: 'Nadia stayed silent after 1 reminder. Instead of sending more WhatsApp messages, the engine queued ORD-DEMO-2001 for a quick human confirmation call in Savo.',
      supportTitle: 'Support task created',
      supportBadge: '1 task · Linked to order',
      supportBody: 'Nadia reported: “The parcel arrived damaged.” Verified against order #ORD-DEMO-2001 and courier delivery ID DEL-DEMO-2001 → 1 support task (SUPPORT/FB-COMP-2001) created.',
      steps: {
        social: { title: 'Social post starts the visit', tool: 'Postiz' },
        visit: { title: 'Visit attributed with UTMs', tool: 'OpenPanel' },
        whatsapp: { title: 'WhatsApp COD confirmation', tool: 'WhatsApp outbox' },
        delivery: { title: 'Courier marks “delivered”', tool: 'Courier gate' },
        email: { title: 'Follow-up email sent', tool: 'useSend' },
        feedback: { title: 'Feedback & support task', tool: 'Formbricks' },
      },
      stepStatus: {
        done: 'Done',
        held: 'Held',
        waiting: 'Waiting',
        cancelled: 'Stopped',
        off: 'Tool off',
      },
      ctaTitle: 'Want to inspect the engineering underneath?',
      ctaBody: 'Test swappable adapters (including swapping useSend for Klaviyo) and stress-test all 7 production safeguards with one click each.',
      ctaButton: 'Open Engineer Lab →',
    },
    engineer: {
      eyebrow: 'Engineer Lab / Architecture & Safeguards',
      titleLine1: 'Swappable adapters.',
      titleLine2: '7 tested production guardrails.',
      lead: 'Every external tool sits behind a typed adapter contract, and every messaging rule is enforced in code and covered by 47 automated tests. Click any test below to run the real engine module in your browser.',
      adaptersHeading: '1. Swappable adapters (unplug any tool)',
      adaptersLead: 'Turn any adapter off — or swap useSend for a client’s Klaviyo adapter — without breaking the journey or changing a single rule.',
      adapters: {
        social: 'Postiz (Social)',
        visits: 'OpenPanel (Visits)',
        whatsapp: 'WhatsApp outbox',
        email: 'useSend (Email)',
        feedback: 'Formbricks (Optional)',
      },
      swapKlaviyo: 'Swap useSend → Klaviyo',
      journeyStatusLabel: 'Journey status:',
      journeyIntact: 'Completed cleanly with 0 crashes',
      activeProviderLabel: 'Active email provider:',
      safeguardsHeading: '2. Stress-test all 7 safeguards',
      safeguardsLead: 'Each card runs the real TypeScript module from src/engine/ — no mocked UI strings.',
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
          desc: 'Enforces unique webhook event ID + unique (orderId, step) atomically (with SQLite PRIMARY KEY constraints on Node).',
          button: 'Replay same webhook 3× at once',
          idle: 'Click to fire 3 concurrent Promise.all replays.',
          resultPrefix: '3 concurrent replays →',
        },
        quiet: {
          title: '3. Quiet hours by real IANA time zone',
          desc: 'Handles Cairo daylight saving, Kuwait, KSA (22:00–09:00; 01:00–12:00 in Ramadan), and UAE (21:00–07:00).',
          ramadan: 'Ramadan hours (KSA)',
          confirmNote: 'Order confirmations are always exempt.',
        },
        consent: {
          title: '4. Consent record & STOP opt-out',
          desc: 'Requires stored opt-in wording + an opt-out notice on marketing sends. One opt-out stops everything.',
          optInBtn: 'Record opt-in',
          stopBtn: 'Customer sends STOP',
          active: 'Allowed · Stored wording: “I agree to receive updates on WhatsApp.”',
          blocked: 'Blocked (opted_out) · All further sends stopped immediately.',
        },
        template: {
          title: '5. Meta template guard & USD cost',
          desc: 'Meta reclassifies any confirmation containing a discount as Marketing (up to 18× more expensive in Egypt).',
          toggle: 'Add “10% off” inside confirmation',
          valid: 'Valid Utility confirmation template',
          rejected: 'Rejected — Meta reclassifies as Marketing',
          rateNote: 'Source: Meta WhatsApp Business Platform USD rate card (checked Dec 2026).',
        },
        priority: {
          title: '6. Priority lanes',
          desc: 'Order confirmations always jump ahead of queued marketing broadcasts.',
          button: 'Queue 2 marketing + 2 confirmations',
          idle: 'Click to drain the two-lane priority queue.',
        },
        dlq: {
          title: '7. Retries with backoff & dead-letter list',
          desc: 'Transient provider failures retry with exponential backoff before landing in the dead-letter queue.',
          button: 'Simulate 3× provider timeout',
          idle: 'Click to run DeliveryTracker.sendWithRetry().',
          result: '3 attempts (500ms, 1000ms backoff) → 1 item in dead-letter list',
        },
      },
      markets: {
        EG: 'Egypt (Cairo)',
        KW: 'Kuwait',
        SA: 'Saudi Arabia (Riyadh)',
        AE: 'UAE (Dubai)',
      },
      tradeoffHeading: '3. Honest trade-off: Self-host vs SaaS',
      tradeoffBody: 'Self-hosting Postiz, OpenPanel, useSend, and Formbricks avoids per-profile SaaS tiers (for reference, Klaviyo email-only is $100/mo at 5,000 active profiles and $150/mo at 10,000). The catch is engineering upkeep: updates, backups, uptime alerts, and email deliverability. Because every step sits behind an adapter, a store can start on managed SaaS and self-host only what pays for its upkeep.',
      tradeoffSource: 'Source: Klaviyo official pricing & Meta WhatsApp USD rate card (checked Dec 2026).',
      testsBadge: '47 automated tests passing · Security gate PASSED',
      backToStory: '← Back to Story View',
    },
    footerNote: 'Demo data only · No real customers or live messages sent.',
    portfolioLink: 'ianasahmed.com',
  },
  ar: {
    brandName: 'محرك النمو',
    modeStory: 'عرض القصة',
    modeEngineer: 'مختبر المهندس',
    switchLang: 'English',
    openProviderDemo: 'الأدوات المحلية',
    backToEngine: 'العودة لمحرك النمو',
    story: {
      eyebrow: 'أنس أحمد / مهندس تقنيات التسويق',
      titleLine1: 'ماذا نقول لكل عميل،',
      titleLine2: 'ومتى، وبإذنه.',
      lead: 'اختر سيناريو حقيقي لطلب دفع عند الاستلام — أو اضغط على أي زر داخل رسالة واتساب — لترى كيف يحمي النظام علامتك التجارية ويحترم موافقة العميل دون إزعاج.',
      scenariosLabel: 'جرّب سيناريو دفع عند الاستلام',
      scenarios: {
        confirmed: {
          title: 'طلب مؤكد بنجاح',
          subtitle: 'الرحلة الكاملة من المنشور الاجتماعي حتى تقييم 5/5',
        },
        silent: {
          title: 'عميل لم يرد',
          subtitle: 'تذكير واحد مهذب ثم تحويله لقائمة اتصال Savo',
        },
        blocked_shopify: {
          title: 'حجب قبل التوصيل',
          subtitle: 'Shopify سجّل «مكتمل» لكن شركة الشحن لم توصّل بعد',
        },
        damaged: {
          title: 'شحنة متضررة',
          subtitle: 'شكوى مرتبطة بالطلب تنشئ مهمة دعم واحدة دون تكرار',
        },
      },
      timelineHeading: 'رحلة العميل (6 خطوات)',
      previewHeading: 'ما يراه العميل وفريق المتجر',
      waHeader: 'واتساب المتجر · صندوق محاكاة',
      waSubheader: 'طلب #ORD-DEMO-2001 · نادية المنصور · الكويت',
      waBody: 'مرحباً نادية، شكراً لطلبك Weekend Roast (الدفع عند الاستلام). يرجى التأكيد لنشحن طلبك اليوم:',
      waUpdatedAddress: 'تم حفظ العنوان الجديد: حولي شارع 12، الكويت.',
      waHint: 'اضغط على أي رد للعميل لترى تفاعل الرحلة مباشرة:',
      waButtons: {
        confirm: 'تأكيد الطلب',
        change_address: 'تغيير العنوان',
        cancel: 'إلغاء الطلب',
        silent: 'بدون رد (صامت)',
      },
      waCustomerReplyLabel: 'اختار العميل:',
      waReminderBubble: 'تذكير مهذب (1 من 1): مرحباً نادية، نتابع معك بخصوص الطلب #ORD-DEMO-2001. يمكنك التأكيد أو الإلغاء في أي وقت.',
      emailCardTitle: 'بريد المتابعة بعد التوصيل',
      emailSentBadge: 'أُرسل لبريد الاختبار',
      emailHeldBadge: 'محجوب لحماية العميل',
      emailSubject: 'العنوان: كيف كانت تجربتك مع Weekend Roast يا نادية؟',
      emailBody: 'أكدت شركة الشحن تسليم طلبك اليوم. أخبرنا إذا وصل أي منتج متضرراً أو شاركنا تقييمك في 10 ثوانٍ.',
      emailFooter: 'تم تسجيل الموافقة · يحتوي رابط إلغاء الاشتراك · بريد اختبار فقط',
      emailHeldReasons: {
        cancelled: 'محجوب: ألغى العميل الطلب عبر واتساب — لن يُرسل أي بريد متابعة أو طلب تقييم.',
        shopify: 'محجوب: سجّل Shopify الطلب «مكتمل»، لكن شركة الشحن لم تؤكد التوصيل بعد. الرسائل تنتظر تأكيد شركة الشحن.',
        pending: 'محجوب: لم يؤكد العميل الطلب بعد وحالة التوصيل لا تزال قيد الانتظار.',
      },
      savoTitle: 'تم التحويل لقائمة اتصال Savo',
      savoBadge: 'بدون إزعاج · تذكير واحد كحد أقصى',
      savoBody: 'لم ترد نادية بعد تذكير واحد. بدلاً من إرسال رسائل واتساب متكررة، أضاف النظام الطلب ORD-DEMO-2001 لقائمة اتصال سريعة في Savo.',
      supportTitle: 'تم إنشاء مهمة دعم',
      supportBadge: 'مهمة واحدة · مرتبطة بالطلب',
      supportBody: 'أبلغت نادية: «وصلت الشحنة متضررة.» بعد التحقق من رقم الطلب ORD-DEMO-2001 ورقم التوصيل DEL-DEMO-2001 ← تم إنشاء مهمة دعم واحدة (SUPPORT/FB-COMP-2001).',
      steps: {
        social: { title: 'منشور اجتماعي يبدأ الزيارة', tool: 'Postiz' },
        visit: { title: 'نسبة الزيارة بوسوم UTM', tool: 'OpenPanel' },
        whatsapp: { title: 'تأكيد واتساب للدفع عند الاستلام', tool: 'صندوق واتساب' },
        delivery: { title: 'شركة الشحن تؤكد «تم التوصيل»', tool: 'بوابة الشحن' },
        email: { title: 'إرسال بريد المتابعة', tool: 'useSend' },
        feedback: { title: 'التقييم ومهمة الدعم', tool: 'Formbricks' },
      },
      stepStatus: {
        done: 'تم',
        held: 'محجوب',
        waiting: 'بانتظار الرد',
        cancelled: 'متوقف',
        off: 'الأداة متوقفة',
      },
      ctaTitle: 'تريد فحص الهندسة والقواعد خلف الواجهة؟',
      ctaBody: 'جرّب فصل أي أداة (أو استبدال useSend بـ Klaviyo) واختبر الضمانات السبع بضغطة زر واحدة لكل قاعدة.',
      ctaButton: 'افتح مختبر المهندس ←',
    },
    engineer: {
      eyebrow: 'مختبر المهندس / البنية والضمانات',
      titleLine1: 'محولات قابلة للتبديل.',
      titleLine2: '7 ضمانات إنتاجية مختبرة.',
      lead: 'كل أداة خارجية تعمل خلف واجهة قابلة للاستبدال، وكل قاعدة إرسال محمية بالكود ومغطاة بـ 47 اختباراً تلقائياً. اضغط أي اختبار بالأسفل لتشغيل الكود الحقيقي داخل المتصفح.',
      adaptersHeading: '1. محولات قابلة للتبديل (افصل أي أداة)',
      adaptersLead: 'أوقف أي أداة — أو بدّل useSend بمحول Klaviyo — دون أن تتعطل الرحلة أو يتغير أي شرط.',
      adapters: {
        social: 'Postiz (المنشورات)',
        visits: 'OpenPanel (الزيارات)',
        whatsapp: 'صندوق واتساب',
        email: 'useSend (البريد)',
        feedback: 'Formbricks (اختياري)',
      },
      swapKlaviyo: 'بدّل useSend ← Klaviyo',
      journeyStatusLabel: 'حالة الرحلة:',
      journeyIntact: 'اكتملت بنجاح دون أي خطأ',
      activeProviderLabel: 'مزوّد البريد النشط:',
      safeguardsHeading: '2. اختبر الضمانات السبع مباشرة',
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
          desc: 'تمنع تكرار معرف الحدث وتكرار (الطلب + الخطوة) معاً (وبقيود SQLite PRIMARY KEY على الخادم).',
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
          title: '5. فحص قوالب ميتا والتكلفة بالدولار',
          desc: 'تعيد ميتا تصنيف أي رسالة تأكيد تحتوي خصماً كرسالة تسويقية (أغلى حتى 18 ضعفاً في مصر).',
          toggle: 'أضف «خصم 10%» داخل رسالة التأكيد',
          valid: 'قالب تأكيد خدمي (Utility) صالح',
          rejected: 'مرفوض — ميتا تصنّفه كرسالة تسويقية',
          rateNote: 'المصدر: جدول أسعار Meta WhatsApp بالدولار (تم التحقق في ديسمبر 2026).',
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
      markets: {
        EG: 'مصر (القاهرة)',
        KW: 'الكويت',
        SA: 'السعودية (الرياض)',
        AE: 'الإمارات (دبي)',
      },
      tradeoffHeading: '3. الموازنة الصادقة: الاستضافة الذاتية مقابل SaaS',
      tradeoffBody: 'الاستضافة الذاتية لـ Postiz وOpenPanel وuseSend وFormbricks توفّر اشتراكات المنصات المرتبطة بعدد العملاء (مثلاً Klaviyo للبريد فقط $100/شهرياً عند 5,000 ملف نشط و$150/شهرياً عند 10,000). لكن تكلفتها الحقيقية هي وقت الصيانة والتحديثات وسمعة البريد. لأن كل خطوة خلف محول قابل للتبديل، يبدأ المتجر بأدوات SaaS المدارة ويستضيف ذاتياً فقط ما يبرر تكلفة صيانته.',
      tradeoffSource: 'المصدر: تسعير Klaviyo الرسمي وجدول أسعار Meta WhatsApp بالدولار (ديسمبر 2026).',
      testsBadge: '47 اختباراً تلقائياً ناجحاً · بوابة الأمان PASSED',
      backToStory: '→ العودة لعرض القصة',
    },
    footerNote: 'بيانات تجريبية فقط · لا يوجد عملاء حقيقيون أو إرسال فعلي.',
    portfolioLink: 'ianasahmed.com',
  },
};
