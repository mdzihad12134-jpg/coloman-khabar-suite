import { store, TEAM_COLOR_PRESETS } from '../state.js';
import { toBn } from '../i18n.js';
import { drawQrToCanvas } from '../qr.js';
import { renderSportsOverlayMarkup, bindStudioRtcSignals, renderScorerControlsHtml, bindScorerControls } from './sports.js';

let camStream = null;
let camRecorder = null;
let camChunks = [];
let facing = 'environment';
let activeSheet = null; // null | 'text' | 'score' | 'addcam' | 'scorer' | 'golive' | 'setup'
let camMode = 'news'; // 'news' | 'sports'
let sportStarted = false;

export function setCamStudioMode(modeName, started = false) {
  camMode = modeName;
  sportStarted = started;
  activeSheet = null;
}

export function stopCamStudioStream() {
  if (camStream) {
    camStream.getTracks().forEach((tr) => tr.stop());
    camStream = null;
  }
}

export function renderCamStudio(root, ctx) {
  document.body.classList.add('fullscreen-mode');
  bindStudioRtcSignals();
  const s = store.state;
  const sport = s.activeSport || 'football';

  // Step 1 for Sports: super clean 1-screen chooser (just like Journal Cam Sports!)
  if (camMode === 'sports' && !sportStarted) {
    document.body.classList.remove('fullscreen-mode');
    const m = s.matches[sport];
    root.innerHTML = `
      <div class="simple-shell">
        <header class="simple-topbar">
          <div class="simple-topbar-left">
            <button class="icon-btn" id="cs-back-home">←</button>
            <div class="simple-topbar-title">খেলা লাইভ শুরু করুন</div>
          </div>
          <div class="logo-pill sm"><img src="${s.brand.logoDataUrl || '/assets/coloman-logo-trim.png'}" alt="চলমান খবর" /></div>
        </header>
        <main class="simple-main" style="max-width:600px;">
          <div class="card stack">
            <div>
              <h2 class="card-title">১. কোন খেলা?</h2>
              <p class="card-sub">বেছে নিয়ে দলের নাম ও জার্সি রং দিন</p>
            </div>
            <div class="sport-pick-grid">
              ${[
                ['football', '⚽', 'ফুটবল / ফুটসাল'],
                ['cricket', '🏏', 'ক্রিকেট'],
                ['badminton', '🏸', 'ব্যাডমিন্টন'],
                ['volleyball', '🏐', 'ভলিবল']
              ].map(([id, ico, lbl]) => `
                <button class="sport-pick ${sport === id ? 'active' : ''}" data-pick-sport="${id}">
                  <span class="ico">${ico}</span><span>${lbl}</span>
                </button>
              `).join('')}
            </div>

            <div class="grid-2" style="margin-top:6px;">
              <div class="field">
                <label>১ম দলের নাম</label>
                <input class="input" id="sp-h-name" value="${m.home.short}" />
                <div class="swatch-row" style="margin-top:4px;">
                  ${TEAM_COLOR_PRESETS.slice(0, 6).map((c) => `<button class="swatch ${m.home.color === c ? 'active' : ''}" data-pcol="home:${c}" style="background:${c};"></button>`).join('')}
                </div>
              </div>
              <div class="field">
                <label>২য় দলের নাম</label>
                <input class="input" id="sp-a-name" value="${m.away.short}" />
                <div class="swatch-row" style="margin-top:4px;">
                  ${TEAM_COLOR_PRESETS.slice(0, 6).map((c) => `<button class="swatch ${m.away.color === c ? 'active' : ''}" data-pcol="away:${c}" style="background:${c};"></button>`).join('')}
                </div>
              </div>
            </div>

            <button class="btn btn-primary btn-lg btn-block" id="sp-go-cam" style="margin-top:6px;">
              🔴 ক্যামেরা ও স্কোরবোর্ড চালু করুন →
            </button>
          </div>
        </main>
      </div>
    `;

    root.querySelector('#cs-back-home').addEventListener('click', () => {
      document.body.classList.remove('fullscreen-mode');
      ctx.navigate('home');
    });
    root.querySelectorAll('[data-pick-sport]').forEach((b) => {
      b.addEventListener('click', () => store.update((st) => { st.activeSport = b.dataset.pickSport; }));
    });
    root.querySelectorAll('[data-pcol]').forEach((b) => {
      b.addEventListener('click', () => {
        const [side, col] = b.dataset.pcol.split(':');
        store.update((st) => { st.matches[sport][side].color = col; });
      });
    });
    root.querySelector('#sp-go-cam').addEventListener('click', () => {
      store.update((st) => {
        st.matches[sport].home.short = root.querySelector('#sp-h-name').value.trim() || st.matches[sport].home.short;
        st.matches[sport].home.name = st.matches[sport].home.short;
        st.matches[sport].away.short = root.querySelector('#sp-a-name').value.trim() || st.matches[sport].away.short;
        st.matches[sport].away.name = st.matches[sport].away.short;
      });
      sportStarted = true;
      renderCamStudio(root, ctx);
    });
    return;
  }

  // Full-Screen Journal Cam Live Viewfinder!
  const lc = s.liveControl;
  const b = s.brand;
  const onlineCams = store.cameras || [];
  const baseHttps = store.httpsLanUrls?.[0] || store.lanUrls?.[0] || window.location.origin;

  const tickerText = s.news.filter((n) => n.inTicker).map((n) => n.title.replace(/\*/g, '')).join('   ◆   ') || b.tagline;

  root.innerHTML = `
    <div class="jc-screen ${camMode === 'news' ? 'news-theme' : ''}">
      <video class="jc-video" id="jc-local-vid" autoplay playsinline muted></video>

      ${camMode === 'sports' ? `
        <div class="jc-sports-ov-wrap">
          ${renderSportsOverlayMarkup(s, { sport, transparent: true })}
        </div>
      ` : `
        <div class="jc-top" style="pointer-events:none;position:absolute;top:54px;left:0;right:0;z-index:9;background:none;">
          <div class="row">
            <div class="logo-pill sm"><img src="${b.logoDataUrl || '/assets/coloman-logo-trim.png'}" alt="চলমান খবর" /></div>
            <span class="tv-live-tag">${lc.isLive ? 'LIVE' : 'PREVIEW'}</span>
          </div>
        </div>
      `}

      <!-- Top Slim Control Bar -->
      <div class="jc-top">
        <div class="row" style="gap:6px;">
          <button class="jc-glass-btn" id="jc-home">←</button>
          <button class="jc-glass-btn ${camMode === 'news' ? 'active' : ''}" id="jc-mode-news">নিউজ</button>
          <button class="jc-glass-btn ${camMode === 'sports' ? 'active' : ''}" id="jc-mode-sports">খেলা</button>
        </div>
        <div class="row" style="gap:6px;">
          ${onlineCams.length ? onlineCams.slice(0, 3).map((c) => `
            <button class="jc-glass-btn ${Number(s.activeCam) === Number(c.cam) ? 'active' : 'online'}" data-jc-cam="${c.cam}">ক্যাম ${toBn(c.cam)}</button>
          `).join('') : ''}
          <button class="jc-glass-btn" id="jc-open-addcam">+ ক্যাম</button>
          <button class="jc-glass-btn" id="jc-flip">↻</button>
        </div>
      </div>

      <!-- Spacer + Lower-Third / Ad / Ticker -->
      <div class="jc-stage-overlay" style="justify-content:flex-end;gap:6px;">
        ${lc.showAd ? `<div class="jc-ad-pill">${b.adText || 'বিজ্ঞাপন'}</div>` : ''}
        ${camMode === 'news' ? `
          <div class="jc-lower-third">
            <span class="jc-reporter-chip">${lc.onAirReporter} • ${lc.onAirLocation}</span>
            <div class="jc-headline-bar">${lc.onAirHeadline}</div>
          </div>
          ${lc.showTicker ? `<div class="jc-ticker"><span class="jc-ticker-scroll">${tickerText}</span></div>` : ''}
        ` : ''}
      </div>

      <!-- Bottom Camera Dock -->
      <div class="jc-bottom">
        <div class="jc-tool-row">
          ${camMode === 'sports'
            ? `<button class="jc-tool-btn ${activeSheet === 'score' ? 'active' : ''}" data-sheet="score"><span class="ico">⚽</span><span>স্কোর</span></button>
               <button class="jc-tool-btn" id="jc-replay"><span class="ico">◀◀</span><span>রিপ্লে</span></button>
               <button class="jc-tool-btn ${activeSheet === 'scorer' ? 'active' : ''}" data-sheet="scorer"><span class="ico">📱</span><span>স্কোরার</span></button>`
            : `<button class="jc-tool-btn ${activeSheet === 'text' ? 'active' : ''}" data-sheet="text"><span class="ico">✍️</span><span>লেখা</span></button>
               <button class="jc-tool-btn ${lc.showTicker ? 'active' : ''}" id="jc-toggle-ticker"><span class="ico">📜</span><span>টিকার</span></button>`
          }
          <button class="jc-tool-btn ${lc.showAd ? 'active' : ''}" id="jc-toggle-ad"><span class="ico">📢</span><span>অ্যাড</span></button>
          <button class="jc-tool-btn ${activeSheet === 'addcam' ? 'active' : ''}" data-sheet="addcam"><span class="ico">📷</span><span>ক্যাম যোগ</span></button>
          <button class="jc-tool-btn" id="jc-enable-cam"><span class="ico">${camStream ? '✓' : '🎥'}</span><span>${camStream ? 'ক্যাম চালু' : 'ক্যাম অন'}</span></button>
        </div>

        <div class="jc-shutter-row">
          <button class="jc-side-act" id="jc-snap" title="ছবি">📷</button>
          <button class="jc-shutter ${lc.isLive ? 'recording' : ''}" id="jc-golive">
            ${lc.isLive ? 'থামান' : 'LIVE'}
          </button>
          <button class="jc-side-act" id="jc-record" title="রেকর্ড">${camRecorder && camRecorder.state === 'recording' ? '⏹️' : '⏺️'}</button>
        </div>
      </div>

      ${activeSheet ? `<div class="jc-sheet-bg" id="jc-sheet-bg"><div class="jc-sheet"><div class="jc-sheet-handle"></div><div id="jc-sheet-body"></div></div></div>` : ''}
    </div>
  `;

  const vid = root.querySelector('#jc-local-vid');
  if (camStream) {
    vid.srcObject = camStream;
    vid.play().catch(() => undefined);
  }

  root.querySelector('#jc-home').addEventListener('click', () => {
    activeSheet = null;
    document.body.classList.remove('fullscreen-mode');
    ctx.navigate('home');
  });
  root.querySelector('#jc-mode-news').addEventListener('click', () => { camMode = 'news'; activeSheet = null; renderCamStudio(root, ctx); });
  root.querySelector('#jc-mode-sports').addEventListener('click', () => { camMode = 'sports'; sportStarted = true; activeSheet = null; renderCamStudio(root, ctx); });
  root.querySelector('#jc-open-addcam').addEventListener('click', () => { activeSheet = 'addcam'; renderCamStudio(root, ctx); });
  root.querySelector('#jc-flip').addEventListener('click', async () => {
    facing = facing === 'environment' ? 'user' : 'environment';
    await startLocalCam(vid, ctx);
    renderCamStudio(root, ctx);
  });
  root.querySelector('#jc-enable-cam').addEventListener('click', async () => {
    await startLocalCam(vid, ctx);
    renderCamStudio(root, ctx);
  });
  root.querySelectorAll('[data-jc-cam]').forEach((b) => {
    b.addEventListener('click', () => store.update((st) => { st.activeCam = Number(b.dataset.jcCam); }));
  });
  root.querySelector('#jc-toggle-ticker')?.addEventListener('click', () => store.update((st) => { st.liveControl.showTicker = !st.liveControl.showTicker; }));
  root.querySelector('#jc-toggle-ad').addEventListener('click', () => store.update((st) => { st.liveControl.showAd = !st.liveControl.showAd; }));
  root.querySelector('#jc-replay')?.addEventListener('click', () => {
    store.triggerOverlayEvent({ type: 'replay', title: 'REPLAY', sub: `ক্যাম ${toBn(s.activeCam)}`, duration: 3800 });
  });
  root.querySelector('#jc-golive').addEventListener('click', () => {
    activeSheet = 'golive';
    renderCamStudio(root, ctx);
  });
  root.querySelector('#jc-record').addEventListener('click', () => toggleLocalRecord(ctx, () => renderCamStudio(root, ctx)));
  root.querySelector('#jc-snap').addEventListener('click', () => {
    if (!camStream || !vid.videoWidth) return ctx.toast('আগে "ক্যাম অন" চেপে ক্যামেরা চালু করুন');
    const c = document.createElement('canvas');
    c.width = vid.videoWidth; c.height = vid.videoHeight;
    c.getContext('2d').drawImage(vid, 0, 0);
    const a = document.createElement('a');
    a.href = c.toDataURL('image/png');
    a.download = `coloman-snap-${Date.now()}.png`;
    a.click();
    ctx.toast('ছবি সেভ হয়েছে!', 'success');
  });

  root.querySelectorAll('[data-sheet]').forEach((b) => {
    b.addEventListener('click', () => {
      activeSheet = activeSheet === b.dataset.sheet ? null : b.dataset.sheet;
      renderCamStudio(root, ctx);
    });
  });

  if (activeSheet) {
    const bg = root.querySelector('#jc-sheet-bg');
    const body = root.querySelector('#jc-sheet-body');
    bg.addEventListener('click', (e) => {
      if (e.target === bg) { activeSheet = null; renderCamStudio(root, ctx); }
    });
    renderSheetContent(body, ctx, sport, baseHttps, () => { activeSheet = null; renderCamStudio(root, ctx); });
  }
}

