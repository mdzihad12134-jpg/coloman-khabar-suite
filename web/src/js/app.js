import { store } from './state.js';
import { renderHome } from './views/home.js';
import { renderStudio } from './views/studio.js';
import { renderSports, renderSportsOverlayMarkup, renderScorerControlsHtml, bindScorerControls, bindStudioRtcSignals } from './views/sports.js';
import { renderLive } from './views/live.js';
import { renderDesk, renderEpaper, renderBrand } from './views/news.js';
import { renderPhoneCameraMode } from './views/camera.js';
import { renderCamStudio, setCamStudioMode, stopCamStudioStream } from './views/camstudio.js';

const params = new URLSearchParams(window.location.search);
const mode = params.get('mode') || 'app'; // app | scorer | overlay | program | camera

let currentPage = params.get('page') || 'home';
let currentSub = params.get('sub') || '';
let drawerOpen = false;

function toast(msg, type = '') {
  const host = document.getElementById('toast-container');
  if (!host) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  host.appendChild(el);
  setTimeout(() => el.remove(), 3000);
}

function openModal(html, onMount) {
  const root = document.getElementById('modal-root');
  root.innerHTML = `
    <div class="modal-backdrop" id="ck-modal-bg">
      <div class="modal-box" role="dialog" aria-modal="true">
        <div style="display:flex;justify-content:flex-end;margin-bottom:4px;">
          <button class="icon-btn" id="ck-modal-close" aria-label="Close">✕</button>
        </div>
        <div id="ck-modal-content">${html}</div>
      </div>
    </div>
  `;
  root.querySelector('#ck-modal-close').addEventListener('click', closeModal);
  root.querySelector('#ck-modal-bg').addEventListener('click', (e) => {
    if (e.target.id === 'ck-modal-bg') closeModal();
  });
  onMount?.(root.querySelector('#ck-modal-content'));
}

function closeModal() {
  document.getElementById('modal-root').innerHTML = '';
}

function applyThemeAndBrand() {
  const s = store.state;
  document.documentElement.setAttribute('data-theme', s.theme || 'dark');
  document.documentElement.style.setProperty('--brand', s.brand.primaryColor || '#E11D2E');
  document.documentElement.lang = s.lang || 'bn';
}

function toggleTheme() { store.update((s) => { s.theme = s.theme === 'dark' ? 'light' : 'dark'; }); }
function toggleLang() { store.update((s) => { s.lang = s.lang === 'bn' ? 'en' : 'bn'; }); }

function navigate(page, sub = '') {
  if (currentPage === 'cam' && page !== 'cam') {
    stopCamStudioStream();
    document.body.classList.remove('fullscreen-mode');
  }
  if (page === 'cam') {
    setCamStudioMode(sub === 'sports' ? 'sports' : 'news', false);
  }
  currentPage = page;
  currentSub = sub || '';
  drawerOpen = false;
  const url = new URL(window.location.href);
  url.searchParams.set('page', page);
  if (sub) url.searchParams.set('sub', sub);
  else url.searchParams.delete('sub');
  window.history.replaceState({}, '', url);
  render();
  window.scrollTo({ top: 0 });
}

const ctx = { navigate, toast, openModal, closeModal, openGuide: () => navigate('live', 'golive'), toggleTheme, toggleLang };

function renderOverlayMode() {
  document.body.classList.add('overlay-mode');
  bindStudioRtcSignals();
  const sport = params.get('sport') || store.state.activeSport || 'football';
  const transparent = mode === 'program' ? false : params.get('transparent') === '1';
  document.getElementById('root').innerHTML = `
    <div style="width:100vw;height:100vh;display:flex;align-items:center;justify-content:center;background:${transparent ? 'transparent' : '#000'};">
      ${renderSportsOverlayMarkup(store.state, { sport, transparent })}
    </div>`;
}

