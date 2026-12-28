import { store, TEAM_COLOR_PRESETS } from '../state.js';
import { toBn } from '../i18n.js';
import { drawQrToCanvas } from '../qr.js';
import { renderSportsPoster, renderFixturePoster, downloadCanvasPng } from '../canvas-utils.js';

let clockTimer = null;
const remoteStreams = new Map(); // camNum -> MediaStream
const studioPcs = new Map(); // camNum -> RTCPeerConnection
let rtcBound = false;

let fixtureDraft = {
  tournament: 'পূর্ব সন্দ্বীপ স্পোর্টিং ক্লাব ফুটসাল টুর্নামেন্ট–২০২৬',
  title: 'সেমিফাইনাল ১',
  sport: 'ফুটসাল ফুটবল',
  home: 'পূর্ব সন্দ্বীপ একাদশ',
  away: 'রহমতপুর ইউনাইটেড',
  homeColor: '#DC2626',
  awayColor: '#16A34A',
  date: '২৯ ডিসেম্বর ২০২৬',
  time: 'বিকাল ৪:০০',
  venue: 'পূর্ব সন্দ্বীপ মাঠ'
};

export function formatClock(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function attachStreamToVideo(el, stream) {
  if (!el || !stream) return;
  if (el.srcObject !== stream) {
    el.srcObject = stream;
    el.play().catch(() => undefined);
  }
}

export function bindStudioRtcSignals() {
  if (rtcBound) return;
  rtcBound = true;
  store.onSignal(async (msg) => {
    if (msg.type === 'camera-ready' && msg.fromCam) {
      store.sendSignal({ type: 'request-offer', cam: msg.fromCam });
    } else if (msg.type === 'offer' && msg.fromCam && msg.targetPeerId === store.clientId) {
      const cam = Number(msg.fromCam);
      let pc = studioPcs.get(cam);
      if (pc) pc.close();
      pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
      studioPcs.set(cam, pc);
      pc.ontrack = (ev) => {
        const stream = ev.streams?.[0];
        if (!stream) return;
        remoteStreams.set(cam, stream);
        document.querySelectorAll(`[data-cam-video="${cam}"]`).forEach((v) => attachStreamToVideo(v, stream));
        if (Number(store.state.activeCam) === cam) {
          document.querySelectorAll('[data-program-video]').forEach((v) => attachStreamToVideo(v, stream));
        }
      };
      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          store.sendSignal({ type: 'ice-to-cam', toCam: cam, candidate: ev.candidate });
        }
      };
      await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      store.sendSignal({ type: 'answer', toCam: cam, sdp: answer });
    } else if (msg.type === 'ice' && msg.fromCam && msg.targetPeerId === store.clientId) {
      const pc = studioPcs.get(Number(msg.fromCam));
      if (pc && msg.candidate) await pc.addIceCandidate(new RTCIceCandidate(msg.candidate)).catch(() => undefined);
    }
  });
}

