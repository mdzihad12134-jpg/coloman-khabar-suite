const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBn(val) {
  return String(val ?? '').replace(/\d/g, (d) => BN_DIGITS[Number(d)]);
}

export function fmtNum(val, lang = 'bn') {
  return lang === 'bn' ? toBn(val) : String(val ?? '');
}

export function formatBanglaDayOnly(date = new Date()) {
  const days = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];
  return days[date.getDay()];
}

export function formatBanglaDateOnly(date = new Date()) {
  const months = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
  return `${toBn(date.getDate())} ${months[date.getMonth()]} ${toBn(date.getFullYear())}`;
}

export function formatBanglaDate(date = new Date()) {
  return `${formatBanglaDayOnly(date)}, ${formatBanglaDateOnly(date)}`;
}

export const SANDWIP_UNIONS = [
  'সন্দ্বীপ সদর',
  'দীর্ঘাপাড়',
  'কাঠগড়',
  'সন্তোষপুর',
  'আমানউল্যা',
  'বাটাজোড়া',
  'গাছুয়া',
  'কালাপানিয়া',
  'বাউরিয়া',
  'হারিছপুর',
  'হারামিয়া',
  'ইজ্জতপুর',
  'রহমতপুর',
  'মগধরা',
  'মুছাপুর',
  'মাইটভাঙ্গা',
  'সারিকাইত'
];

export const NEWS_CATEGORIES = [
  { id: 'sandwip', bn: 'সন্দ্বীপ', en: 'Sandwip' },
  { id: 'sports', bn: 'খেলাধুলা', en: 'Sports' },
  { id: 'politics', bn: 'রাজনীতি', en: 'Politics' },
  { id: 'national', bn: 'জাতীয়', en: 'National' },
  { id: 'economy', bn: 'অর্থনীতি', en: 'Economy' },
  { id: 'education', bn: 'শিক্ষা', en: 'Education' },
  { id: 'weather', bn: 'আবহাওয়া ও নৌ-রুট', en: 'Weather & Ferry' }
];

const DICT = {
  bn: {
    navHome: 'হোম',
    navStudio: 'স্টুডিও',
    navSports: 'স্পোর্টস লাইভ',
    navLive: 'লাইভ ও পডকাস্ট',
    navDesk: 'নিউজ ডেস্ক',
    navEpaper: 'ই-পেপার',
    navBrand: 'ব্র্যান্ড ও সেটিংস',
    navHomeShort: 'হোম',
    navStudioShort: 'স্টুডিও',
    navSportsShort: 'স্পোর্টস',
    navLiveShort: 'লাইভ',
    navDeskShort: 'ডেস্ক',
    secCreate: 'তৈরি ও সম্প্রচার',
    secChannel: 'চ্যানেল পরিচালনা',
    heroTitle: 'চলমান খবর সন্দ্বীপ — নিজস্ব নিউজ ও স্পোর্টস স্টুডিও',
    heroSub: 'ফটোকার্ড, দৈনিক কার্ড, ভিডিও রিল, ক্রিকেট/ফুটবল লাইভ স্কোরবোর্ড, MOJO ক্যামেরা, পডকাস্ট ও ই-পেপার — সব এক সহজ অ্যাপে।',
    newsHubTitle: 'নিউজ তৈরি ও স্টুডিও',
    newsHubDesc: 'সন্দ্বীপের যেকোনো খবরের ফটোকার্ড, দৈনিক কার্ড, থাম্বনেইল ও ভিডিও রিল ৩০ সেকেন্ডে বানান।',
    sportsHubTitle: 'স্পোর্টস লাইভ ও স্কোরবোর্ড',
    sportsHubDesc: 'ফুটসাল, ফুটবল, ক্রিকেট, ব্যাডমিন্টন ও ভলিবল — রিমোট স্কোরার, রিপ্লে ও OBS ওভারলে।',
    liveOnline: 'লাইভ সিঙ্ক চালু',
    localMode: 'অফলাইন/লোকাল মোড',
    downloadPng: 'PNG ডাউনলোড',
    openObs: 'OBS ওভারলে খুলুন',
    openScorer: 'রিমোট স্কোরার লিংক',
    copyUrl: 'লিংক কপি'
  },
  en: {
    navHome: 'Home',
    navStudio: 'Studio',
    navSports: 'Sports Live',
    navLive: 'Live & Podcast',
    navDesk: 'News Desk',
    navEpaper: 'E-paper',
    navBrand: 'Brand & Settings',
    navHomeShort: 'Home',
    navStudioShort: 'Studio',
    navSportsShort: 'Sports',
    navLiveShort: 'Live',
    navDeskShort: 'Desk',
    secCreate: 'Create & Broadcast',
    secChannel: 'Channel Ops',
    heroTitle: 'Coloman Khabar Sandwip — News & Sports Studio',
    heroSub: 'Photocards, daily cards, video reels, cricket/football live scoreboards, MOJO camera, podcast & e-paper — all in one simple app.',
    newsHubTitle: 'News & Studio',
    newsHubDesc: 'Create Sandwip news photocards, daily cards, thumbnails & video reels in 30 seconds.',
    sportsHubTitle: 'Sports Live & Scoreboard',
    sportsHubDesc: 'Futsal, football, cricket, badminton & volleyball — remote scorer, replay & OBS overlays.',
    liveOnline: 'Live Sync Active',
    localMode: 'Local Sync Mode',
    downloadPng: 'Download PNG',
    openObs: 'Open OBS Overlay',
    openScorer: 'Remote Scorer Link',
    copyUrl: 'Copy Link'
  }
};

export function t(key, lang = 'bn') {
  return DICT[lang]?.[key] ?? DICT.bn[key] ?? key;
}
