import type { AdapterName } from './engine/adapters';
import type { MarketCode } from './engine/quietHours';
import type { CustomerReply } from './engine/journeyEngine';

export type Lang = 'en' | 'ar';

export type DeliveryPreset = 'courier_delivered' | 'shopify_fulfilled' | 'pending' | 'late_after_return';
export type FeedbackPreset = 'routine' | 'linked_complaint' | 'unlinked_complaint';
export type TimePreset = 'daytime' | 'quiet_night' | 'cairo_dst';

export type Copy = {
  brandTag: string;
  switchLang: string;
  openProviderDemo: string;
  openSimulation: string;
  eyebrow: string;
  heroLine1: string;
  heroLine2: string;
  heroLead: string;
  controlsTitle: string;
  marketLegend: string;
  timeLegend: string;
  ramadanToggle: string;
  replyLegend: string;
  deliveryLegend: string;
  feedbackLegend: string;
  safeguardsLegend: string;
  adaptersLegend: string;
  optInWhatsapp: string;
  optInEmail: string;
  customerOptedOut: string;
  addDiscountPromo: string;
  runJourney: string;
  replayDuplicate: string;
  simulateDeadLetter: string;
  resetNote: string;
  markets: Record<MarketCode, string>;
  times: Record<TimePreset, string>;
  replies: Record<CustomerReply, string>;
  deliveries: Record<DeliveryPreset, string>;
  feedbacks: Record<FeedbackPreset, string>;
  adapters: Record<AdapterName, string>;
  cards: {
    step1: string;
    step2: string;
    step3: string;
    step4: string;
    step5: string;
    step6: string;
  };
  labels: {
    post: string;
    visit: string;
    utm: string;
    confirmation: string;
    reminder: string;
    savoHandoff: string;
    orderState: string;
    address: string;
    deliveryGate: string;
    forwardRule: string;
    emailStatus: string;
    consentCheck: string;
    quietHours: string;
    feedbackReq: string;
    feedbackRes: string;
    supportTask: string;
    dedupe: string;
    priorityLane: string;
    templateCheck: string;
    messageCost: string;
    deadLetter: string;
  };
  statusText: {
    ok: string;
    disabled: string;
    skipped: string;
    error: string;
    allowed: string;
    blocked: string;
    exempt: string;
    none: string;
    queuedSavo: string;
    oneSupportTask: string;
    zeroTasks: string;
    templateValid: string;
    templateRejected: string;
    dedupeFirst: string;
    dedupeBlocked: string;
    deadLetterNone: string;
    deadLetterRecorded: string;
  };
  footerNote: string;
};

