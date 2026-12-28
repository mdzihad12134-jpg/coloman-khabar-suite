const STORAGE_KEY = 'coloman_khabar_state_v2';
const CLIENT_ID = `ck_${Math.random().toString(36).slice(2, 9)}`;
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('coloman_khabar_sync_v2') : null;

export const TEAM_COLOR_PRESETS = [
  '#DC2626', // Crimson Red
  '#2563EB', // Royal Blue
  '#16A34A', // Emerald Green
  '#F59E0B', // Gold / Yellow
  '#7C3AED', // Purple
  '#0EA5E9', // Sky Blue
  '#EA580C', // Orange
  '#0D9488', // Teal
  '#111827', // Black
  '#FFFFFF'  // White
];

export const DEFAULT_STATE = {
  lang: 'bn',
  theme: 'dark',
  brand: {
    nameBn: 'চলমান খবর',
    splitLeft: 'চলমান',
    splitRight: 'খবর',
    locationTag: 'সন্দ্বীপ',
    tagline: 'আলোচনা নয়, বিশ্লেষণ। গুজব নয়, সত্য। এটাই আপনাদের চলমান খবর।',
    mission: 'সত্যের পক্ষে দলের নয়, মানুষের খবর তুলে ধরাই আমাদের অঙ্গীকার।',
    website: 'fb.com/Coloman.Khabar.Sandwip',
    facebookUrl: 'https://www.facebook.com/Coloman.Khabar.Sandwip',
    primaryColor: '#DC2626',
    secondaryColor: '#111827',
    highlightColor: '#FACC15',
    defaultCredit: 'ছবি সংগৃহীত',
    defaultReporter: 'সন্দ্বীপ প্রতিনিধি',
    logoDataUrl: '/assets/coloman-logo-trim.png',
    adText: 'বিজ্ঞাপন দিন — চলমান খবর সন্দ্বীপ',
    adImageDataUrl: ''
  },
  connections: {
    fbPageName: 'চলমান খবর (সন্দ্বীপ)',
    fbPageId: '',
    fbAccessToken: '',
    fbStreamKey: '',
    fbAutoCommentLink: true,
    ytStreamKey: '',
    customRtmpUrl: '',
    telegramBotToken: '',
    telegramChatId: '',
    rssFeedUrl: ''
  },
  activeSport: 'football',
  activeCam: 1,
  overlayBanner: null, // { type, title, sub, color, expiresAt }
  overlayFullCard: null, // null | 'stats' | 'scorecard' | 'summary'
  liveControl: {
    style: 'red',
    showTicker: true,
    showJustIn: true,
    showScorebug: true,
    showAd: false,
    adSlot: 'corner',
    showPip: false,
    aspect: '16:9',
    previewHeadline: 'পূর্ব সন্দ্বীপ স্পোর্টিং ক্লাবের ফুটসাল টুর্নামেন্টে চলছে টানটান লড়াই',
    previewReporter: 'সন্দ্বীপ প্রতিনিধি',
    previewLocation: 'পূর্ব সন্দ্বীপ মাঠ',
    onAirHeadline: 'পূর্ব সন্দ্বীপ স্পোর্টিং ক্লাবের ফুটসাল টুর্নামেন্টে চলছে টানটান লড়াই',
    onAirReporter: 'সন্দ্বীপ প্রতিনিধি',
    onAirLocation: 'পূর্ব সন্দ্বীপ মাঠ',
    onAirStyle: 'red',
    isLive: false
  },
  matches: {
    football: {
      id: 'fb-2026-1',
      tournament: 'পূর্ব সন্দ্বীপ স্পোর্টিং ক্লাব ফুটসাল টুর্নামেন্ট–২০২৬',
      venue: 'পূর্ব সন্দ্বীপ মাঠ',
      half: '১ম অর্ধ',
      seconds: 1680,
      running: false,
      home: { name: 'পূর্ব সন্দ্বীপ একাদশ', short: 'পূর্ব সন্দ্বীপ', code: 'PS', score: 2, color: '#DC2626' },
      away: { name: 'মুছাপুর স্পোর্টিং', short: 'মুছাপুর', code: 'MS', score: 1, color: '#2563EB' },
      stats: {
        possession: [56, 44],
        shots: [9, 6],
        onTarget: [5, 3],
        corners: [4, 2],
        fouls: [6, 8],
        yellow: [1, 2],
        red: [0, 0]
      },
      events: [
        { id: 1, type: 'goal', team: 'home', player: 'রিফাত হোসেন', minute: 12 },
        { id: 2, type: 'goal', team: 'away', player: 'তানভীর', minute: 19 },
        { id: 3, type: 'yellow', team: 'away', player: 'রনি', minute: 24 },
        { id: 4, type: 'goal', team: 'home', player: 'সাকিব', minute: 27 }
      ],
      history: []
    },
    cricket: {
      id: 'cr-2026-1',
      tournament: 'সন্দ্বীপ প্রিমিয়ার লিগ ক্রিকেট–২০২৬',
      venue: 'সন্দ্বীপ টাউন হল মাঠ',
      maxOvers: 10,
      target: 0,
      batting: 'home',
      home: { name: 'রহমতপুর টাইগার্স', short: 'রহমতপুর', code: 'RT', runs: 74, wickets: 2, balls: 40, color: '#DC2626' },
      away: { name: 'সন্তোষপুর কিংস', short: 'সন্তোষপুর', code: 'SK', runs: 0, wickets: 0, balls: 0, color: '#16A34A' },
      recentBalls: ['1', '4', '0', '6', '2', 'W'],
      batters: [
        { name: 'মাহমুদ হাসান*', runs: 34, balls: 19, fours: 3, sixes: 2, out: false, striker: true },
        { name: 'ইমরান আহমেদ*', runs: 22, balls: 13, fours: 2, sixes: 1, out: false, striker: false },
        { name: 'কামরুল ইসলাম', runs: 11, balls: 6, fours: 1, sixes: 0, out: true, striker: false },
        { name: 'জাহিদুল হক', runs: 4, balls: 2, fours: 1, sixes: 0, out: true, striker: false }
      ],
      bowler: { name: 'নাসির উদ্দিন', overs: '1.4', runs: 18, wickets: 1 },
      history: []
    },
    badminton: {
      id: 'bd-2026-1',
      tournament: 'সন্দ্বীপ নাইট ব্যাডমিন্টন চ্যাম্পিয়নশিপ',
      venue: 'সন্দ্বীপ ক্লাব কোর্ট',
      home: { name: 'মগধরা পেয়ার', short: 'মগধরা', code: 'MD', points: 17, sets: 1, prevSets: [21], color: '#DC2626' },
      away: { name: 'গাছুয়া পেয়ার', short: 'গাছুয়া', code: 'GC', points: 14, sets: 0, prevSets: [18], color: '#0EA5E9' },
      server: 'home',
      history: []
    },
    volleyball: {
      id: 'vb-2026-1',
      tournament: 'বাউরিয়া কাপ ভলিবল–২০২৬',
      venue: 'বাউরিয়া হাই স্কুল মাঠ',
      home: { name: 'বাউরিয়া ক্লাব', short: 'বাউরিয়া', code: 'BR', points: 21, sets: 1, prevSets: [25, 22], color: '#EA580C' },
      away: { name: 'হারামিয়া ক্লাব', short: 'হারামিয়া', code: 'HM', points: 19, sets: 1, prevSets: [20, 25], color: '#7C3AED' },
      server: 'away',
      history: []
    }
  },
  tournament: {
    name: 'পূর্ব সন্দ্বীপ স্পোর্টিং ক্লাব ফুটসাল টুর্নামেন্ট–২০২৬',
    teams: [
      { id: 't1', name: 'পূর্ব সন্দ্বীপ একাদশ', color: '#DC2626', p: 3, w: 2, d: 1, l: 0, gf: 7, ga: 3 },
      { id: 't2', name: 'মুছাপুর স্পোর্টিং', color: '#2563EB', p: 3, w: 2, d: 0, l: 1, gf: 6, ga: 4 },
      { id: 't3', name: 'রহমতপুর ইউনাইটেড', color: '#16A34A', p: 3, w: 1, d: 1, l: 1, gf: 4, ga: 4 },
      { id: 't4', name: 'মগধরা স্ট্রাইকার্স', color: '#F59E0B', p: 3, w: 0, d: 0, l: 3, gf: 1, ga: 7 }
    ],
    fixtures: [
      {
        id: 'f1',
        title: 'সেমিফাইনাল ১',
        home: 'পূর্ব সন্দ্বীপ একাদশ',
        away: 'রহমতপুর ইউনাইটেড',
        homeColor: '#DC2626',
        awayColor: '#16A34A',
        date: '২৯ ডিসেম্বর ২০২৬',
        time: 'বিকাল ৪:০০',
        venue: 'পূর্ব সন্দ্বীপ মাঠ',
        status: 'আসন্ন',
        sport: 'ফুটসাল ফুটবল'
      },
      {
        id: 'f2',
        title: 'সেমিফাইনাল ২',
        home: 'মুছাপুর স্পোর্টিং',
        away: 'সেকান্দর সাফিয়া',
        homeColor: '#2563EB',
        awayColor: '#7C3AED',
        date: '৩০ ডিসেম্বর ২০২৬',
        time: 'বিকাল ৪:০০',
        venue: 'পূর্ব সন্দ্বীপ মাঠ',
        status: 'আসন্ন',
        sport: 'ফুটসাল ফুটবল'
      },
      {
        id: 'f3',
        title: 'গ্র্যান্ড ফাইনাল',
        home: 'রহমতপুর টাইগার্স',
        away: 'সন্তোষপুর কিংস',
        homeColor: '#DC2626',
        awayColor: '#16A34A',
        date: '১ জানুয়ারি ২০২৭',
        time: 'বিকাল ৩:৩০',
        venue: 'সন্দ্বীপ স্টেডিয়াম',
        status: 'নির্ধারিত',
        sport: 'ক্রিকেট'
      }
    ]
  },
  news: [
    {
      id: 'n1',
      title: 'সন্দ্বীপ উপজেলার ১৩টি ইউনিয়নে মনোনয়ন দাখিলের শেষ দিনে ব্যাপক *সাড়া*',
      summary: 'বৃহস্পতিবার বিকেল ৫টা পর্যন্ত তিনটি পদে মোট ৭১৪ জন প্রার্থী মনোনয়নপত্র জমা দিয়েছেন।',
      category: 'sandwip',
      union: 'সন্দ্বীপ সদর',
      reporter: 'সন্দ্বীপ প্রতিনিধি',
      credit: 'ছবি সংগৃহীত',
      inTicker: true,
      featured: true,
      createdAt: '২৮ ডিসেম্বর ২০২৬'
    },
    {
      id: 'n2',
      title: 'পূর্ব সন্দ্বীপ স্পোর্টিং ক্লাবের উন্মুক্ত ফুটসাল টুর্নামেন্টে *উপচে পড়া ভিড়*',
      summary: 'ফুটসাল টুর্নামেন্ট–২০২৬ ঘিরে পুরো পূর্ব সন্দ্বীপে উৎসবমুখর পরিবেশ বিরাজ করছে।',
      category: 'sports',
      union: 'সন্তোষপুর',
      reporter: 'ক্রীড়া ডেস্ক',
      credit: 'চলমান খবর',
      inTicker: true,
      featured: false,
      createdAt: '২৮ ডিসেম্বর ২০২৬'
    },
    {
      id: 'n3',
      title: 'গুপ্তছড়া–কুমিরা নৌরুটে *কুয়াশার কারণে* স্পিডবোট চলাচলে সতর্কতা',
      summary: 'সকালে ঘন কুয়াশা থাকায় যাত্রীদের নিরাপদ লাইফ জ্যাকেট ব্যবহারের অনুরোধ জানিয়েছে ঘাট কর্তৃপক্ষ।',
      category: 'weather',
      union: 'মগধরা',
      reporter: 'ঘাট প্রতিনিধি',
      credit: 'ছবি সংগৃহীত',
      inTicker: true,
      featured: false,
      createdAt: '২৮ ডিসেম্বর ২০২৬'
    },
    {
      id: 'n4',
      title: 'সেকান্দর সাফিয়া ফাউন্ডেশন ফুটবল টুর্নামেন্টে *রোমাঞ্চকর জয়*',
      summary: 'হাজারো দর্শকের উপস্থিতিতে গতকাল অনুষ্ঠিত ম্যাচে দারুণ খেলা উপহার দেয় উভয় দল।',
      category: 'sports',
      union: 'মুছাপুর',
      reporter: 'ক্রীড়া ডেস্ক',
      credit: 'চলমান খবর',
      inTicker: true,
      featured: false,
      createdAt: '২৭ ডিসেম্বর ২০২৬'
    },
    {
      id: 'n5',
      title: 'হারামিয়া ও রহমতপুর সড়কে নতুন *সংস্কার কাজ* শুরু',
      summary: 'দীর্ঘদিনের দুর্ভোগ লাঘবে স্থানীয় এলাকাবাসীর মাঝে স্বস্তি ফিরে এসেছে।',
      category: 'sandwip',
      union: 'হারামিয়া',
      reporter: 'সন্দ্বীপ প্রতিনিধি',
      credit: 'ছবি সংগৃহীত',
      inTicker: false,
      featured: false,
      createdAt: '২৭ ডিসেম্বর ২০২৬'
    }
  ],
  studioDraft: {
    headline: 'সন্দ্বীপ উপজেলার ১৩টি ইউনিয়নে মনোনয়ন দাখিলে *ব্যাপক সাড়া*',
    subheadline: '',
    category: 'সন্দ্বীপ সংবাদ',
    union: 'সন্দ্বীপ সদর',
    credit: 'ছবি সংগৃহীত',
    template: 'coloman-signature',
    aspect: '1:1',
    headlineScale: 100,
    subScale: 100,
    showDate: true,
    showQr: false,
    showAd: false,
    photoDataUrl: '',
    photo2DataUrl: '',
    photoZoom: 1,
    photoOffsetY: 0,
    bgBlur: false
  },
  epaperMeta: {
    editionNo: '১৪২',
    editor: 'সম্পাদনা পর্ষদ — চলমান খবর সন্দ্বীপ',
    priceLine: 'অনলাইন সংস্করণ • বিনামূল্যে'
  }
};