export function renderSportsOverlayMarkup(state, opts = {}) {
  const sport = opts.sport || state.activeSport || 'football';
  const transparent = Boolean(opts.transparent);
  const m = state.matches[sport];
  const banner = state.overlayBanner && state.overlayBanner.expiresAt > Date.now() ? state.overlayBanner : null;
  const fullCard = state.overlayFullCard;
  const activeCam = Number(state.activeCam || 1);
  const hasStream = remoteStreams.has(activeCam);
  const b = state.brand;
  const hc = m.home.color || '#DC2626';
  const ac = m.away.color || '#2563EB';

  let scoreHtml = '';
  if (sport === 'football') {
    const hY = m.stats?.yellow?.[0] || 0;
    const hR = m.stats?.red?.[0] || 0;
    const aY = m.stats?.yellow?.[1] || 0;
    const aR = m.stats?.red?.[1] || 0;
    scoreHtml = `
      <div class="ov-top-right">
        <div class="tv-fb-bug">
          <div class="tv-fb-half">${m.half === '২য় অর্ধ' ? '2ND' : '1ST'}</div>
          <div class="tv-fb-team">
            <span class="tv-fb-swatch" style="background:${hc};"></span>
            <span>${m.home.short}</span>
            <span class="tv-fb-cards">
              ${hY ? `<span class="mini-card y" title="${hY}"></span>` : ''}
              ${hR ? `<span class="mini-card r" title="${hR}"></span>` : ''}
            </span>
          </div>
          <div class="tv-fb-score-box">${m.home.score} <span style="opacity:0.35;font-size:13px;">–</span> ${m.away.score}</div>
          <div class="tv-fb-team">
            <span class="tv-fb-cards">
              ${aY ? `<span class="mini-card y" title="${aY}"></span>` : ''}
              ${aR ? `<span class="mini-card r" title="${aR}"></span>` : ''}
            </span>
            <span>${m.away.short}</span>
            <span class="tv-fb-swatch" style="background:${ac};"></span>
          </div>
          <div class="tv-fb-clock">${formatClock(m.seconds)}</div>
        </div>
        <span style="font-size:10px;font-weight:800;color:rgba(255,255,255,0.75);letter-spacing:0.06em;text-shadow:0 1px 4px #000;">CAM ${activeCam}</span>
      </div>
    `;
  } else if (sport === 'cricket') {
    const batSide = m.batting || 'home';
    const bat = m[batSide];
    const ov = `${Math.floor(bat.balls / 6)}.${bat.balls % 6}`;
    const rr = bat.balls > 0 ? ((bat.runs / bat.balls) * 6).toFixed(2) : '0.00';
    const b1 = m.batters?.[0] || { name: 'ব্যাটার ১', runs: 0, balls: 0 };
    const b2 = m.batters?.[1] || { name: 'ব্যাটার ২', runs: 0, balls: 0 };
    scoreHtml = `
      <div class="tv-cr-bar">
        <div class="tv-cr-team-block" style="background:linear-gradient(135deg, ${bat.color || hc}, #0F172A);">
          <span class="tv-cr-tname">${bat.short}</span>
          <span class="tv-cr-score">${bat.runs}/${bat.wickets}</span>
          <span class="tv-cr-overs">ওভার ${ov}/${m.maxOvers} • CRR ${rr}</span>
        </div>
        <div class="tv-cr-batters">
          <div class="tv-cr-brow strike"><span>▸ ${b1.name}</span><span>${b1.runs} (${b1.balls})</span></div>
          <div class="tv-cr-brow"><span>${b2.name}</span><span>${b2.runs} (${b2.balls})</span></div>
        </div>
        <div class="tv-cr-right">
          <div>
            <div style="font-weight:800;font-size:12px;">${m.bowler?.name || 'বোলার'}</div>
            <div style="font-size:11px;color:#94A3B8;font-weight:700;">${m.bowler?.wickets || 0}-${m.bowler?.runs || 0} (${m.bowler?.overs || '0.0'})</div>
          </div>
          <div class="tv-cr-balls">
            ${(m.recentBalls || []).slice(-6).map((ball) => {
              const cls = ball === '4' ? 'b4' : ball === '6' ? 'b6' : ball === 'W' ? 'bW' : '';
              return `<span class="tv-ball ${cls}">${ball}</span>`;
            }).join('')}
          </div>
        </div>
      </div>
    `;
  } else {
    // Badminton (BWF World Tour style) & Volleyball (VNL / FIVB style)
    const label = sport === 'badminton' ? 'BADMINTON LIVE' : 'VOLLEYBALL LIVE';
    const hPrev = m.home.prevSets || [];
    const aPrev = m.away.prevSets || [];
    const setCols = Math.max(hPrev.length, aPrev.length);
    scoreHtml = `
      <div class="ov-top-right">
        <div class="tv-stack-bug">
          <div class="tv-stack-hdr"><span>${label}</span><span>SETS</span></div>
          <div class="tv-stack-row">
            <span class="tv-stack-stripe" style="background:${hc};"></span>
            <span class="tv-stack-name">${m.server === 'home' ? '<span class="tv-serve-dot"></span>' : ''}${m.home.short}</span>
            ${Array.from({ length: setCols }, (_, i) => `<span class="tv-set-box">${hPrev[i] ?? '-'}</span>`).join('')}
            <span class="tv-set-box" style="background:rgba(250,204,21,0.16);color:#FACC15;">${m.home.sets}</span>
            <span class="tv-pt-box">${m.home.points}</span>
          </div>
          <div class="tv-stack-row">
            <span class="tv-stack-stripe" style="background:${ac};"></span>
            <span class="tv-stack-name">${m.server === 'away' ? '<span class="tv-serve-dot"></span>' : ''}${m.away.short}</span>
            ${Array.from({ length: setCols }, (_, i) => `<span class="tv-set-box">${aPrev[i] ?? '-'}</span>`).join('')}
            <span class="tv-set-box" style="background:rgba(250,204,21,0.16);color:#FACC15;">${m.away.sets}</span>
            <span class="tv-pt-box">${m.away.points}</span>
          </div>
        </div>
      </div>
    `;
  }

  // Animated broadcast FX overlay (Goal, Six, Four, Wicket, Yellow/Red card, Replay wipe, Point)
  let fxHtml = '';
  if (banner) {
    if (banner.type === 'replay') {
      fxHtml = `
        <div class="tv-replay-wipe">
          <div class="tv-replay-beam"></div>
          <div class="tv-replay-badge">◀◀ REPLAY • ${banner.sub || 'SLOW MOTION'}</div>
        </div>
      `;
    } else {
      const cardIcon = banner.type === 'yellow' || banner.type === 'red' ? `<span class="tv-card-flip ${banner.type}"></span>` : '';
      const customBg = banner.color ? `background:linear-gradient(90deg, #090B10, ${banner.color}, #090B10);` : '';
      fxHtml = `
        <div class="tv-fx-overlay">
          <div class="tv-fx-ribbon tv-fx-${banner.type}" style="${banner.type === 'goal' || banner.type === 'point' ? customBg : ''}">
            <div class="tv-fx-big">${cardIcon}${banner.title}</div>
            ${banner.sub ? `<div class="tv-fx-sub">${banner.sub}</div>` : ''}
          </div>
        </div>
      `;
    }
  }

  let fullCardHtml = '';
  if (fullCard === 'stats' && sport === 'football') {
    const rows = [
      ['বল দখল', m.stats.possession[0], m.stats.possession[1], '%'],
      ['মোট শট', m.stats.shots[0], m.stats.shots[1], ''],
      ['গোলে শট', m.stats.onTarget[0], m.stats.onTarget[1], ''],
      ['কর্নার', m.stats.corners[0], m.stats.corners[1], ''],
      ['ফাউল', m.stats.fouls[0], m.stats.fouls[1], ''],
      ['হলুদ কার্ড', m.stats.yellow[0], m.stats.yellow[1], '']
    ];
    fullCardHtml = `
      <div class="ov-fullcard">
        <div style="text-align:center;margin-bottom:8px;">
          <div style="font-size:11.5px;color:#FACC15;font-weight:800;">${m.tournament}</div>
          <div style="font-size:21px;font-weight:900;">${m.home.short} ${m.home.score} – ${m.away.score} ${m.away.short}</div>
        </div>
        ${rows.map(([label, lv, rv, suf]) => {
          const sum = (lv + rv) || 1;
          return `
            <div class="ov-stats-row">
              <span style="text-align:left;color:${hc};">${lv}${suf}</span>
              <div>
                <div style="text-align:center;font-size:11px;color:#CBD5E1;margin-bottom:3px;">${label}</div>
                <div class="ov-stat-bar">
                  <div style="background:${hc};height:100%;width:${(lv / sum) * 100}%"></div>
                  <div style="background:${ac};height:100%;width:${(rv / sum) * 100}%"></div>
                </div>
              </div>
              <span style="text-align:right;color:${ac};">${rv}${suf}</span>
            </div>
          `;
        }).join('')}
      </div>
    `;
  } else if (fullCard === 'scorecard' && sport === 'cricket') {
    fullCardHtml = `
      <div class="ov-fullcard">
        <div style="text-align:center;margin-bottom:8px;">
          <div style="font-size:11.5px;color:#FACC15;font-weight:800;">ব্যাটিং স্কোরকার্ড • ${m.home.name}</div>
          <div style="font-size:22px;font-weight:900;">${m.home.runs}/${m.home.wickets} (${Math.floor(m.home.balls / 6)}.${m.home.balls % 6} ওভার)</div>
        </div>
        <table class="data-table" style="color:#FFF;">
          <thead><tr><th>ব্যাটার</th><th>রান</th><th>বল</th><th>৪</th><th>৬</th><th>SR</th></tr></thead>
          <tbody>
            ${m.batters.map((bt) => `
              <tr>
                <td>${bt.name}</td><td><strong>${bt.runs}</strong></td><td>${bt.balls}</td>
                <td>${bt.fours}</td><td>${bt.sixes}</td><td>${bt.balls ? ((bt.runs / bt.balls) * 100).toFixed(0) : 0}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  } else if (fullCard === 'summary') {
    fullCardHtml = `
      <div class="ov-fullcard" style="justify-content:center;align-items:center;text-align:center;">
        <div style="color:#FACC15;font-weight:800;font-size:12.5px;margin-bottom:6px;">${m.tournament}</div>
        <div style="font-size:24px;font-weight:900;margin-bottom:8px;">ম্যাচ সামারি</div>
        ${sport === 'football'
          ? `<div style="font-size:36px;font-weight:900;"><span style="color:${hc}">${m.home.short}</span> ${m.home.score} – ${m.away.score} <span style="color:${ac}">${m.away.short}</span></div>`
          : sport === 'cricket'
            ? `<div style="font-size:36px;font-weight:900;color:#FACC15;">${m.home.short}: ${m.home.runs}/${m.home.wickets}</div>`
            : `<div style="font-size:36px;font-weight:900;">${m.home.short} ${m.home.points} – ${m.away.points} ${m.away.short}</div>`
        }
        <div style="font-size:12.5px;color:#94A3B8;margin-top:8px;">${b.nameBn} ${b.locationTag}</div>
      </div>
    `;
  }

  return `
    <div class="broadcast-stage ${transparent ? 'transparent' : ''}">
      ${hasStream ? `<video class="broadcast-video" data-program-video="${activeCam}" autoplay playsinline muted></video>` : (transparent ? '' : '<div class="pitch-lines"></div>')}
      <div class="ov-top-left">
        <div class="logo-pill sm">
          <img src="${b.logoDataUrl || '/assets/coloman-logo-trim.png'}" alt="চলমান খবর" />
        </div>
        <span class="tv-live-tag">LIVE</span>
      </div>
      ${scoreHtml}
      ${fxHtml}
      ${fullCardHtml}
    </div>
  `;
}

