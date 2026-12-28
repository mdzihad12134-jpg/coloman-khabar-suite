import { store } from '../state.js';
import { toBn } from '../i18n.js';
import { renderGoLiveTab } from './golive.js';

let liveStream = null;
let liveRecorder = null;
let liveChunks = [];
let micMeterRaf = null;
let pipUrl = '';
let guestLayout = 'side';
let guestList = [
  { id: 1, name: 'উপস্থাপক (চলমান খবর)', role: 'সন্দ্বীপ স্টুডিও', muted: false, onStage: true },
  { id: 2, name: 'অতিথি ১', role: 'ক্রীড়া সংগঠক, পূর্ব সন্দ্বীপ', muted: false, onStage: true },
  { id: 3, name: 'অতিথি ২', role: 'স্থানীয় প্রতিনিধি, মুছাপুর', muted: false, onStage: false }
];
let camFilters = { brightness: 100, contrast: 100, grid: false, mirror: false };

export function renderLive(container, ctx, activeSub = 'golive') {
  const sub = ['golive', 'cam', 'control', 'guest', 'podcast'].includes(activeSub) ? activeSub : 'golive';
  container.innerHTML = `
    <div class="row-between" style="margin-bottom:4px;">
      <div class="subtabs">
        <button class="subtab ${sub === 'golive' ? 'active' : ''}" data-sub="golive">🔴 Go Live (FB / YT)</button>
        <button class="subtab ${sub === 'cam' ? 'active' : ''}" data-sub="cam">🎥 MOJO লাইভ ক্যাম</button>
        <button class="subtab ${sub === 'control' ? 'active' : ''}" data-sub="control">🎛️ কন্ট্রোল ডেস্ক</button>
        <button class="subtab ${sub === 'guest' ? 'active' : ''}" data-sub="guest">👥 গেস্ট লাইভ (৮ জন)</button>
        <button class="subtab ${sub === 'podcast' ? 'active' : ''}" data-sub="podcast">🎙️ পডকাস্ট স্টুডিও</button>
      </div>
      <span class="chip chip-red">চলমান লাইভ</span>
    </div>
    <div id="live-body"></div>
  `;

  container.querySelectorAll('[data-sub]').forEach((b) => {
    b.addEventListener('click', () => ctx.navigate('live', b.dataset.sub));
  });

  const body = container.querySelector('#live-body');
  if (sub === 'golive') renderGoLiveTab(body, ctx);
  else if (sub === 'cam') renderMojoCam(body, ctx);
  else if (sub === 'control') renderControlDesk(body, ctx);
  else if (sub === 'guest') renderGuestStudio(body, ctx, false);
  else renderGuestStudio(body, ctx, true);
}

function getTickerText(state) {
  const items = state.news.filter((n) => n.inTicker).map((n) => n.title.replace(/\*/g, ''));
  return items.length ? items.join('   ◆   ') : `${state.brand.nameBn} ${state.brand.locationTag} — সত্যের পক্ষে, মানুষের পাশে`;
}