async function startLocalCam(vid, ctx) {
  try {
    if (camStream) camStream.getTracks().forEach((tr) => tr.stop());
    camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing }, audio: true });
    if (vid) { vid.srcObject = camStream; vid.play().catch(() => undefined); }
    ctx.toast('ক্যামেরা চালু হয়েছে!', 'success');
  } catch {
    ctx.toast('ক্যামেরা চালু করা যায়নি — ব্রাউজার পারমিশন চেক করুন');
  }
}

function toggleLocalRecord(ctx, rerender) {
  if (!camStream) return ctx.toast('আগে "ক্যাম অন" চাপুন');
  if (camRecorder && camRecorder.state === 'recording') {
    camRecorder.stop();
    return;
  }
  camChunks = [];
  camRecorder = new MediaRecorder(camStream);
  camRecorder.ondataavailable = (ev) => { if (ev.data.size) camChunks.push(ev.data); };
  camRecorder.onstop = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(camChunks, { type: 'video/webm' }));
    a.download = `coloman-live-${Date.now()}.webm`;
    a.click();
    ctx.toast('ভিডিও ফোনে/পিসিতে সেভ হয়েছে!', 'success');
    rerender();
  };
  camRecorder.start();
  ctx.toast('রেকর্ডিং শুরু হয়েছে!');
  rerender();
}