function renderScorerMode() {
  const sport = params.get('sport') || store.state.activeSport || 'football';
  if (store.state.activeSport !== sport && store.state.matches[sport]) store.state.activeSport = sport;
  const s = store.state;
  const m = s.matches[sport];
  const root = document.getElementById('root');
  root.innerHTML = `
    <div class="scorer-shell stack">
      <div class="row-between">
        <div class="logo-pill sm"><img src="${s.brand.logoDataUrl || '/assets/coloman-logo-trim.png'}" alt="চলমান খবর" /></div>
        <span class="chip chip-green">● সিঙ্ক চালু</span>
      </div>
      <div class="card">
        <div style="font-size:12px;color:var(--text-muted);">${m.tournament}</div>
        <div style="font-size:20px;font-weight:900;margin-top:2px;">
          ${sport === 'football' ? `${m.home.short} ${m.home.score} – ${m.away.score} ${m.away.short}` : sport === 'cricket' ? `${m.home.short}: ${m.home.runs}/${m.home.wickets}` : `${m.home.short} ${m.home.points} – ${m.away.points} ${m.away.short}`}
        </div>
      </div>
      <div class="card stack" id="remote-scorer-box">${renderScorerControlsHtml(sport, m)}</div>
      <div class="row">
        <button class="btn btn-sm btn-gold" id="rs-replay">◀◀ রিপ্লে</button>
        <a class="btn btn-sm btn-ghost" href="/">হোম</a>
      </div>
    </div>
  `;
  bindScorerControls(root.querySelector('#remote-scorer-box'), ctx, sport);
  root.querySelector('#rs-replay').addEventListener('click', () => {
    store.triggerOverlayEvent({ type: 'replay', title: 'REPLAY', sub: s.brand.nameBn, duration: 3800 });
  });
}