function renderMojoCam(body, ctx) {
  const s = store.state;
  const lc = s.liveControl;
  const b = s.brand;
  const fb = s.matches.football;

  body.innerHTML = `
    <div class="studio-split">
      <div class="stack">
        <div class="broadcast-stage news-bg ${lc.aspect === '9:16' ? 'vertical' : ''}" id="mojo-stage">
          <video id="mojo-video" class="broadcast-video" autoplay playsinline muted style="filter:brightness(${camFilters.brightness}%) contrast(${camFilters.contrast}%);transform:${camFilters.mirror ? 'scaleX(-1)' : 'none'};"></video>
          ${camFilters.grid ? '<div class="ov-grid-guide"></div>' : ''}

          <div class="ov-top-left">
            <div class="logo-pill sm">
              <img src="${b.logoDataUrl || '/assets/coloman-logo-trim.png'}" alt="চলমান খবর" />
            </div>
            <span class="tv-live-tag">${lc.isLive ? 'ON AIR' : 'PREVIEW'}</span>
            ${lc.showJustIn ? '<span class="justin-pill">JUST IN</span>' : ''}
          </div>

          ${lc.showScorebug ? `
            <div class="ov-top-right">
              <div class="tv-fb-bug">
                <div class="tv-fb-team"><span class="tv-fb-swatch" style="background:${fb.home.color || '#DC2626'};"></span>${fb.home.short}</div>
                <div class="tv-fb-score-box">${fb.home.score} – ${fb.away.score}</div>
                <div class="tv-fb-team">${fb.away.short}<span class="tv-fb-swatch" style="background:${fb.away.color || '#2563EB'};"></span></div>
              </div>
            </div>
          ` : ''}

          ${lc.showPip ? `
            <div class="ov-pip-box">
              ${pipUrl ? `<img src="${pipUrl}" alt="PIP" />` : `<div style="display:flex;height:100%;align-items:center;justify-content:center;font-size:11px;color:#CBD5E1;">PIP ফুটেজ</div>`}
            </div>
          ` : ''}

          ${lc.showAd ? `<div class="ov-ad-box ${lc.adSlot}">${b.adText || 'স্পনসর বিজ্ঞাপন'}</div>` : ''}

          <div class="ov-lower-third">
            <div class="ov-headline-band style-${lc.onAirStyle}">
              <span class="ov-reporter-chip">${lc.onAirReporter} • ${lc.onAirLocation}</span>
              <span class="ov-headline-text">${lc.onAirHeadline}</span>
            </div>
            ${lc.showTicker ? `
              <div class="ov-ticker-bar">
                <div class="ov-ticker-label">সর্বশেষ</div>
                <div class="ov-ticker-track"><div class="ov-ticker-scroll">${getTickerText(s)}</div></div>
              </div>
            ` : ''}
          </div>
        </div>

        <div class="card">
          <div class="row-between">
            <div class="row">
              <button class="btn btn-primary" id="mojo-start-cam">${liveStream ? 'ক্যামেরা বন্ধ' : '📷 ক্যামেরা চালু করুন'}</button>
              <button class="btn btn-success" id="mojo-record">⏺️ লোকাল রেকর্ড</button>
              <button class="btn" id="mojo-live-toggle">${lc.isLive ? '⏹️ ON AIR বন্ধ' : '🔴 ON AIR চিহ্ন'}</button>
            </div>
            <div style="width:140px;">
              <div style="font-size:11px;color:var(--text-muted);margin-bottom:3px;">মাইক লেভেল</div>
              <div class="meter-bar"><div class="meter-fill" id="mojo-meter"></div></div>
            </div>
          </div>
        </div>
      </div>

      <div class="card stack">
        <h3 class="card-title">ক্যামেরা ও ওভারলে কন্ট্রোল</h3>
        <div class="grid-2">
          <div class="field">
            <label>অনুপাত</label>
            <select class="select" id="mc-aspect">
              <option value="16:9" ${lc.aspect === '16:9' ? 'selected' : ''}>১৬:৯ (YouTube / FB)</option>
              <option value="9:16" ${lc.aspect === '9:16' ? 'selected' : ''}>৯:১৬ (মোবাইল লাইভ)</option>
            </select>
          </div>
          <div class="field">
            <label>ডিজাইন স্টাইল</label>
            <select class="select" id="mc-style">
              <option value="red" ${lc.onAirStyle === 'red' ? 'selected' : ''}>লাল নিউজ ব্যান্ড</option>
              <option value="dark" ${lc.onAirStyle === 'dark' ? 'selected' : ''}>ডার্ক টিভি বক্স</option>
              <option value="gold" ${lc.onAirStyle === 'gold' ? 'selected' : ''}>গোল্ড ব্রেকিং</option>
              <option value="clean" ${lc.onAirStyle === 'clean' ? 'selected' : ''}>সাদা ক্লিন</option>
            </select>
          </div>
        </div>

        <div class="field">
          <label>অন-এয়ার শিরোনাম</label>
          <input class="input" id="mc-head" value="${lc.onAirHeadline}" />
        </div>

        <div class="grid-2">
          <div class="field"><label>রিপোর্টার</label><input class="input" id="mc-rep" value="${lc.onAirReporter}" /></div>
          <div class="field"><label>লোকেশন</label><input class="input" id="mc-loc" value="${lc.onAirLocation}" /></div>
        </div>

        <div class="grid-2">
          <div class="field"><label>আলো: ${camFilters.brightness}%</label><input type="range" class="range" id="mc-bright" min="60" max="150" value="${camFilters.brightness}" /></div>
          <div class="field"><label>কনট্রাস্ট: ${camFilters.contrast}%</label><input type="range" class="range" id="mc-cont" min="60" max="150" value="${camFilters.contrast}" /></div>
        </div>

        <div class="row" style="gap:14px;">
          <label class="checkbox-row"><input type="checkbox" id="mc-grid" ${camFilters.grid ? 'checked' : ''} /> গ্রিড</label>
          <label class="checkbox-row"><input type="checkbox" id="mc-mirror" ${camFilters.mirror ? 'checked' : ''} /> মিরর</label>
          <label class="checkbox-row"><input type="checkbox" id="mc-ticker" ${lc.showTicker ? 'checked' : ''} /> টিকার</label>
          <label class="checkbox-row"><input type="checkbox" id="mc-justin" ${lc.showJustIn ? 'checked' : ''} /> JUST IN</label>
          <label class="checkbox-row"><input type="checkbox" id="mc-score" ${lc.showScorebug ? 'checked' : ''} /> স্কোরবাগ</label>
          <label class="checkbox-row"><input type="checkbox" id="mc-pip" ${lc.showPip ? 'checked' : ''} /> PIP বক্স</label>
          <label class="checkbox-row"><input type="checkbox" id="mc-ad" ${lc.showAd ? 'checked' : ''} /> বিজ্ঞাপন</label>
        </div>

        <div class="grid-2">
          <div class="field">
            <label>বিজ্ঞাপন অবস্থান</label>
            <select class="select" id="mc-adslot">
              <option value="corner" ${lc.adSlot === 'corner' ? 'selected' : ''}>কোণে</option>
              <option value="side" ${lc.adSlot === 'side' ? 'selected' : ''}>পাশে</option>
              <option value="bottom" ${lc.adSlot === 'bottom' ? 'selected' : ''}>নিচে</option>
              <option value="full" ${lc.adSlot === 'full' ? 'selected' : ''}>পুরো পর্দা</option>
            </select>
          </div>
          <div class="field">
            <label>PIP ছবি আপলোড</label>
            <input type="file" accept="image/*" class="input" id="mc-pip-file" />
          </div>
        </div>
      </div>
    </div>
  `;

  const videoEl = body.querySelector('#mojo-video');
  if (liveStream) {
    videoEl.srcObject = liveStream;
    startMicMeter(liveStream, body.querySelector('#mojo-meter'));
  }

  body.querySelector('#mojo-start-cam').addEventListener('click', async () => {
    if (liveStream) {
      liveStream.getTracks().forEach((tr) => tr.stop());
      liveStream = null;
      if (micMeterRaf) cancelAnimationFrame(micMeterRaf);
      renderMojoCam(body, ctx);
      return;
    }
    try {
      liveStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      videoEl.srcObject = liveStream;
      startMicMeter(liveStream, body.querySelector('#mojo-meter'));
      body.querySelector('#mojo-start-cam').textContent = 'ক্যামেরা বন্ধ';
      ctx.toast('ক্যামেরা ও মাইক্রোফোন চালু হয়েছে!', 'success');
    } catch {
      ctx.toast('ক্যামেরা অনুমতি পাওয়া যায়নি — প্রিভিউ মোডে চলছে');
    }
  });

  body.querySelector('#mojo-record').addEventListener('click', () => {
    if (!liveStream) return ctx.toast('রেকর্ড করতে আগে ক্যামেরা চালু করুন');
    const btn = body.querySelector('#mojo-record');
    if (liveRecorder && liveRecorder.state === 'recording') {
      liveRecorder.stop();
      btn.textContent = '⏺️ লোকাল রেকর্ড';
      return;
    }
    liveChunks = [];
    liveRecorder = new MediaRecorder(liveStream);
    liveRecorder.ondataavailable = (ev) => { if (ev.data.size) liveChunks.push(ev.data); };
    liveRecorder.onstop = () => {
      const blob = new Blob(liveChunks, { type: 'video/webm' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `coloman-mojo-${Date.now()}.webm`;
      a.click();
      ctx.toast('লোকাল রেকর্ডিং সেভ হয়েছে!', 'success');
    };
    liveRecorder.start();
    btn.textContent = '⏹️ রেকর্ড থামান';
    ctx.toast('রেকর্ডিং শুরু হয়েছে...');
  });

  body.querySelector('#mojo-live-toggle').addEventListener('click', () => {
    store.update((st) => { st.liveControl.isLive = !st.liveControl.isLive; });
  });

  const upd = (id, fn) => {
    const el = body.querySelector(id);
    if (!el) return;
    el.addEventListener('change', () => store.update(fn));
  };
  const updText = (id, fn) => {
    const el = body.querySelector(id);
    if (!el) return;
    el.addEventListener('input', () => {
      store.update(fn, { render: false, syncServer: false });
      const head = body.querySelector('.ov-headline-text');
      const rep = body.querySelector('.ov-reporter-chip');
      const lc = store.state.liveControl;
      if (head) head.textContent = lc.onAirHeadline;
      if (rep) rep.textContent = `${lc.onAirReporter} • ${lc.onAirLocation}`;
    });
    el.addEventListener('change', () => store.update(fn, { render: false, syncServer: true }));
  };
  upd('#mc-aspect', (st) => { st.liveControl.aspect = body.querySelector('#mc-aspect').value; });
  upd('#mc-style', (st) => { st.liveControl.onAirStyle = body.querySelector('#mc-style').value; });
  updText('#mc-head', (st) => { st.liveControl.onAirHeadline = body.querySelector('#mc-head').value; });
  updText('#mc-rep', (st) => { st.liveControl.onAirReporter = body.querySelector('#mc-rep').value; });
  updText('#mc-loc', (st) => { st.liveControl.onAirLocation = body.querySelector('#mc-loc').value; });
  upd('#mc-ticker', (st) => { st.liveControl.showTicker = body.querySelector('#mc-ticker').checked; });
  upd('#mc-justin', (st) => { st.liveControl.showJustIn = body.querySelector('#mc-justin').checked; });
  upd('#mc-score', (st) => { st.liveControl.showScorebug = body.querySelector('#mc-score').checked; });
  upd('#mc-pip', (st) => { st.liveControl.showPip = body.querySelector('#mc-pip').checked; });
  upd('#mc-ad', (st) => { st.liveControl.showAd = body.querySelector('#mc-ad').checked; });
  upd('#mc-adslot', (st) => { st.liveControl.adSlot = body.querySelector('#mc-adslot').value; });

  body.querySelector('#mc-bright').addEventListener('input', (e) => {
    camFilters.brightness = Number(e.target.value);
    videoEl.style.filter = `brightness(${camFilters.brightness}%) contrast(${camFilters.contrast}%)`;
  });
  body.querySelector('#mc-cont').addEventListener('input', (e) => {
    camFilters.contrast = Number(e.target.value);
    videoEl.style.filter = `brightness(${camFilters.brightness}%) contrast(${camFilters.contrast}%)`;
  });
  body.querySelector('#mc-grid').addEventListener('change', (e) => {
    camFilters.grid = e.target.checked;
    renderMojoCam(body, ctx);
  });
  body.querySelector('#mc-mirror').addEventListener('change', (e) => {
    camFilters.mirror = e.target.checked;
    videoEl.style.transform = camFilters.mirror ? 'scaleX(-1)' : 'none';
  });
  body.querySelector('#mc-pip-file').addEventListener('change', (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    pipUrl = URL.createObjectURL(f);
    store.update((st) => { st.liveControl.showPip = true; });
  });
}

function startMicMeter(stream, meterEl) {
  if (!meterEl || typeof AudioContext === 'undefined') return;
  try {
    const ac = new AudioContext();
    const src = ac.createMediaStreamSource(stream);
    const analyser = ac.createAnalyser();
    analyser.fftSize = 128;
    src.connect(analyser);
    const data = new Uint8Array(analyser.frequencyBinCount);
    const tick = () => {
      if (!document.body.contains(meterEl)) { ac.close().catch(() => undefined); return; }
      analyser.getByteFrequencyData(data);
      const avg = data.reduce((a, b) => a + b, 0) / data.length;
      meterEl.style.width = `${Math.min(100, avg * 1.9)}%`;
      micMeterRaf = requestAnimationFrame(tick);
    };
    tick();
  } catch {
    // ignore audio meter errors
  }
}

function renderControlDesk(body, ctx) {
  const lc = store.state.liveControl;
  body.innerHTML = `
    <div class="grid-2">
      <div class="card stack">
        <div class="row-between">
          <h3 class="card-title">📝 প্রিভিউ (খসড়া)</h3>
          <span class="chip chip-gold">লাইভে যায়নি</span>
        </div>
        <div class="field"><label>শিরোনাম</label><textarea class="textarea" id="cd-head">${lc.previewHeadline}</textarea></div>
        <div class="grid-2">
          <div class="field"><label>রিপোর্টার</label><input class="input" id="cd-rep" value="${lc.previewReporter}" /></div>
          <div class="field"><label>লোকেশন</label><input class="input" id="cd-loc" value="${lc.previewLocation}" /></div>
        </div>
        <div class="field">
          <label>স্টাইল</label>
          <select class="select" id="cd-style">
            <option value="red" ${lc.style === 'red' ? 'selected' : ''}>লাল নিউজ ব্যান্ড</option>
            <option value="dark" ${lc.style === 'dark' ? 'selected' : ''}>ডার্ক টিভি বক্স</option>
            <option value="gold" ${lc.style === 'gold' ? 'selected' : ''}>গোল্ড ব্রেকিং</option>
            <option value="clean" ${lc.style === 'clean' ? 'selected' : ''}>সাদা ক্লিন</option>
          </select>
        </div>
        <button class="btn btn-primary btn-lg" id="cd-push">🚀 অন-এয়ারে পাঠান (Ctrl + Enter)</button>
      </div>

      <div class="card stack">
        <div class="row-between">
          <h3 class="card-title">🔴 এখন অন-এয়ারে চলছে</h3>
          <span class="chip chip-red">সিঙ্কড</span>
        </div>
        <div class="broadcast-stage news-bg" style="min-height:220px;">
          <div class="ov-top-left"><span class="tv-live-tag">ON AIR</span></div>
          <div class="ov-lower-third">
            <div class="ov-headline-band style-${lc.onAirStyle}">
              <span class="ov-reporter-chip">${lc.onAirReporter} • ${lc.onAirLocation}</span>
              <span class="ov-headline-text">${lc.onAirHeadline}</span>
            </div>
          </div>
        </div>
        <p style="margin:0;font-size:12.5px;color:var(--text-muted);">* এখানে "অন-এয়ারে পাঠান" চাপলেই আপনার MOJO ক্যামেরা ও OBS ওভারলেতে তাৎক্ষণিক শিরোনাম বদলে যাবে।</p>
      </div>
    </div>
  `;

  const pushToAir = () => {
    store.update((st) => {
      st.liveControl.previewHeadline = body.querySelector('#cd-head').value;
      st.liveControl.previewReporter = body.querySelector('#cd-rep').value;
      st.liveControl.previewLocation = body.querySelector('#cd-loc').value;
      st.liveControl.style = body.querySelector('#cd-style').value;
      st.liveControl.onAirHeadline = st.liveControl.previewHeadline;
      st.liveControl.onAirReporter = st.liveControl.previewReporter;
      st.liveControl.onAirLocation = st.liveControl.previewLocation;
      st.liveControl.onAirStyle = st.liveControl.style;
    });
    ctx.toast('অন-এয়ারে পাঠানো হয়েছে!', 'success');
  };

  body.querySelector('#cd-push').addEventListener('click', pushToAir);
}

function renderGuestStudio(body, ctx, isPodcast) {
  const maxGuests = isPodcast ? 2 : 8;
  const onStage = guestList.filter((g) => g.onStage).slice(0, maxGuests);
  const layouts = [
    ['solo', 'আমি একা'],
    ['side', 'পাশাপাশি'],
    ['bigsmall', 'বড় ও ছোট'],
    ['pip', 'কোণায় ছোট'],
    ['grid', 'সবাই'],
    ['arranged', 'সাজান']
  ];

  body.innerHTML = `
    <div class="studio-split">
      <div class="stack">
        <div class="guest-stage layout-${guestLayout}" style="${guestLayout === 'grid' || guestLayout === 'arranged' ? `grid-template-columns:repeat(${Math.min(Math.max(onStage.length, 1), guestLayout === 'grid' ? 4 : 3)},1fr);` : ''}">
          ${onStage.map((g, idx) => `
            <div class="guest-tile ${guestLayout === 'pip' && idx === 1 ? 'pip-floating' : ''} ${idx === 0 ? 'speaking' : ''}">
              <div class="guest-avatar">${g.name.slice(0, 1)}</div>
              <div class="guest-nameplate">${g.name} <span style="opacity:0.75;font-weight:500;">• ${g.role}</span></div>
              ${g.muted ? '<span style="position:absolute;top:8px;right:8px;" class="chip chip-red">🔇 মিউট</span>' : ''}
            </div>
          `).join('')}
        </div>

        <div class="card">
          <div class="row-between">
            <div class="row">
              ${layouts.map(([id, lbl]) => `
                <button class="btn btn-sm ${guestLayout === id ? 'btn-primary' : ''}" data-glayout="${id}">${lbl}</button>
              `).join('')}
            </div>
            <span class="chip chip-green">${isPodcast ? 'পডকাস্ট (২ হোস্ট)' : `অতিথি: ${toBn(onStage.length)}/${toBn(maxGuests)}`}</span>
          </div>
        </div>
      </div>

      <div class="card stack">
        <div class="row-between">
          <div>
            <h3 class="card-title">${isPodcast ? 'পডকাস্ট অংশগ্রহণকারী' : 'অতিথি ও মঞ্চ ব্যবস্থাপনা'}</h3>
            <p class="card-sub">গেস্টকে লিংক দিন — কোনো অ্যাপ ছাড়াই ব্রাউজারে যুক্ত হতে পারবে</p>
          </div>
          <button class="btn btn-sm btn-primary" id="gs-invite">+ গেস্ট ডাকুন</button>
        </div>

        <div class="stack">
          ${guestList.map((g) => `
            <div class="news-item">
              <div class="news-item-body">
                <div class="news-item-title">${g.name}</div>
                <p class="news-item-desc">${g.role}</p>
              </div>
              <div class="row">
                <button class="btn btn-sm ${g.muted ? 'btn-gold' : ''}" data-gmute="${g.id}">${g.muted ? '🔇' : '🎤'}</button>
                <button class="btn btn-sm ${g.onStage ? 'btn-success' : ''}" data-gstage="${g.id}">${g.onStage ? 'মঞ্চে' : 'যোগ দিন'}</button>
              </div>
            </div>
          `).join('')}
        </div>

        <button class="btn btn-block" id="gs-add-person">+ তালিকাভুক্ত অতিথি যোগ করুন</button>
      </div>
    </div>
  `;

  body.querySelectorAll('[data-glayout]').forEach((b) => {
    b.addEventListener('click', () => {
      guestLayout = b.dataset.glayout;
      renderGuestStudio(body, ctx, isPodcast);
    });
  });

  body.querySelectorAll('[data-gmute]').forEach((b) => {
    b.addEventListener('click', () => {
      const target = guestList.find((g) => g.id === Number(b.dataset.gmute));
      if (target) target.muted = !target.muted;
      renderGuestStudio(body, ctx, isPodcast);
    });
  });

  body.querySelectorAll('[data-gstage]').forEach((b) => {
    b.addEventListener('click', () => {
      const target = guestList.find((g) => g.id === Number(b.dataset.gstage));
      if (target) target.onStage = !target.onStage;
      renderGuestStudio(body, ctx, isPodcast);
    });
  });

  body.querySelector('#gs-invite').addEventListener('click', () => {
    const link = `${window.location.origin}/?page=live&sub=${isPodcast ? 'podcast' : 'guest'}&invite=${Date.now().toString(36)}`;
    navigator.clipboard?.writeText(link).catch(() => undefined);
    ctx.toast('গেস্ট ইনভাইট লিংক কপি হয়েছে!', 'success');
  });

  body.querySelector('#gs-add-person').addEventListener('click', () => {
    ctx.openModal(`
      <h3 style="margin-top:0;">নতুন অতিথি যোগ করুন</h3>
      <div class="stack">
        <div class="field"><label>নাম</label><input class="input" id="gn-name" placeholder="যেমন: মো. নাসির উদ্দিন" /></div>
        <div class="field"><label>পরিচয় ও এলাকা</label><input class="input" id="gn-role" placeholder="যেমন: মুছাপুর, সন্দ্বীপ" /></div>
        <button class="btn btn-primary" id="gn-save">যোগ করুন</button>
      </div>
    `, (m) => {
      m.querySelector('#gn-save').addEventListener('click', () => {
        const name = m.querySelector('#gn-name').value.trim();
        if (!name) return;
        guestList.push({ id: Date.now(), name, role: m.querySelector('#gn-role').value.trim() || 'সন্দ্বীপ', muted: false, onStage: true });
        ctx.closeModal();
        renderGuestStudio(body, ctx, isPodcast);
      });
    });
  });
}