function renderSheetContent(body, ctx, sport, baseHttps, close) {
  const s = store.state;
  const lc = s.liveControl;
  const m = s.matches[sport];

  if (activeSheet === 'text') {
    body.innerHTML = `
      <div class="stack">
        <h3 class="card-title">✍️ শিরোনাম ও রিপোর্টার</h3>
        <div class="field"><label>খবরের শিরোনাম</label><input class="input" id="sh-head" value="${lc.onAirHeadline}" /></div>
        <div class="grid-2">
          <div class="field"><label>রিপোর্টার</label><input class="input" id="sh-rep" value="${lc.onAirReporter}" /></div>
          <div class="field"><label>জায়গা</label><input class="input" id="sh-loc" value="${lc.onAirLocation}" /></div>
        </div>
        <button class="btn btn-primary btn-block" id="sh-save-text">পর্দায় দেখান</button>
      </div>
    `;
    body.querySelector('#sh-save-text').addEventListener('click', () => {
      store.update((st) => {
        st.liveControl.onAirHeadline = body.querySelector('#sh-head').value;
        st.liveControl.onAirReporter = body.querySelector('#sh-rep').value;
        st.liveControl.onAirLocation = body.querySelector('#sh-loc').value;
      });
      close();
    });
  } else if (activeSheet === 'score') {
    body.innerHTML = `
      <div class="stack">
        <div class="row-between">
          <h3 class="card-title">⚽ লাইভ স্কোর ও দলের রং</h3>
          <button class="btn btn-sm btn-ghost" id="sh-close">বন্ধ</button>
        </div>
        ${renderScorerControlsHtml(sport, m)}
      </div>
    `;
    bindScorerControls(body, ctx, sport);
    body.querySelector('#sh-close').addEventListener('click', close);
  } else if (activeSheet === 'addcam') {
    const url2 = `${baseHttps}/?mode=camera&cam=2`;
    body.innerHTML = `
      <div class="stack" style="text-align:center;">
        <h3 class="card-title" style="justify-content:center;">📷 আরেকটি ফোন ক্যামেরা যোগ করুন</h3>
        <p class="card-sub">২য় ফোনের ক্যামেরা দিয়ে এই QR স্ক্যান করুন — সাথে সাথে <strong>ক্যাম ২</strong> হিসেবে যোগ হবে!</p>
        <div style="background:#FFF;padding:12px;border-radius:14px;width:fit-content;margin:6px auto;">
          <canvas id="sh-cam-qr"></canvas>
        </div>
        <div class="row" style="justify-content:center;">
          <a class="btn btn-primary" href="/?mode=camera&cam=2" target="_blank">ট্যাবে টেস্ট করুন</a>
          <button class="btn" id="sh-all-cams">সব ৮টি ক্যামেরা</button>
        </div>
      </div>
    `;
    drawQrToCanvas(body.querySelector('#sh-cam-qr'), url2, { pixelSize: 180 });
    body.querySelector('#sh-all-cams').addEventListener('click', () => {
      document.body.classList.remove('fullscreen-mode');
      ctx.navigate('sports', 'camera');
    });
  } else if (activeSheet === 'scorer') {
    const scUrl = `${baseHttps}/?mode=scorer&sport=${sport}`;
    body.innerHTML = `
      <div class="stack" style="text-align:center;">
        <h3 class="card-title" style="justify-content:center;">📱 স্কোর দেওয়ার জন্য অন্য ফোন</h3>
        <p class="card-sub">একজন শুধু ক্যামেরা ধরবেন, আরেকজন এই QR স্ক্যান করে স্কোর দেবেন!</p>
        <div style="background:#FFF;padding:12px;border-radius:14px;width:fit-content;margin:6px auto;">
          <canvas id="sh-sc-qr"></canvas>
        </div>
        <a class="btn btn-primary btn-block" href="/?mode=scorer&sport=${sport}" target="_blank">এখানেই স্কোরার খুলুন</a>
      </div>
    `;
    drawQrToCanvas(body.querySelector('#sh-sc-qr'), scUrl, { pixelSize: 180 });
  } else {
    // Go Live sheet — SUPER simple 2-box Facebook & YouTube!
    body.innerHTML = `
      <div class="stack">
        <h3 class="card-title">🔴 Facebook ও YouTube-এ লাইভ</h3>
        <p class="card-sub">আপনার Stream Key পেস্ট করুন — অথবা আরও সহজে OBS প্রিসেট ডাউনলোড করুন।</p>
        <div class="field">
          <div class="row-between"><label>Facebook Stream Key</label><a href="https://www.facebook.com/live/producer" target="_blank" style="font-size:12px;color:#60A5FA;">FB থেকে আনুন ↗</a></div>
          <input class="input" type="password" id="sh-fb" value="${s.connections.fbStreamKey || ''}" placeholder="FB-xxxx..." />
        </div>
        <div class="field">
          <div class="row-between"><label>YouTube Stream Key</label><a href="https://studio.youtube.com" target="_blank" style="font-size:12px;color:#60A5FA;">YT থেকে আনুন ↗</a></div>
          <input class="input" type="password" id="sh-yt" value="${s.connections.ytStreamKey || ''}" placeholder="xxxx-xxxx..." />
        </div>
        <button class="btn btn-primary btn-lg btn-block" id="sh-go-fb">🔴 লাইভ শুরু করুন</button>
        <div class="row">
          <a class="btn btn-sm" style="flex:1;" href="/api/obs-scene?sport=${sport}" download="ColomanKhabar-OBS-Scenes.json">⬇️ OBS ফাইল (.json)</a>
          <button class="btn btn-sm" style="flex:1;" id="sh-more-live">বিস্তারিত সেটিংস</button>
        </div>
      </div>
    `;
    body.querySelector('#sh-more-live').addEventListener('click', () => {
      document.body.classList.remove('fullscreen-mode');
      ctx.navigate('live', 'golive');
    });
    body.querySelector('#sh-go-fb').addEventListener('click', async () => {
      const fbStreamKey = body.querySelector('#sh-fb').value.trim();
      const ytStreamKey = body.querySelector('#sh-yt').value.trim();
      store.update((st) => {
        st.connections.fbStreamKey = fbStreamKey;
        st.connections.ytStreamKey = ytStreamKey;
      }, { render: false });
      try {
        const res = await fetch('/api/rtmp/start', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fbStreamKey, ytStreamKey })
        });
        const data = await res.json();
        if (!res.ok) {
          return ctx.toast(data.error || 'সরাসরি লাইভ করতে ffmpeg লাগবে — নিচে OBS ফাইলটি ব্যবহার করুন');
        }
        store.update((st) => { st.liveControl.isLive = true; });
        ctx.toast('লাইভ শুরু হয়েছে!', 'success');
        close();
      } catch {
        ctx.toast('সার্ভার সংযোগ পাওয়া যায়নি');
      }
    });
  }
}