function hydrateProgramVideos(root) {
  const activeCam = Number(store.state.activeCam || 1);
  const stream = remoteStreams.get(activeCam);
  if (stream) {
    root.querySelectorAll('[data-program-video]').forEach((v) => attachStreamToVideo(v, stream));
  }
  root.querySelectorAll('[data-cam-video]').forEach((v) => {
    const cam = Number(v.dataset.camVideo);
    if (remoteStreams.has(cam)) attachStreamToVideo(v, remoteStreams.get(cam));
  });
}

function ensureClockLoop() {
  if (clockTimer) clearInterval(clockTimer);
  clockTimer = setInterval(() => {
    const fb = store.state.matches.football;
    if (fb && fb.running) {
      store.update((s) => { s.matches.football.seconds += 1; });
    }
  }, 1000);
}

export function renderSports(container, ctx, activeSub = 'score') {
  ensureClockLoop();
  bindStudioRtcSignals();
  const s = store.state;
  const sport = s.activeSport || 'football';
  const sub = ['score', 'camera', 'overlay', 'tournament', 'fixture', 'poster'].includes(activeSub) ? activeSub : 'score';

  container.innerHTML = `
    <div class="row-between" style="margin-bottom:10px;">
      <div class="row">
        ${[
          ['football', '⚽ ফুটবল / ফুটসাল'],
          ['cricket', '🏏 ক্রিকেট'],
          ['badminton', '🏸 ব্যাডমিন্টন'],
          ['volleyball', '🏐 ভলিবল']
        ].map(([id, lbl]) => `
          <button class="btn ${sport === id ? 'btn-primary' : ''}" data-sport="${id}">${lbl}</button>
        `).join('')}
      </div>
      <div class="row">
        <button class="btn btn-sm" id="sp-open-scorer">📱 রিমোট স্কোরার</button>
        <button class="btn btn-sm btn-blue" id="sp-open-obs">🖥️ OBS ওভারলে</button>
      </div>
    </div>

    <div class="subtabs">
      <button class="subtab ${sub === 'score' ? 'active' : ''}" data-sub="score">🎯 স্কোর ও রং</button>
      <button class="subtab ${sub === 'camera' ? 'active' : ''}" data-sub="camera">📷 QR ক্যামেরা (৮ ক্যাম)</button>
      <button class="subtab ${sub === 'overlay' ? 'active' : ''}" data-sub="overlay">🖥️ লাইভ লিংক ও OBS</button>
      <button class="subtab ${sub === 'fixture' ? 'active' : ''}" data-sub="fixture">⚔️ ফিক্সচার গ্রাফিক্স</button>
      <button class="subtab ${sub === 'tournament' ? 'active' : ''}" data-sub="tournament">🏆 পয়েন্ট টেবিল</button>
      <button class="subtab ${sub === 'poster' ? 'active' : ''}" data-sub="poster">🖼️ ম্যাচ পোস্টার</button>
    </div>

    <div id="sports-body"></div>
  `;

  container.querySelectorAll('[data-sport]').forEach((b) => {
    b.addEventListener('click', () => {
      store.update((st) => { st.activeSport = b.dataset.sport; st.overlayFullCard = null; });
    });
  });

  container.querySelectorAll('[data-sub]').forEach((b) => {
    b.addEventListener('click', () => ctx.navigate('sports', b.dataset.sub));
  });

  const baseHost = store.httpsLanUrls?.[0] || store.lanUrls?.[0] || window.location.origin;
  container.querySelector('#sp-open-scorer').addEventListener('click', () => {
    window.open(`${window.location.origin}/?mode=scorer&sport=${sport}`, '_blank');
  });
  container.querySelector('#sp-open-obs').addEventListener('click', () => {
    window.open(`${window.location.origin}/?mode=overlay&sport=${sport}&transparent=0`, '_blank');
  });

  const body = container.querySelector('#sports-body');
  if (sub === 'score') renderScoreTab(body, ctx, sport);
  else if (sub === 'camera') renderCameraTab(body, ctx, baseHost);
  else if (sub === 'overlay') renderOverlayControlTab(body, ctx, sport, baseHost);
  else if (sub === 'fixture') renderFixtureTab(body, ctx);
  else if (sub === 'tournament') renderTournamentTab(body, ctx);
  else renderPosterTab(body, ctx, sport);

  hydrateProgramVideos(container);
}