export const COPY: Record<Lang, Copy> = {
  en: {
    brandTag: 'Growth Engine demo',
    switchLang: 'عربي',
    openProviderDemo: 'Open provider demo',
    openSimulation: 'Open Growth Engine',
    eyebrow: 'Growth Engine',
    heroLine1: 'What we say to each customer,',
    heroLine2: 'and when, with their permission.',
    heroLead:
      'Test the full 6-step journey in your browser: social post, UTM visit, WhatsApp COD confirmation, courier delivery gate, follow-up email, and feedback. Switch any adapter off and watch the journey keep running. No real messages are sent.',
    controlsTitle: 'Journey controls',
    marketLegend: 'Market & time zone',
    timeLegend: 'Send time',
    ramadanToggle: 'Ramadan hours (KSA 01:00–12:00)',
    replyLegend: 'Customer WhatsApp reply',
    deliveryLegend: 'Delivery event',
    feedbackLegend: 'Post-delivery feedback',
    safeguardsLegend: 'Consent & template rules',
    adaptersLegend: 'Swappable adapters (toggle off to test resilience)',
    optInWhatsapp: 'WhatsApp opt-in',
    optInEmail: 'Email opt-in',
    customerOptedOut: 'Customer opted out',
    addDiscountPromo: 'Add 10% off to confirmation',
    runJourney: 'Run journey',
    replayDuplicate: 'Replay duplicate event',
    simulateDeadLetter: 'Simulate retry → dead-letter',
    resetNote: 'All sends go to a simulated outbox and test inbox only.',
    markets: {
      EG: 'Egypt (Cairo)',
      KW: 'Kuwait',
      SA: 'Saudi Arabia (Riyadh)',
      AE: 'UAE (Dubai)',
    },
    times: {
      daytime: 'Daytime (14:00 local)',
      quiet_night: 'Late night (22:30 local)',
      cairo_dst: '19:30 UTC (Cairo summer DST = 22:30)',
    },
    replies: {
      confirm: 'Confirm',
      change_address: 'Change address',
      cancel: 'Cancel',
      silent: 'Silent (reminder → Savo call list)',
    },
    deliveries: {
      courier_delivered: 'Courier delivered',
      shopify_fulfilled: 'Shopify fulfilled (blocked)',
      pending: 'Delivery pending (blocked)',
      late_after_return: 'Late delivered after return (blocked)',
    },
    feedbacks: {
      routine: 'Routine 5/5',
      linked_complaint: 'Linked complaint (1 task)',
      unlinked_complaint: 'Unlinked complaint (0 tasks)',
    },
    adapters: {
      social: 'Postiz (Social)',
      visits: 'OpenPanel (Visits)',
      whatsapp: 'WhatsApp outbox',
      email: 'useSend (Email)',
      feedback: 'Formbricks (Feedback)',
    },
    cards: {
      step1: '1. Social post & UTM visit',
      step2: '2. WhatsApp confirmation & reminder',
      step3: '3. Order state & courier gate',
      step4: '4. Follow-up email & quiet hours',
      step5: '5. Feedback & support task',
      step6: '6. Safeguards, cost & dead-letter',
    },
    labels: {
      post: 'Social post',
      visit: 'Attributed visit',
      utm: 'UTM source / campaign',
      confirmation: 'Confirmation',
      reminder: 'Reminder (max 1)',
      savoHandoff: 'Savo call list',
      orderState: 'Order state',
      address: 'Shipping address',
      deliveryGate: 'Courier delivery gate',
      forwardRule: 'Forward-only check',
      emailStatus: 'Follow-up email',
      consentCheck: 'Consent record',
      quietHours: 'Quiet hours',
      feedbackReq: 'Feedback request',
      feedbackRes: 'Shopper response',
      supportTask: 'Support task',
      dedupe: 'Two-layer dedupe',
      priorityLane: 'Priority lane order',
      templateCheck: 'Template check',
      messageCost: 'Meta USD rate',
      deadLetter: 'Retries & dead-letter',
    },
    statusText: {
      ok: 'Sent / recorded',
      disabled: 'Adapter off (journey safe)',
      skipped: 'Skipped',
      error: 'Blocked / error',
      allowed: 'Allowed',
      blocked: 'Blocked',
      exempt: 'Order confirmation exempt',
      none: 'None',
      queuedSavo: 'Queued for Savo call list',
      oneSupportTask: '1 task created',
      zeroTasks: '0 tasks',
      templateValid: 'Valid Utility confirmation',
      templateRejected: 'Rejected — Meta reclassifies as Marketing',
      dedupeFirst: '1 send allowed (event + order/step recorded)',
      dedupeBlocked: 'Duplicate blocked — still 1 send total',
      deadLetterNone: 'No failed sends yet',
      deadLetterRecorded: '3 attempts (500ms, 1000ms backoff) → dead-letter list',
    },
    footerNote: 'Growth Engine · Demo data only. No real customers or live messages.',
  },
  ar: {
    brandTag: 'عرض محرك النمو',
    switchLang: 'English',
    openProviderDemo: 'عرض الأدوات الحقيقية',
    openSimulation: 'عرض محرك النمو',
    eyebrow: 'محرك النمو',
    heroLine1: 'ماذا نقول لكل عميل،',
    heroLine2: 'ومتى، وبإذنه.',
    heroLead:
      'جرّب رحلة العميل الكاملة من 6 خطوات داخل المتصفح: منشور اجتماعي، زيارة بوسوم UTM، تأكيد واتساب للدفع عند الاستلام، بوابة التوصيل من شركة الشحن، بريد المتابعة، والتقييم. أوقف أي أداة وستستمر الرحلة دون توقف. لا تُرسل أي رسائل حقيقية.',
    controlsTitle: 'إعدادات الرحلة',
    marketLegend: 'السوق والمنطقة الزمنية',
    timeLegend: 'وقت الإرسال',
    ramadanToggle: 'ساعات رمضان (السعودية 01:00–12:00)',
    replyLegend: 'رد العميل على واتساب',
    deliveryLegend: 'حالة التوصيل',
    feedbackLegend: 'تقييم ما بعد التوصيل',
    safeguardsLegend: 'الموافقة وقواعد القوالب',
    adaptersLegend: 'الأدوات القابلة للتبديل (أوقف أي أداة للتجربة)',
    optInWhatsapp: 'موافقة واتساب',
    optInEmail: 'موافقة البريد',
    customerOptedOut: 'العميل ألغى الاشتراك',
    addDiscountPromo: 'إضافة خصم 10% داخل رسالة التأكيد',
    runJourney: 'تشغيل الرحلة',
    replayDuplicate: 'إعادة إرسال نفس الحدث (اختبار التكرار)',
    simulateDeadLetter: 'محاكاة إعادة المحاولة ← قائمة الفشل',
    resetNote: 'جميع الرسائل تذهب لصندوق محاكاة وبريد اختبار فقط.',
    markets: {
      EG: 'مصر (القاهرة)',
      KW: 'الكويت',
      SA: 'السعودية (الرياض)',
      AE: 'الإمارات (دبي)',
    },
    times: {
      daytime: 'نهاراً (14:00 محلي)',
      quiet_night: 'ليلاً (22:30 محلي)',
      cairo_dst: '19:30 UTC (توقيت القاهرة الصيفي = 22:30)',
    },
    replies: {
      confirm: 'تأكيد الطلب',
      change_address: 'تغيير العنوان',
      cancel: 'إلغاء الطلب',
      silent: 'صامت (تذكير ← قائمة اتصال Savo)',
    },
    deliveries: {
      courier_delivered: 'تم التوصيل عبر شركة الشحن',
      shopify_fulfilled: 'مكتمل في Shopify فقط (محجوب)',
      pending: 'التوصيل قيد الانتظار (محجوب)',
      late_after_return: 'توصيل متأخر بعد مرتجع (محجوب)',
    },
    feedbacks: {
      routine: 'تقييم عادي 5/5',
      linked_complaint: 'شكوى مرتبطة بالطلب (مهمة واحدة)',
      unlinked_complaint: 'شكوى غير مرتبطة (0 مهام)',
    },
    adapters: {
      social: 'Postiz (المنشورات)',
      visits: 'OpenPanel (الزيارات)',
      whatsapp: 'صندوق واتساب المحاكى',
      email: 'useSend (البريد)',
      feedback: 'Formbricks (التقييم)',
    },
    cards: {
      step1: '1. المنشور الاجتماعي وزيارة UTM',
      step2: '2. تأكيد واتساب والتذكير',
      step3: '3. حالة الطلب وبوابة شركة الشحن',
      step4: '4. بريد المتابعة وساعات الهدوء',
      step5: '5. التقييم ومهمة الدعم',
      step6: '6. الضمانات والتكلفة وقائمة الفشل',
    },
    labels: {
      post: 'المنشور',
      visit: 'الزيارة المنسوبة',
      utm: 'المصدر / الحملة',
      confirmation: 'رسالة التأكيد',
      reminder: 'التذكير (بحد أقصى 1)',
      savoHandoff: 'قائمة اتصال Savo',
      orderState: 'حالة الطلب',
      address: 'عنوان الشحن',
      deliveryGate: 'بوابة شركة الشحن',
      forwardRule: 'قاعدة الاتجاه للأمام فقط',
      emailStatus: 'بريد المتابعة',
      consentCheck: 'سجل الموافقة',
      quietHours: 'ساعات الهدوء',
      feedbackReq: 'طلب التقييم',
      feedbackRes: 'رد العميل',
      supportTask: 'مهمة الدعم',
      dedupe: 'حماية التكرار (طبقتان)',
      priorityLane: 'أولوية المسارات',
      templateCheck: 'فحص القالب',
      messageCost: 'تكلفة ميتا (دولار)',
      deadLetter: 'إعادة المحاولة وقائمة الفشل',
    },
    statusText: {
      ok: 'تم الإرسال / التسجيل',
      disabled: 'الأداة متوقفة (الرحلة مستمرة)',
      skipped: 'تم التخطي',
      error: 'محجوب / خطأ',
      allowed: 'مسموح',
      blocked: 'محجوب',
      exempt: 'تأكيد الطلب معفى من ساعات الهدوء',
      none: 'لا يوجد',
      queuedSavo: 'مضاف لقائمة اتصال Savo',
      oneSupportTask: 'تم إنشاء مهمة دعم واحدة',
      zeroTasks: '0 مهام',
      templateValid: 'قالب خدمي (Utility) صالح',
      templateRejected: 'مرفوض — ميتا تصنّفه كرسالة تسويقية',
      dedupeFirst: 'إرسال واحد مسموح (تم تسجيل الحدث والخطوة)',
      dedupeBlocked: 'تم حجب التكرار — إرسال واحد فقط',
      deadLetterNone: 'لا توجد رسائل فاشلة بعد',
      deadLetterRecorded: '3 محاولات (تأخير 500ms ثم 1000ms) ← قائمة الفشل',
    },
    footerNote: 'محرك النمو · بيانات تجريبية فقط. لا يوجد عملاء حقيقيون أو إرسال فعلي.',
  },
};
