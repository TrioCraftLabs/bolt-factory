export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English' },
  { code: 'gu', label: 'ગુજરાતી' },
  { code: 'hi', label: 'हिन्दी' },
]);

export const I18N_DICTS = Object.freeze({
  en: {
    app_title: 'BOLT FACTORY',
    mode_standard: 'STANDARD',
    mode_blitz: 'BLITZ 90s',
    mode_expert: 'EXPERT',
    tokens: 'Tokens',
    best: 'Best',
    blitz_best: 'Blitz Best',
    play: 'Play',
    continue_order: 'Continue',
    new_order: 'New Order',
    levels: 'Levels',
    daily: 'Daily',
    weekly: 'Weekly',
    workshop: 'Workshop',
    showcase: 'Showcase',
    awards: 'Awards',
    finishes: 'Finishes',
    editor: 'Editor',
    settings: 'Settings',
    help: 'Guide',
    profile: 'Profile',
    language: 'Interface language',
    daily_shift_claim: 'Claim +{n} Tokens',
    daily_shift_2x: 'Ad 2x (+{n})',
    daily_shift_done: 'Shift bonus claimed · Streak {n}d',
    share_result: 'Share Order',
    share_copied: 'Order summary copied!',
    double_win_ad: 'Ad 2x Tokens (+{n})',
    salvage_tokens: 'Salvage Undo ({n} Tokens)',
    salvage_ad: 'Watch Ad · Salvage Undo',
    blitz_ctx: '90s Time Attack · {n} clears · Best {best}',
    expert_ctx: 'No tools · Certified Expert mastery',
    standard_ctx: 'Lv {lv}/100 · {parts} parts recovered',
    streak_label: 'STREAK x{n}',
    blitz_timeout_title: 'Shift timer expired',
    blitz_timeout_body: 'The 90-second Blitz clock reached zero before all plates shipped.',
  },
  gu: {
    app_title: 'બોલ્ટ ફેક્ટરી',
    mode_standard: 'સ્ટાન્ડર્ડ',
    mode_blitz: 'બ્લિટ્ઝ 90s',
    mode_expert: 'એક્સપર્ટ',
    tokens: 'ટોકન્સ',
    best: 'શ્રેષ્ઠ',
    blitz_best: 'બ્લિટ્ઝ શ્રેષ્ઠ',
    play: 'રમો',
    continue_order: 'ચાલુ રાખો',
    new_order: 'નવો ઓર્ડર',
    levels: 'લેવલ્સ',
    daily: 'દૈનિક',
    weekly: 'સાપ્તાહિક',
    workshop: 'વર્કશોપ',
    showcase: 'શોકેસ',
    awards: 'એવોર્ડ્સ',
    finishes: 'ફિનિશ',
    editor: 'એડિટર',
    settings: 'સેટિંગ્સ',
    help: 'માર્ગદર્શન',
    profile: 'પ્રોફાઇલ',
    language: 'ભાષા',
    daily_shift_claim: '+{n} ટોકન્સ મેળવો',
    daily_shift_2x: 'જાહેરાત 2x (+{n})',
    daily_shift_done: 'આજનું બોનસ મળ્યું · સ્ટ્રીક {n} દિવસ',
    share_result: 'પરિણામ શેર કરો',
    share_copied: 'ઓર્ડર સ્કોર કૉપિ થઈ ગયો!',
    double_win_ad: 'જાહેરાત 2x ટોકન્સ (+{n})',
    salvage_tokens: 'અનડૂ બચાવ ({n} ટોકન્સ)',
    salvage_ad: 'જાહેરાત જુઓ · અનડૂ બચાવ',
    blitz_ctx: '90s ટાઇમ એટેક · {n} ક્લિયર્સ · શ્રેષ્ઠ {best}',
    expert_ctx: 'કોઈ ટૂલ્સ નહીં · એક્સપર્ટ મોડ',
    standard_ctx: 'લેવલ {lv}/100 · {parts} પાર્ટ્સ',
    streak_label: 'સ્ટ્રીક x{n}',
    blitz_timeout_title: 'બ્લિટ્ઝ સમય સમાપ્ત',
    blitz_timeout_body: 'બધા બોલ્ટ પૂરા થાય તે પહેલા 90 સેકન્ડની ઘડિયાળ પૂરી થઈ ગઈ.',
  },
  hi: {
    app_title: 'बोल्ट फैक्ट्री',
    mode_standard: 'स्टैंडर्ड',
    mode_blitz: 'ब्लिट्ज़ 90s',
    mode_expert: 'एक्सपर्ट',
    tokens: 'टोकन',
    best: 'सर्वश्रेष्ठ',
    blitz_best: 'ब्लिट्ज़ सर्वश्रेष्ठ',
    play: 'खेलें',
    continue_order: 'जारी रखें',
    new_order: 'नया ऑर्डर',
    levels: 'लेवल्स',
    daily: 'दैनिक',
    weekly: 'साप्ताहिक',
    workshop: 'वर्कशॉप',
    showcase: 'शोकेस',
    awards: 'पुरस्कार',
    finishes: 'फिनिश',
    editor: 'एडिटर',
    settings: 'सेटिंग्स',
    help: 'सहायता',
    profile: 'प्रोफ़ाइल',
    language: 'भाषा',
    daily_shift_claim: '+{n} टोकन पाएं',
    daily_shift_2x: 'विज्ञापन 2x (+{n})',
    daily_shift_done: 'आज का बोनस मिला · स्ट्रीक {n} दिन',
    share_result: 'परिणाम साझा करें',
    share_copied: 'ऑर्डर स्कोर कॉपी हो गया!',
    double_win_ad: 'विज्ञापन 2x टोकन (+{n})',
    salvage_tokens: 'सैल्वेज अनडू ({n} टोकन)',
    salvage_ad: 'विज्ञापन देखें · अनडू बचाव',
    blitz_ctx: '90s टाइम अटैक · {n} क्लियर्स · श्रेष्ठ {best}',
    expert_ctx: 'बिना टूल्स · एक्सपर्ट चुनौती',
    standard_ctx: 'लेवल {lv}/100 · {parts} पार्ट्स',
    streak_label: 'स्ट्रीक x{n}',
    blitz_timeout_title: 'शिफ्ट समय समाप्त',
    blitz_timeout_body: 'सभी बोल्ट शिप होने से पहले 90 सेकंड की घड़ी पूरी हो गई।',
  },
});

export class I18nManager {
  constructor(lang = 'en') {
    this.lang = I18N_DICTS[lang] ? lang : 'en';
  }
  getLanguage() {
    return this.lang;
  }
  setLanguage(lang) {
    if (I18N_DICTS[lang]) {
      this.lang = lang;
    }
  }
  t(key, params) {
    const dict = I18N_DICTS[this.lang] || I18N_DICTS.en;
    let out = dict[key] || I18N_DICTS.en[key] || key;
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        out = out.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
      }
    }
    return out;
  }
}

export const i18n = new I18nManager();