function renderScoreTab(body, ctx, sport) {
  const s = store.state;
  const m = s.matches[sport];

  body.innerHTML = `
    <div class="studio-split">
      <div class="stack">
        <div id="sp-live-stage">${renderSportsOverlayMarkup(s, { sport })}</div>

        <div class="card">
          <div class="row-between" style="margin-bottom:10px;">
            <span style="font-size:13px;font-weight:700;">🎬 ব্রডকাস্ট অ্যানিমেশন ও ফুল-স্ক্রিন কার্ড</span>
            <button class="btn btn-sm btn-ghost" data-fullcard="">কার্ড বন্ধ</button>
          </div>
          <div class="row">
            <button class="btn btn-sm btn-gold" data-banner="replay">◀◀ স্লো রিপ্লে</button>
            <button class="btn btn-sm" data-fullcard="summary">📋 ম্যাচ সামারি</button>
            ${sport === 'football' ? `<button class="btn btn-sm" data-fullcard="stats">📊 পরিসংখ্যান টেবিল</button>` : ''}
            ${sport === 'cricket' ? `<button class="btn btn-sm" data-fullcard="scorecard">🏏 ব্যাটিং স্কোরকার্ড</button>` : ''}
          </div>
        </div>

        <div class="card stack">
          <div style="font-size:13px;font-weight:700;">🎨 দলের জার্সি রং বদলান (স্কোরবোর্ড ও অ্যানিমেশনে অটো বসবে)</div>
          <div class="grid-2">
            <div class="field">
              <label>${m.home.short} — রং</label>
              <div class="row">
                <input type="color" id="hc-pick" value="${m.home.color || '#DC2626'}" style="width:36px;height:30px;padding:0;border:none;background:none;cursor:pointer;" />
                <div class="swatch-row">
                  ${TEAM_COLOR_PRESETS.slice(0, 6).map((c) => `<button class="swatch ${m.home.color === c ? 'active' : ''}" data-tcol="home:${c}" style="background:${c};"></button>`).join('')}
                </div>
              </div>
            </div>
            <div class="field">
              <label>${m.away.short} — রং</label>
              <div class="row">
                <input type="color" id="ac-pick" value="${m.away.color || '#2563EB'}" style="width:36px;height:30px;padding:0;border:none;background:none;cursor:pointer;" />
                <div class="swatch-row">
                  ${TEAM_COLOR_PRESETS.slice(0, 6).map((c) => `<button class="swatch ${m.away.color === c ? 'active' : ''}" data-tcol="away:${c}" style="background:${c};"></button>`).join('')}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="card stack">
        <div class="row-between">
          <div>
            <h3 class="card-title">${m.tournament}</h3>
            <p class="card-sub">${m.venue || 'সন্দ্বীপ'}</p>
          </div>
          <button class="btn btn-sm btn-ghost" id="sp-edit-teams">দল এডিট</button>
        </div>

        ${renderScorerControlsHtml(sport, m)}
      </div>
    </div>
  `;

  bindScorerControls(body, ctx, sport);

  body.querySelector('#hc-pick').addEventListener('change', (e) => {
    store.update((st) => { st.matches[sport].home.color = e.target.value; });
  });
  body.querySelector('#ac-pick').addEventListener('change', (e) => {
    store.update((st) => { st.matches[sport].away.color = e.target.value; });
  });
  body.querySelectorAll('[data-tcol]').forEach((sw) => {
    sw.addEventListener('click', () => {
      const [side, col] = sw.dataset.tcol.split(':');
      store.update((st) => { st.matches[sport][side].color = col; });
    });
  });

  body.querySelectorAll('[data-fullcard]').forEach((b) => {
    b.addEventListener('click', () => {
      store.update((st) => { st.overlayFullCard = b.dataset.fullcard || null; });
    });
  });
  body.querySelector('[data-banner="replay"]')?.addEventListener('click', () => {
    store.triggerOverlayEvent({ type: 'replay', title: 'REPLAY', sub: `ক্যাম ${toBn(store.state.activeCam)}`, duration: 4000 });
  });

  body.querySelector('#sp-edit-teams').addEventListener('click', () => {
    ctx.openModal(`
      <h3 style="margin-top:0;">ম্যাচ ও দলের তথ্য এডিট</h3>
      <div class="stack">
        <div class="field"><label>টুর্নামেন্টের নাম</label><input class="input" id="ed-tour" value="${m.tournament}" /></div>
        <div class="grid-2">
          <div class="field"><label>হোম টিম</label><input class="input" id="ed-home" value="${m.home.short}" /></div>
          <div class="field"><label>অ্যাওয়ে টিম</label><input class="input" id="ed-away" value="${m.away.short}" /></div>
        </div>
        <div class="grid-2">
          <div class="field"><label>হোম রং</label><input class="input" type="color" id="ed-hc" value="${m.home.color || '#DC2626'}" style="height:42px;" /></div>
          <div class="field"><label>অ্যাওয়ে রং</label><input class="input" type="color" id="ed-ac" value="${m.away.color || '#2563EB'}" style="height:42px;" /></div>
        </div>
        <button class="btn btn-primary" id="ed-save">সেভ করুন</button>
      </div>
    `, (modalEl) => {
      modalEl.querySelector('#ed-save').addEventListener('click', () => {
        store.update((st) => {
          const tm = st.matches[sport];
          tm.tournament = modalEl.querySelector('#ed-tour').value;
          tm.home.short = modalEl.querySelector('#ed-home').value;
          tm.home.name = tm.home.short;
          tm.home.color = modalEl.querySelector('#ed-hc').value;
          tm.away.short = modalEl.querySelector('#ed-away').value;
          tm.away.name = tm.away.short;
          tm.away.color = modalEl.querySelector('#ed-ac').value;
        });
        ctx.closeModal();
        ctx.toast('দল ও রং আপডেট হয়েছে!', 'success');
      });
    });
  });
}

export function renderScorerControlsHtml(sport, m) {
  if (sport === 'football') {
    return `
      <div class="grid-2" style="background:var(--surface-2);padding:12px;border-radius:10px;border:1px solid var(--border);">
        <div>
          <div style="font-size:12px;color:var(--text-muted);">ম্যাচ ঘড়ি (${m.half})</div>
          <div style="font-size:26px;font-weight:900;font-variant-numeric:tabular-nums;">${formatClock(m.seconds)}</div>
        </div>
        <div class="row" style="justify-content:flex-end;">
          <button class="btn btn-sm ${m.running ? 'btn-gold' : 'btn-success'}" id="fb-toggle-clock">${m.running ? '⏸️ থামান' : '▶️ চালু'}</button>
          <button class="btn btn-sm" id="fb-half">অর্ধ বদল</button>
          <button class="btn btn-sm btn-ghost" id="fb-reset-clock">রিসেট</button>
        </div>
      </div>

      <div class="grid-2">
        <div class="card" style="padding:12px;border-top:4px solid ${m.home.color || '#DC2626'};">
          <div style="font-weight:800;margin-bottom:8px;">${m.home.short} (${m.home.score})</div>
          <div class="stack" style="gap:7px;">
            <button class="score-tap goal" style="background:${m.home.color || '#DC2626'};border-color:transparent;" data-fb-goal="home">⚽ +১ গোল</button>
            <div class="grid-2" style="gap:6px;">
              <button class="btn btn-sm" data-fb-stat="shots:0">+ শট</button>
              <button class="btn btn-sm" data-fb-stat="corners:0">+ কর্নার</button>
              <button class="btn btn-sm" data-fb-card="yellow:home">🟨 হলুদ</button>
              <button class="btn btn-sm" data-fb-card="red:home">🟥 লাল</button>
            </div>
          </div>
        </div>
        <div class="card" style="padding:12px;border-top:4px solid ${m.away.color || '#2563EB'};">
          <div style="font-weight:800;margin-bottom:8px;">${m.away.short} (${m.away.score})</div>
          <div class="stack" style="gap:7px;">
            <button class="score-tap goal" style="background:${m.away.color || '#2563EB'};border-color:transparent;" data-fb-goal="away">⚽ +১ গোল</button>
            <div class="grid-2" style="gap:6px;">
              <button class="btn btn-sm" data-fb-stat="shots:1">+ শট</button>
              <button class="btn btn-sm" data-fb-stat="corners:1">+ কর্নার</button>
              <button class="btn btn-sm" data-fb-card="yellow:away">🟨 হলুদ</button>
              <button class="btn btn-sm" data-fb-card="red:away">🟥 লাল</button>
            </div>
          </div>
        </div>
      </div>

      <div class="field">
        <label>গোলদাতা / কার্ড পাওয়া খেলোয়াড়ের নাম</label>
        <input class="input" id="fb-player-name" placeholder="যেমন: রিফাত হোসেন" />
      </div>

      <div class="row-between">
        <button class="btn btn-sm" id="fb-undo">↩️ Undo</button>
        <button class="btn btn-sm btn-ghost" id="fb-reset-match">নতুন ম্যাচ</button>
      </div>
    `;
  }

  if (sport === 'cricket') {
    const bat = m[m.batting || 'home'];
    return `
      <div style="background:var(--surface-2);padding:12px;border-radius:10px;border-left:5px solid ${bat.color || '#DC2626'};">
        <div class="row-between">
          <div>
            <div style="font-size:12px;color:var(--text-muted);">ব্যাটিং: ${bat.name}</div>
            <div style="font-size:28px;font-weight:900;">${bat.runs}/${bat.wickets} <span style="font-size:14px;color:var(--text-muted);">(${Math.floor(bat.balls / 6)}.${bat.balls % 6}/${m.maxOvers})</span></div>
          </div>
          <button class="btn btn-sm" id="cr-swap-bat">ইনিংস বদল</button>
        </div>
      </div>

      <div class="scorer-pad">
        <button class="score-tap" data-cr-run="0">0</button>
        <button class="score-tap" data-cr-run="1">1</button>
        <button class="score-tap" data-cr-run="2">2</button>
        <button class="score-tap" data-cr-run="3">3</button>
        <button class="score-tap four" data-cr-run="4">চার (4)</button>
        <button class="score-tap six" data-cr-run="6">ছক্কা (6)</button>
        <button class="score-tap" data-cr-extra="WD">WD</button>
        <button class="score-tap out" data-cr-wicket="1">আউট (W)</button>
      </div>

      <div class="row-between">
        <button class="btn btn-sm" id="cr-undo">↩️ Undo</button>
        <button class="btn btn-sm btn-ghost" id="cr-reset">নতুন ইনিংস</button>
      </div>
    `;
  }

  return `
    <div class="grid-2">
      <div class="card" style="padding:14px;text-align:center;border-top:4px solid ${m.home.color || '#DC2626'};">
        <div style="font-weight:800;">${m.home.short} ${m.server === 'home' ? '🟡' : ''}</div>
        <div style="font-size:40px;font-weight:900;margin:6px 0;">${m.home.points}</div>
        <button class="score-tap goal btn-block" style="background:${m.home.color || '#DC2626'};border-color:transparent;" data-pt="home">+১ পয়েন্ট</button>
        <div class="row" style="margin-top:8px;justify-content:center;">
          <button class="btn btn-sm" data-serve="home">সার্ভ</button>
          <button class="btn btn-sm" data-set="home">সেট জয় (${m.home.sets})</button>
        </div>
      </div>
      <div class="card" style="padding:14px;text-align:center;border-top:4px solid ${m.away.color || '#2563EB'};">
        <div style="font-weight:800;">${m.away.short} ${m.server === 'away' ? '🟡' : ''}</div>
        <div style="font-size:40px;font-weight:900;margin:6px 0;">${m.away.points}</div>
        <button class="score-tap goal btn-block" style="background:${m.away.color || '#2563EB'};border-color:transparent;" data-pt="away">+১ পয়েন্ট</button>
        <div class="row" style="margin-top:8px;justify-content:center;">
          <button class="btn btn-sm" data-serve="away">সার্ভ</button>
          <button class="btn btn-sm" data-set="away">সেট জয় (${m.away.sets})</button>
        </div>
      </div>
    </div>
    <button class="btn btn-sm btn-ghost" id="pt-reset">পয়েন্ট রিসেট</button>
  `;
}