function renderAppShell() {
  const s = store.state;
  const b = s.brand;
  const root = document.getElementById('root');

  // Dedicated Full-Screen Journal Cam view (ZERO topbar / sidebar!)
  if (currentPage === 'cam') {
    renderCamStudio(root, ctx);
    return;
  }

  document.body.classList.remove('fullscreen-mode');
  const titles = {
    home: '',
    studio: 'ফটোকার্ড ও স্টুডিও',
    sports: 'স্পোর্টস কন্ট্রোল',
    live: 'Facebook / YouTube লাইভ',
    desk: 'নিউজ তালিকা',
    epaper: 'ই-পেপার',
    brand: 'ব্র্যান্ড ও সেটিংস'
  };

  root.innerHTML = `
    <div class="simple-shell">
      <header class="simple-topbar">
        <div class="simple-topbar-left">
          ${currentPage !== 'home'
            ? `<button class="icon-btn" id="st-back">←</button><div class="simple-topbar-title">${titles[currentPage] || b.nameBn}</div>`
            : `<div class="logo-pill sm"><img src="${b.logoDataUrl || '/assets/coloman-logo-trim.png'}" alt="চলমান খবর" /></div>`
          }
        </div>
        <div class="simple-topbar-right">
          <button class="icon-btn" id="st-theme" title="রং">${s.theme === 'dark' ? '☀️' : '🌙'}</button>
          <button class="icon-btn" id="st-menu" title="মেনু">☰</button>
        </div>
      </header>

      <main class="simple-main" id="page-content"></main>

      ${drawerOpen ? `
        <div class="drawer-bg" id="st-drawer-bg">
          <div class="drawer">
            <div class="row-between" style="padding:4px 8px 12px;border-bottom:1px solid var(--border);margin-bottom:6px;">
              <div class="logo-pill sm"><img src="${b.logoDataUrl || '/assets/coloman-logo-trim.png'}" alt="চলমান খবর" /></div>
              <button class="icon-btn" id="st-drawer-close">✕</button>
            </div>
            <button class="drawer-item" data-dnav="home">🏠 হোম</button>
            <button class="drawer-item" data-dnav="cam:news">🔴 লাইভ ক্যামেরা</button>
            <button class="drawer-item" data-dnav="cam:sports">⚽ খেলা লাইভ</button>
            <button class="drawer-item" data-dnav="studio:photocard">🖼️ ফটোকার্ড</button>
            <button class="drawer-item" data-dnav="sports:fixture">⚔️ ফিক্সচার পোস্টার</button>
            <button class="drawer-item" data-dnav="studio:daily">🌅 দৈনিক কার্ড</button>
            <button class="drawer-item" data-dnav="studio:video">🎬 ভিডিও রিল</button>
            <button class="drawer-item" data-dnav="sports:camera">📷 ৮ ক্যামেরা QR</button>
            <button class="drawer-item" data-dnav="live:golive">📡 FB / YT লাইভ সেটআপ</button>
            <button class="drawer-item" data-dnav="desk">📰 নিউজ তালিকা</button>
            <button class="drawer-item" data-dnav="epaper">🗞️ ই-পেপার</button>
            <button class="drawer-item" data-dnav="brand">⚙️ ব্র্যান্ড ও সেটিংস</button>
          </div>
        </div>
      ` : ''}
    </div>
  `;

  root.querySelector('#st-back')?.addEventListener('click', () => navigate('home'));
  root.querySelector('#st-theme').addEventListener('click', toggleTheme);
  root.querySelector('#st-menu').addEventListener('click', () => { drawerOpen = true; renderAppShell(); });
  root.querySelector('#st-drawer-close')?.addEventListener('click', () => { drawerOpen = false; renderAppShell(); });
  root.querySelector('#st-drawer-bg')?.addEventListener('click', (e) => {
    if (e.target.id === 'st-drawer-bg') { drawerOpen = false; renderAppShell(); }
  });
  root.querySelectorAll('[data-dnav]').forEach((el) => {
    el.addEventListener('click', () => {
      const [pg, sub] = el.dataset.dnav.split(':');
      navigate(pg, sub || '');
    });
  });

  const content = root.querySelector('#page-content');
  if (currentPage === 'home') renderHome(content, ctx);
  else if (currentPage === 'studio') renderStudio(content, ctx, currentSub);
  else if (currentPage === 'sports') renderSports(content, ctx, currentSub);
  else if (currentPage === 'live') renderLive(content, ctx, currentSub);
  else if (currentPage === 'desk') renderDesk(content, ctx);
  else if (currentPage === 'epaper') renderEpaper(content, ctx);
  else if (currentPage === 'brand') renderBrand(content, ctx);
  else renderHome(content, ctx);
}

let cameraMounted = false;
function render() {
  applyThemeAndBrand();
  if (mode === 'camera') {
    if (!cameraMounted) {
      cameraMounted = true;
      renderPhoneCameraMode(document.getElementById('root'), Number(params.get('cam') || 1), toast);
    }
    return;
  }
  if (mode === 'overlay' || mode === 'program') renderOverlayMode();
  else if (mode === 'scorer') renderScorerMode();
  else renderAppShell();
}

store.subscribe((_, meta) => {
  if (mode === 'camera') return;
  if (meta?.bannerOnly && (mode === 'overlay' || mode === 'program')) {
    renderOverlayMode();
    return;
  }
  const active = document.activeElement;
  const typing = active && ['INPUT', 'TEXTAREA', 'SELECT'].includes(active.tagName);
  if (typing && meta?.local === false && !meta?.syncChange) return;
  if (typing && document.getElementById('modal-root')?.innerHTML) return;
  render();
});

setInterval(() => {
  const bn = store.state.overlayBanner;
  if (bn && bn.expiresAt && bn.expiresAt <= Date.now()) {
    store.state.overlayBanner = null;
    if (mode === 'overlay' || mode === 'program' || currentPage === 'sports' || currentPage === 'cam') render();
  }
}, 500);

if ('serviceWorker' in navigator && location.hostname !== '') {
  navigator.serviceWorker.register('/sw.js').catch(() => undefined);
}

render();