function deepMerge(base, patch) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return patch ?? base;
  const out = { ...base };
  for (const key of Object.keys(patch)) {
    if (patch[key] && typeof patch[key] === 'object' && !Array.isArray(patch[key]) && base[key] && typeof base[key] === 'object' && !Array.isArray(base[key])) {
      out[key] = deepMerge(base[key], patch[key]);
    } else if (patch[key] !== undefined) {
      out[key] = patch[key];
    }
  }
  return out;
}

class Store {
  constructor() {
    this.clientId = CLIENT_ID;
    this.state = this.loadLocal();
    this.listeners = new Set();
    this.signalListeners = new Set();
    this.serverConnected = false;
    this.lanUrls = [];
    this.httpsLanUrls = [];
    this.cameras = [];
    this.es = null;
    this.initSync();
  }

  loadLocal() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const merged = deepMerge(DEFAULT_STATE, JSON.parse(raw));
        // Ensure official logo stays default if unset
        if (!merged.brand.logoDataUrl) merged.brand.logoDataUrl = '/assets/coloman-logo-trim.png';
        return merged;
      }
    } catch {
      // ignore storage failure
    }
    return structuredClone(DEFAULT_STATE);
  }

  saveLocal() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // ignore quota error
    }
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  onSignal(fn) {
    this.signalListeners.add(fn);
    return () => this.signalListeners.delete(fn);
  }

  emit(meta = {}) {
    for (const fn of this.listeners) fn(this.state, meta);
  }

  update(updater, { syncServer = true, render = true } = {}) {
    const draft = structuredClone(this.state);
    updater(draft);
    this.state = draft;
    this.saveLocal();
    if (channel) {
      try {
        channel.postMessage({ type: 'state', senderId: CLIENT_ID, state: this.getSyncSlice() });
      } catch {
        // ignore
      }
    }
    if (syncServer) this.pushServer();
    if (render) this.emit({ local: true });
  }

  getSyncSlice() {
    return {
      activeSport: this.state.activeSport,
      activeCam: this.state.activeCam,
      overlayBanner: this.state.overlayBanner,
      overlayFullCard: this.state.overlayFullCard,
      liveControl: this.state.liveControl,
      matches: this.state.matches,
      tournament: this.state.tournament,
      news: this.state.news,
      brand: {
        ...this.state.brand,
        logoDataUrl: this.state.brand.logoDataUrl?.startsWith('/') || (this.state.brand.logoDataUrl?.length || 0) < 250000
          ? this.state.brand.logoDataUrl
          : '/assets/coloman-logo-trim.png'
      }
    };
  }

  applyRemote(slice) {
    if (!slice || typeof slice !== 'object') return;
    this.state = deepMerge(this.state, slice);
    this.saveLocal();
    this.emit({ remote: true });
  }

  async pushServer() {
    if (!this.serverConnected) return;
    try {
      await fetch('/api/state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...this.getSyncSlice(), senderId: CLIENT_ID })
      });
    } catch {
      this.serverConnected = false;
    }
  }

  sendSignal(payload) {
    const msg = { ...payload, senderId: CLIENT_ID, ts: Date.now() };
    if (channel) {
      try {
        channel.postMessage({ type: 'rtc-signal', payload: msg });
      } catch {
        // ignore
      }
    }
    if (this.serverConnected) {
      fetch('/api/rtc-signal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(msg)
      }).catch(() => undefined);
    }
  }

  async sendCameraHeartbeat(info) {
    if (!this.serverConnected) return;
    try {
      const res = await fetch('/api/camera-heartbeat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...info, peerId: CLIENT_ID })
      });
      if (res.ok) {
        const data = await res.json();
        this.cameras = data.cameras || [];
      }
    } catch {
      // ignore
    }
  }

  triggerOverlayEvent(banner) {
    const expiresAt = Date.now() + (banner.duration || 4500);
    this.update((s) => {
      s.overlayBanner = { ...banner, expiresAt };
    });
    if (this.serverConnected) {
      fetch('/api/event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...banner, expiresAt })
      }).catch(() => undefined);
    }
  }

  async initSync() {
    if (channel) {
      channel.onmessage = (ev) => {
        if (ev.data?.type === 'state' && ev.data.senderId !== CLIENT_ID) {
          this.applyRemote(ev.data.state);
        } else if (ev.data?.type === 'rtc-signal' && ev.data.payload?.senderId !== CLIENT_ID) {
          for (const fn of this.signalListeners) fn(ev.data.payload);
        }
      };
    }
    try {
      const infoRes = await fetch('/api/info');
      if (!infoRes.ok) return;
      const info = await infoRes.json();
      this.serverConnected = true;
      this.lanUrls = info.lanUrls || [];
      this.httpsLanUrls = info.httpsLanUrls || [];
      this.cameras = info.cameras || [];
      const stateRes = await fetch('/api/state');
      if (stateRes.ok) {
        const payload = await stateRes.json();
        if (payload?.state?.matches) {
          this.applyRemote(payload.state);
        }
      }
      const es = new EventSource('/api/events');
      this.es = es;
      es.addEventListener('state', (ev) => {
        try {
          const data = JSON.parse(ev.data);
          if (data.senderId !== CLIENT_ID && data.state) {
            this.applyRemote(data.state);
          }
        } catch {
          // ignore
        }
      });
      es.addEventListener('overlay-event', (ev) => {
        try {
          const banner = JSON.parse(ev.data);
          this.state.overlayBanner = banner;
          this.emit({ remote: true, bannerOnly: true });
        } catch {
          // ignore
        }
      });
      es.addEventListener('cameras', (ev) => {
        try {
          const data = JSON.parse(ev.data);
          this.cameras = data.cameras || [];
          this.emit({ camerasOnly: true });
        } catch {
          // ignore
        }
      });
      es.addEventListener('rtc-signal', (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.senderId !== CLIENT_ID) {
            for (const fn of this.signalListeners) fn(msg);
          }
        } catch {
          // ignore
        }
      });
      es.onerror = () => {
        this.serverConnected = false;
        this.emit({ syncChange: true });
      };
      this.emit({ syncChange: true });
    } catch {
      this.serverConnected = false;
    }
  }

  resetAll() {
    this.state = structuredClone(DEFAULT_STATE);
    this.saveLocal();
    this.pushServer();
    this.emit({ reset: true });
  }
}

export const store = new Store();