export function bindScorerControls(root, ctx, sport) {
  if (sport === 'football') {
    root.querySelector('#fb-toggle-clock')?.addEventListener('click', () => {
      store.update((st) => { st.matches.football.running = !st.matches.football.running; });
    });
    root.querySelector('#fb-half')?.addEventListener('click', () => {
      store.update((st) => {
        st.matches.football.half = st.matches.football.half === '১ম অর্ধ' ? '২য় অর্ধ' : '১ম অর্ধ';
      });
    });
    root.querySelector('#fb-reset-clock')?.addEventListener('click', () => {
      store.update((st) => { st.matches.football.seconds = 0; st.matches.football.running = false; });
    });
    root.querySelectorAll('[data-fb-goal]').forEach((b) => {
      b.addEventListener('click', () => {
        const side = b.dataset.fbGoal;
        const player = root.querySelector('#fb-player-name')?.value?.trim() || 'গোল!';
        const min = Math.max(1, Math.ceil(store.state.matches.football.seconds / 60));
        store.update((st) => {
          const fm = st.matches.football;
          fm.history.push(structuredClone({ h: fm.home.score, a: fm.away.score, stats: fm.stats }));
          fm[side].score += 1;
          fm.stats.onTarget[side === 'home' ? 0 : 1] += 1;
          fm.stats.shots[side === 'home' ? 0 : 1] += 1;
          fm.events.push({ id: Date.now(), type: 'goal', team: side, player, minute: min });
          st.overlayBanner = {
            type: 'goal',
            title: 'GOAL!',
            sub: `${fm[side].short} • ${player} (${toBn(min)}')`,
            color: fm[side].color,
            expiresAt: Date.now() + 4500
          };
        });
      });
    });
    root.querySelectorAll('[data-fb-stat]').forEach((b) => {
      b.addEventListener('click', () => {
        const [statKey, idx] = b.dataset.fbStat.split(':');
        store.update((st) => { st.matches.football.stats[statKey][Number(idx)] += 1; });
      });
    });
    root.querySelectorAll('[data-fb-card]').forEach((b) => {
      b.addEventListener('click', () => {
        const [card, side] = b.dataset.fbCard.split(':');
        const player = root.querySelector('#fb-player-name')?.value?.trim() || 'খেলোয়াড়';
        const min = Math.max(1, Math.ceil(store.state.matches.football.seconds / 60));
        store.update((st) => {
          const fm = st.matches.football;
          fm.stats[card][side === 'home' ? 0 : 1] += 1;
          st.overlayBanner = {
            type: card,
            title: card === 'yellow' ? 'হলুদ কার্ড' : 'লাল কার্ড!',
            sub: `${fm[side].short} • ${player} (${toBn(min)}')`,
            expiresAt: Date.now() + 4000
          };
        });
      });
    });
    root.querySelector('#fb-undo')?.addEventListener('click', () => {
      store.update((st) => {
        const last = st.matches.football.history.pop();
        if (last) {
          st.matches.football.home.score = last.h;
          st.matches.football.away.score = last.a;
          st.matches.football.stats = last.stats;
        }
      });
    });
    root.querySelector('#fb-reset-match')?.addEventListener('click', () => {
      store.update((st) => {
        const fm = st.matches.football;
        fm.home.score = 0; fm.away.score = 0; fm.seconds = 0; fm.running = false; fm.events = []; fm.history = [];
        fm.stats = { possession: [50, 50], shots: [0, 0], onTarget: [0, 0], corners: [0, 0], fouls: [0, 0], yellow: [0, 0], red: [0, 0] };
      });
    });
  } else if (sport === 'cricket') {
    root.querySelectorAll('[data-cr-run]').forEach((b) => {
      b.addEventListener('click', () => {
        const runs = Number(b.dataset.crRun);
        store.update((st) => {
          const cm = st.matches.cricket;
          const side = cm.batting || 'home';
          cm.history.push(structuredClone({ runs: cm[side].runs, wickets: cm[side].wickets, balls: cm[side].balls, recent: cm.recentBalls, batters: cm.batters }));
          cm[side].runs += runs;
          cm[side].balls += 1;
          cm.recentBalls.push(String(runs));
          if (cm.batters[0]) {
            cm.batters[0].runs += runs;
            cm.batters[0].balls += 1;
            if (runs === 4) cm.batters[0].fours += 1;
            if (runs === 6) cm.batters[0].sixes += 1;
          }
          if (runs === 6) {
            st.overlayBanner = { type: 'six', title: 'ছক্কা! SIX', sub: `${cm[side].short} • +6 রান`, expiresAt: Date.now() + 4200 };
          } else if (runs === 4) {
            st.overlayBanner = { type: 'four', title: 'চার! FOUR', sub: `${cm[side].short} • BOUNDARY`, expiresAt: Date.now() + 3800 };
          }
        });
      });
    });
    root.querySelector('[data-cr-extra="WD"]')?.addEventListener('click', () => {
      store.update((st) => {
        const cm = st.matches.cricket;
        cm[cm.batting || 'home'].runs += 1;
        cm.recentBalls.push('WD');
      });
    });
    root.querySelector('[data-cr-wicket]')?.addEventListener('click', () => {
      store.update((st) => {
        const cm = st.matches.cricket;
        const side = cm.batting || 'home';
        cm.history.push(structuredClone({ runs: cm[side].runs, wickets: cm[side].wickets, balls: cm[side].balls, recent: cm.recentBalls, batters: cm.batters }));
        cm[side].wickets = Math.min(10, cm[side].wickets + 1);
        cm[side].balls += 1;
        cm.recentBalls.push('W');
        st.overlayBanner = { type: 'wicket', title: 'OUT! উইকেট', sub: cm[side].short, expiresAt: Date.now() + 4500 };
      });
    });
    root.querySelector('#cr-swap-bat')?.addEventListener('click', () => {
      store.update((st) => { st.matches.cricket.batting = st.matches.cricket.batting === 'home' ? 'away' : 'home'; });
    });
    root.querySelector('#cr-undo')?.addEventListener('click', () => {
      store.update((st) => {
        const cm = st.matches.cricket;
        const last = cm.history.pop();
        if (last) {
          const side = cm.batting || 'home';
          cm[side].runs = last.runs;
          cm[side].wickets = last.wickets;
          cm[side].balls = last.balls;
          cm.recentBalls = last.recent;
          cm.batters = last.batters;
        }
      });
    });
    root.querySelector('#cr-reset')?.addEventListener('click', () => {
      store.update((st) => {
        const cm = st.matches.cricket;
        const side = cm.batting || 'home';
        cm[side].runs = 0; cm[side].wickets = 0; cm[side].balls = 0; cm.recentBalls = []; cm.history = [];
      });
    });
  } else {
    root.querySelectorAll('[data-pt]').forEach((b) => {
      b.addEventListener('click', () => {
        const side = b.dataset.pt;
        store.update((st) => {
          const tm = st.matches[sport];
          tm[side].points += 1;
          tm.server = side;
          st.overlayBanner = {
            type: 'point',
            title: `POINT • ${tm[side].short}`,
            sub: `${tm.home.points} – ${tm.away.points}`,
            color: tm[side].color,
            expiresAt: Date.now() + 2600
          };
        });
      });
    });
    root.querySelectorAll('[data-serve]').forEach((b) => {
      b.addEventListener('click', () => { store.update((st) => { st.matches[sport].server = b.dataset.serve; }); });
    });
    root.querySelectorAll('[data-set]').forEach((b) => {
      b.addEventListener('click', () => {
        const side = b.dataset.set;
        store.update((st) => {
          const tm = st.matches[sport];
          if (!tm.home.prevSets) tm.home.prevSets = [];
          if (!tm.away.prevSets) tm.away.prevSets = [];
          tm.home.prevSets.push(tm.home.points);
          tm.away.prevSets.push(tm.away.points);
          tm[side].sets += 1;
          tm.home.points = 0;
          tm.away.points = 0;
          st.overlayBanner = {
            type: 'point',
            title: `SET WON!`,
            sub: `${tm[side].short}`,
            color: tm[side].color,
            expiresAt: Date.now() + 4200
          };
        });
      });
    });
    root.querySelector('#pt-reset')?.addEventListener('click', () => {
      store.update((st) => {
        const tm = st.matches[sport];
        tm.home.points = 0; tm.away.points = 0; tm.home.sets = 0; tm.away.sets = 0; tm.home.prevSets = []; tm.away.prevSets = [];
      });
    });
  }
}

function renderCameraTab(body, ctx, baseHost) {
  const s = store.state;
  const onlineMap = new Map((store.cameras || []).map((c) => [Number(c.cam), c]));

  body.innerHTML = `
    <div class="stack">
      <div class="card">
        <div class="row-between">
          <div>
            <h3 class="card-title">📷 QR কোড দিয়ে মাল্টি-ক্যামেরা যুক্ত করুন (সর্বোচ্চ ৮ ক্যাম)</h3>
            <p class="card-sub">যেকোনো ফোনে QR স্ক্যান করলেই সেই ফোনটি সরাসরি লাইভ ক্যামেরা হিসেবে এখানে যুক্ত হবে!</p>
          </div>
          <div class="row">
            <span class="chip chip-green">${store.httpsLanUrls?.length ? 'HTTPS নিরাপদ QR চালু' : 'HTTP লোকাল QR'}</span>
            <span class="chip chip-red">অন-এয়ার: ক্যাম ${toBn(s.activeCam)}</span>
            <button class="btn btn-sm btn-gold" id="cam-replay">◀◀ স্লো রিপ্লে</button>
          </div>
        </div>
        <div style="margin-top:10px;background:var(--surface-2);border:1px solid var(--border);border-radius:9px;padding:10px 12px;font-size:12.5px;color:var(--text-muted);">
          <strong>কিভাবে কাজ করে:</strong> ১) একই Wi-Fi-তে ফোন থেকে QR স্ক্যান করুন (অথবা টেস্ট করতে নিচের <strong>"ট্যাবে টেস্ট খুলুন"</strong> চাপুন)। ২) ফোন সংযুক্ত হলে এখানে সবুজ <strong>● সংযুক্ত</strong> দেখাবে ও লাইভ ভিডিও আসবে। ৩) <strong>"ON AIR করুন"</strong> চাপলেই মূল স্ক্রিন/OBS-এ সেই ক্যামেরা চলে যাবে!
        </div>
      </div>

      <div class="cam-slot-grid">
        ${Array.from({ length: 8 }, (_, i) => i + 1).map((n) => {
          const isOnline = onlineMap.has(n) || remoteStreams.has(n);
          const isActive = Number(s.activeCam) === n;
          const url = `${baseHost}/?mode=camera&cam=${n}`;
          return `
            <div class="cam-slot-card ${isOnline ? 'online' : ''} ${isActive ? 'active' : ''}">
              <div class="row-between">
                <strong style="font-size:13.5px;">ক্যাম ${toBn(n)}</strong>
                <span class="chip ${isActive ? 'chip-red' : isOnline ? 'chip-green' : ''}">
                  ${isActive ? '● ON AIR' : isOnline ? '● সংযুক্ত' : 'অফলাইন'}
                </span>
              </div>
              ${remoteStreams.has(n)
                ? `<video class="cam-slot-video" data-cam-video="${n}" autoplay playsinline muted></video>`
                : `<div class="cam-slot-qr"><canvas id="cam-qr-${n}"></canvas></div>`
              }
              <div style="font-size:10.5px;color:var(--text-muted);text-align:center;word-break:break-all;">${url}</div>
              <div class="row" style="justify-content:center;gap:6px;">
                <button class="btn btn-sm ${isActive ? 'btn-primary' : 'btn-success'}" data-cut-cam="${n}">${isActive ? 'চালু আছে' : 'ON AIR করুন'}</button>
                <a class="btn btn-sm btn-ghost" href="/?mode=camera&cam=${n}" target="_blank">ট্যাবে টেস্ট</a>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;

  for (let n = 1; n <= 8; n++) {
    const cv = body.querySelector(`#cam-qr-${n}`);
    if (cv) drawQrToCanvas(cv, `${baseHost}/?mode=camera&cam=${n}`, { pixelSize: 120, quiet: 2 });
  }

  body.querySelectorAll('[data-cut-cam]').forEach((b) => {
    b.addEventListener('click', () => {
      const cam = Number(b.dataset.cutCam);
      store.update((st) => { st.activeCam = cam; });
      ctx.toast(`ক্যাম ${toBn(cam)} অন-এয়ারে গেছে!`, 'success');
    });
  });

  body.querySelector('#cam-replay').addEventListener('click', () => {
    store.triggerOverlayEvent({ type: 'replay', title: 'REPLAY', sub: `ক্যাম ${toBn(store.state.activeCam)}`, duration: 4000 });
  });
}

function renderOverlayControlTab(body, ctx, sport, baseHost) {
  const scorerUrl = `${baseHost}/?mode=scorer&sport=${sport}`;
  const obsUrl = `${window.location.origin}/?mode=overlay&sport=${sport}&transparent=1`;
  body.innerHTML = `
    <div class="grid-2">
      <div class="card stack">
        <h3 class="card-title">📱 রিমোট স্কোরার QR (অন্য ফোনের জন্য)</h3>
        <p class="card-sub">স্কোর আপডেট করার দায়িত্ব অন্য কাউকে দিন — শুধু QR স্ক্যান করলেই হবে</p>
        <div style="background:#FFF;padding:12px;border-radius:10px;width:fit-content;margin:4px auto;">
          <canvas id="scorer-qr"></canvas>
        </div>
        <input class="input" readonly value="${scorerUrl}" />
        <div class="row">
          <button class="btn btn-primary" id="copy-scorer">লিংক কপি</button>
          <a class="btn" href="/?mode=scorer&sport=${sport}" target="_blank">নতুন ট্যাবে খুলুন</a>
        </div>
      </div>

      <div class="card stack">
        <h3 class="card-title">🖥️ OBS Studio / vMix লাইভ ওভারলে</h3>
        <p class="card-sub">Facebook ও YouTube-এ প্রো টিভির মতো লাইভ দেখাতে নিচের লিংক ব্যবহার করুন</p>
        <input class="input" readonly value="${obsUrl}" />
        <div class="row">
          <button class="btn btn-blue" id="copy-obs">OBS লিংক কপি</button>
          <a class="btn btn-primary" href="/api/obs-scene?sport=${sport}" download="ColomanKhabar-OBS-Scenes.json">⬇️ OBS Preset (.json)</a>
          <a class="btn" href="/?mode=overlay&sport=${sport}&transparent=0" target="_blank">প্রিভিউ দেখুন</a>
        </div>
        <div style="background:var(--surface-2);padding:12px;border-radius:10px;font-size:12.5px;color:var(--text-muted);line-height:1.65;">
          <strong>৩ ধাপে Facebook / YouTube লাইভ:</strong><br/>
          ১) পিসিতে ফ্রি <strong>OBS Studio</strong> খুলে <strong>+ Browser</strong> সোর্স যোগ করুন।<br/>
          ২) উপরের <code>transparent=1</code> লিংক বসান (Width <code>1280</code>, Height <code>720</code>)।<br/>
          ৩) নিচে আপনার ক্যামেরা/ভিডিও রাখুন → OBS Settings → Stream → Facebook Live Stream Key দিয়ে <strong>Start Streaming</strong>!
        </div>
      </div>
    </div>
  `;
  drawQrToCanvas(body.querySelector('#scorer-qr'), scorerUrl, { pixelSize: 180 });
  body.querySelector('#copy-scorer').addEventListener('click', () => {
    navigator.clipboard.writeText(scorerUrl).then(() => ctx.toast('স্কোরার লিংক কপি হয়েছে!', 'success'));
  });
  body.querySelector('#copy-obs').addEventListener('click', () => {
    navigator.clipboard.writeText(obsUrl).then(() => ctx.toast('OBS লিংক কপি হয়েছে!', 'success'));
  });
}

function renderFixtureTab(body, ctx) {
  body.innerHTML = `
    <div class="studio-split">
      <div class="card stack">
        <h3 class="card-title">⚔️ ম্যাচ ফিক্সচার গ্রাফিক্স (VS পোস্টার)</h3>
        <p class="card-sub">দুই দলের নিজস্ব জার্সি রং দিয়ে সরাসরি প্রো-লেভেল VS ফিক্সচার পোস্টার PNG ডাউনলোড করুন</p>
        <div class="field"><label>টুর্নামেন্টের নাম</label><input class="input" id="fx-tour" value="${fixtureDraft.tournament}" /></div>
        <div class="grid-2">
          <div class="field"><label>ম্যাচ রাউন্ড / শিরোনাম</label><input class="input" id="fx-title" value="${fixtureDraft.title}" /></div>
          <div class="field"><label>খেলার ধরন</label><input class="input" id="fx-sport" value="${fixtureDraft.sport}" /></div>
        </div>
        <div class="grid-2">
          <div class="field">
            <label>১ম দল ও রং</label>
            <input class="input" id="fx-home" value="${fixtureDraft.home}" />
            <input type="color" id="fx-hc" value="${fixtureDraft.homeColor}" style="width:100%;height:34px;margin-top:4px;border:none;background:none;cursor:pointer;" />
          </div>
          <div class="field">
            <label>২য় দল ও রং</label>
            <input class="input" id="fx-away" value="${fixtureDraft.away}" />
            <input type="color" id="fx-ac" value="${fixtureDraft.awayColor}" style="width:100%;height:34px;margin-top:4px;border:none;background:none;cursor:pointer;" />
          </div>
        </div>
        <div class="grid-3">
          <div class="field"><label>তারিখ</label><input class="input" id="fx-date" value="${fixtureDraft.date}" /></div>
          <div class="field"><label>সময়</label><input class="input" id="fx-time" value="${fixtureDraft.time}" /></div>
          <div class="field"><label>ভেন্যু</label><input class="input" id="fx-venue" value="${fixtureDraft.venue}" /></div>
        </div>
        <div class="row">
          <button class="btn btn-primary btn-lg" id="fx-download">⬇️ ফিক্সচার PNG ডাউনলোড</button>
          <button class="btn" id="fx-save">ফিক্সচার তালিকায় রাখুন</button>
        </div>
      </div>

      <div class="card studio-preview-sticky">
        <div class="row-between" style="margin-bottom:10px;">
          <span class="card-title">VS পোস্টার প্রিভিউ</span>
          <span class="chip chip-gold">1080×1080 HD</span>
        </div>
        <div class="canvas-stage"><canvas id="fx-canvas"></canvas></div>
      </div>
    </div>
  `;

  const cv = body.querySelector('#fx-canvas');
  const redraw = () => renderFixturePoster(cv, fixtureDraft, store.state.brand);
  redraw();

  const bind = (id, key) => {
    body.querySelector(id).addEventListener('input', (e) => {
      fixtureDraft[key] = e.target.value;
      redraw();
    });
  };
  bind('#fx-tour', 'tournament');
  bind('#fx-title', 'title');
  bind('#fx-sport', 'sport');
  bind('#fx-home', 'home');
  bind('#fx-away', 'away');
  bind('#fx-hc', 'homeColor');
  bind('#fx-ac', 'awayColor');
  bind('#fx-date', 'date');
  bind('#fx-time', 'time');
  bind('#fx-venue', 'venue');

  body.querySelector('#fx-download').addEventListener('click', () => {
    downloadCanvasPng(cv, `coloman-fixture-${Date.now()}.png`);
    ctx.toast('ফিক্সচার পোস্টার ডাউনলোড হয়েছে!', 'success');
  });

  body.querySelector('#fx-save').addEventListener('click', () => {
    store.update((st) => {
      st.tournament.fixtures.unshift({
        id: `f_${Date.now()}`,
        title: fixtureDraft.title,
        home: fixtureDraft.home,
        away: fixtureDraft.away,
        homeColor: fixtureDraft.homeColor,
        awayColor: fixtureDraft.awayColor,
        date: fixtureDraft.date,
        time: fixtureDraft.time,
        venue: fixtureDraft.venue,
        status: 'আসন্ন',
        sport: fixtureDraft.sport
      });
    }, { render: false });
    ctx.toast('ফিক্সচার তালিকায় যোগ হয়েছে!', 'success');
  });
}

function renderTournamentTab(body, ctx) {
  const tr = store.state.tournament;
  const sorted = [...tr.teams].sort((a, b) => ((b.w * 3 + b.d) - (a.w * 3 + a.d)) || ((b.gf - b.ga) - (a.gf - a.ga)));
  body.innerHTML = `
    <div class="stack">
      <div class="card">
        <div class="row-between" style="margin-bottom:10px;">
          <div>
            <h3 class="card-title">🏆 ${tr.name}</h3>
            <p class="card-sub">স্বয়ংক্রিয় পয়েন্ট টেবিল</p>
          </div>
          <button class="btn btn-sm btn-primary" id="tr-add-team">+ দল যোগ করুন</button>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>ক্রম</th><th>দল</th><th>ম্যাচ</th><th>জয়</th><th>ড্র</th><th>হার</th><th>GD</th><th>পয়েন্ট</th></tr></thead>
            <tbody>
              ${sorted.map((tm, i) => `
                <tr>
                  <td>${toBn(i + 1)}</td>
                  <td><span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${tm.color || '#DC2626'};margin-right:6px;"></span><strong>${tm.name}</strong></td>
                  <td>${toBn(tm.p)}</td><td>${toBn(tm.w)}</td><td>${toBn(tm.d)}</td><td>${toBn(tm.l)}</td>
                  <td>${toBn(tm.gf - tm.ga)}</td>
                  <td><strong style="color:var(--accent-gold);">${toBn(tm.w * 3 + tm.d)}</strong></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="row-between" style="margin-bottom:10px;">
          <h3 class="card-title">📅 ফিক্সচার তালিকা (ক্লিক করে গ্রাফিক্স বানান)</h3>
          <button class="btn btn-sm" id="tr-go-fx">+ নতুন VS পোস্টার</button>
        </div>
        <div class="stack">
          ${tr.fixtures.map((f) => `
            <div class="news-item">
              <div class="news-item-body">
                <div class="row" style="gap:6px;">
                  <span class="chip chip-blue">${f.status}</span>
                  <span class="chip">${f.sport || 'ম্যাচ'}</span>
                </div>
                <div class="news-item-title">${f.title}: ${f.home || ''} বনাম ${f.away || ''}</div>
                <p class="news-item-desc">${f.date} • ${f.time || ''} • ${f.venue}</p>
              </div>
              <button class="btn btn-sm btn-primary" data-make-fx="${f.id}">VS পোস্টার</button>
            </div>
          `).join('')}
        </div>
      </div>
    </div>
  `;

  body.querySelector('#tr-go-fx').addEventListener('click', () => ctx.navigate('sports', 'fixture'));
  body.querySelectorAll('[data-make-fx]').forEach((b) => {
    b.addEventListener('click', () => {
      const fx = tr.fixtures.find((x) => x.id === b.dataset.makeFx);
      if (fx) fixtureDraft = { ...fixtureDraft, ...fx, tournament: tr.name };
      ctx.navigate('sports', 'fixture');
    });
  });

  body.querySelector('#tr-add-team').addEventListener('click', () => {
    ctx.openModal(`
      <h3 style="margin-top:0;">নতুন দল যোগ করুন</h3>
      <div class="stack">
        <div class="field"><label>দলের নাম</label><input class="input" id="nt-name" placeholder="যেমন: গাছুয়া স্পোর্টিং" /></div>
        <div class="field"><label>দলের রং</label><input class="input" type="color" id="nt-col" value="#2563EB" style="height:42px;" /></div>
        <button class="btn btn-primary" id="nt-save">যোগ করুন</button>
      </div>
    `, (m) => {
      m.querySelector('#nt-save').addEventListener('click', () => {
        const name = m.querySelector('#nt-name').value.trim();
        if (!name) return;
        store.update((st) => {
          st.tournament.teams.push({ id: `t_${Date.now()}`, name, color: m.querySelector('#nt-col').value, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0 });
        });
        ctx.closeModal();
      });
    });
  });
}

function renderPosterTab(body, ctx, sport) {
  body.innerHTML = `
    <div class="studio-split">
      <div class="card stack">
        <h3 class="card-title">ম্যাচ রেজাল্ট ও পরিসংখ্যান পোস্টার</h3>
        <p class="card-sub">দলের আসল জার্সি রং ও লাইভ স্কোর নিয়ে ১০৮০×১০৮০ রেজাল্ট পোস্টার ডাউনলোড করুন</p>
        <button class="btn btn-primary btn-lg" id="mp-download">⬇️ পোস্টার PNG ডাউনলোড</button>
      </div>
      <div class="card">
        <div class="canvas-stage"><canvas id="mp-canvas"></canvas></div>
      </div>
    </div>
  `;
  const canvas = body.querySelector('#mp-canvas');
  renderSportsPoster(canvas, sport, store.state.matches[sport], store.state.brand);
  body.querySelector('#mp-download').addEventListener('click', () => {
    downloadCanvasPng(canvas, `coloman-sports-poster-${sport}-${Date.now()}.png`);
    ctx.toast('ম্যাচ পোস্টার ডাউনলোড হয়েছে!', 'success');
  });
}
