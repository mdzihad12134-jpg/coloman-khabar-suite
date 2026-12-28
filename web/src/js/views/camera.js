import { store } from '../state.js';
import { toBn } from '../i18n.js';

let localStream = null;
let facingMode = 'environment';
let simulatedMode = false;
let simRaf = null;
let hbTimer = null;
let wakeLock = null;
let camLabel = '';
let resolution = '720p';
const pcs = new Map();

function createSimulatedCameraStream(camNum) {
  const cv = document.createElement('canvas');
  cv.width = 640;
  cv.height = 360;
  const ctx = cv.getContext('2d');
  const start = performance.now();
  const draw = (now) => {
    const t = (now - start) / 1000;
    const g = ctx.createLinearGradient(0, 0, cv.width, cv.height);
    g.addColorStop(0, camNum % 2 === 0 ? '#0B2E22' : '#1E1B3A');
    g.addColorStop(1, '#0B0D12');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 2;
    ctx.strokeRect(40, 40, cv.width - 80, cv.height - 80);
    ctx.beginPath();
    ctx.arc(cv.width / 2, cv.height / 2, 70, 0, Math.PI * 2);
    ctx.stroke();
    const bx = cv.width / 2 + Math.sin(t * (1.2 + camNum * 0.25)) * 180;
    const by = cv.height / 2 + Math.cos(t * 1.9) * 85;
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(bx, by, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(cv.width - 196, 20, 175, 34);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText(`CAM ${camNum} LIVE TEST`, cv.width - 184, 43);
    simRaf = requestAnimationFrame(draw);
  };
  simRaf = requestAnimationFrame(draw);
  return cv.captureStream(24);
}

async function requestWakeLock() {
  try {
    if ('wakeLock' in navigator) {
      wakeLock = await navigator.wakeLock.request('screen');
    }
  } catch {
    // ignore wake lock rejection
  }
}

async function startStream(videoEl, camNum, preferSim = false) {
  stopStream();
  const dims = resolution === '1080p' ? { width: { ideal: 1920 }, height: { ideal: 1080 } } : { width: { ideal: 1280 }, height: { ideal: 720 } };
  if (!preferSim && navigator.mediaDevices?.getUserMedia) {
    try {
      localStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode, ...dims },
        audio: true
      });
      simulatedMode = false;
      requestWakeLock();
    } catch {
      localStream = createSimulatedCameraStream(camNum);
      simulatedMode = true;
    }
  } else {
    localStream = createSimulatedCameraStream(camNum);
    simulatedMode = true;
  }
  videoEl.srcObject = localStream;
  await videoEl.play().catch(() => undefined);
}

function stopStream() {
  if (simRaf) { cancelAnimationFrame(simRaf); simRaf = null; }
  if (localStream) {
    localStream.getTracks().forEach((tr) => tr.stop());
    localStream = null;
  }
  if (wakeLock) { wakeLock.release().catch(() => undefined); wakeLock = null; }
}

async function sendOfferToStudio(targetPeerId, camNum) {
  if (!localStream) return;
  let pc = pcs.get(targetPeerId);
  if (pc) pc.close();
  pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
  pcs.set(targetPeerId, pc);
  localStream.getTracks().forEach((track) => pc.addTrack(track, localStream));
  pc.onicecandidate = (ev) => {
    if (ev.candidate) {
      store.sendSignal({ type: 'ice', fromCam: camNum, targetPeerId, candidate: ev.candidate });
    }
  };
  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);
  store.sendSignal({ type: 'offer', fromCam: camNum, targetPeerId, sdp: offer });
}

export function renderPhoneCameraMode(root, camNum, toast) {
  camLabel = `ক্যাম ${toBn(camNum)}`;
  const isOnAir = () => Number(store.state.activeCam) === Number(camNum);
  const isHttps = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';

  root.innerHTML = `
    <div class="cam-sender-shell ${isOnAir() ? 'tally-live' : 'tally-ready'}" id="cam-shell">
      <div class="cam-sender-top">
        <div class="logo-pill sm">
          <img src="/assets/coloman-logo-trim.png" alt="চলমান খবর" />
        </div>
        <span class="chip ${isOnAir() ? 'chip-red' : 'chip-green'}" id="cam-tally">
          ${isOnAir() ? `● ON AIR • ক্যাম ${toBn(camNum)}` : `● READY • ক্যাম ${toBn(camNum)}`}
        </span>
      </div>

      <div class="cam-sender-video-wrap">
        <video id="sender-video" autoplay playsinline muted></video>
        <div class="cam-sender-overlay-label" id="sender-mode-lbl">সংযোগ করা হচ্ছে...</div>
      </div>

      <div class="grid-2" style="gap:8px;">
        <div class="field">
          <label>ক্যামেরার নাম (যেমন: মাঠ / গোলপোস্ট)</label>
          <input class="input" id="cs-label" value="${camLabel}" />
        </div>
        <div class="field">
          <label>কোয়ালিটি</label>
          <select class="select" id="cs-res">
            <option value="720p" selected>720p HD (দ্রুত ও স্থির)</option>
            <option value="1080p">1080p Full HD</option>
          </select>
        </div>
      </div>

      <div class="cam-sender-controls">
        <button class="btn btn-primary" id="cs-start">📷 আসল ক্যামেরা চালু</button>
        <button class="btn" id="cs-flip">🔄 ফ্রন্ট/ব্যাক</button>
        <button class="btn" id="cs-mic">🎤 মাইক চালু</button>
        <button class="btn btn-gold" id="cs-sim">📺 টেস্ট সিগন্যাল</button>
        <button class="btn btn-ghost" id="cs-stop">⏹️ বন্ধ</button>
      </div>

      <div class="cam-sender-note">
        ${isHttps
          ? `✅ নিরাপদ <strong>HTTPS / Local</strong> সংযোগ চালু আছে — আসল ফোন ক্যামেরা ও মাইক্রোফোন সরাসরি স্টুডিওতে যাবে!`
          : `⚠️ আপনি সাধারণ HTTP লিংকে আছেন। আসল ফোন ক্যামেরা চালু করতে স্টুডিও থেকে <strong>HTTPS QR কোড</strong> (<code>:4443</code>) স্ক্যান করুন।`
        }
        <br/>টিপ: লাইভ চলাকালে ফোনের স্ক্রিন অন রাখতে স্বয়ংক্রিয় <strong>Wake Lock</strong> চালু থাকে।
      </div>
    </div>
  `;

  const videoEl = root.querySelector('#sender-video');
  const lbl = root.querySelector('#sender-mode-lbl');

  const announce = () => {
    store.sendCameraHeartbeat({ cam: camNum, label: camLabel, simulated: simulatedMode });
    store.sendSignal({ type: 'camera-ready', fromCam: camNum, label: camLabel, simulated: simulatedMode });
  };

  const connectAndAnnounce = async (preferSim = false) => {
    await startStream(videoEl, camNum, preferSim);
    lbl.textContent = simulatedMode ? `টেস্ট সিগন্যাল • ${camLabel}` : `আসল ক্যামেরা • ${camLabel} (${resolution})`;
    announce();
    if (hbTimer) clearInterval(hbTimer);
    hbTimer = setInterval(announce, 4000);
    toast(simulatedMode ? 'টেস্ট সিগন্যাল পাঠানো হচ্ছে' : 'আসল ক্যামেরা স্টুডিওতে যুক্ত হয়েছে!', 'success');
  };

  store.onSignal(async (msg) => {
    if (msg.type === 'request-offer' && Number(msg.cam) === Number(camNum)) {
      if (!localStream) await connectAndAnnounce(false);
      await sendOfferToStudio(msg.senderId, camNum);
    } else if (msg.type === 'answer' && Number(msg.toCam) === Number(camNum)) {
      const pc = pcs.get(msg.senderId);
      if (pc && msg.sdp) await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp)).catch(() => undefined);
    } else if (msg.type === 'ice-to-cam' && Number(msg.toCam) === Number(camNum)) {
      const pc = pcs.get(msg.senderId);
      if (pc && msg.candidate) await pc.addIceCandidate(new RTCIceCandidate(msg.candidate)).catch(() => undefined);
    }
  });

  store.subscribe(() => {
    const shell = root.querySelector('#cam-shell');
    const tally = root.querySelector('#cam-tally');
    if (!shell || !tally) return;
    const live = isOnAir();
    shell.classList.toggle('tally-live', live);
    shell.classList.toggle('tally-ready', !live);
    tally.className = `chip ${live ? 'chip-red' : 'chip-green'}`;
    tally.textContent = live ? `● ON AIR • ${camLabel}` : `● READY • ${camLabel}`;
  });

  root.querySelector('#cs-label').addEventListener('change', (e) => {
    camLabel = e.target.value.trim() || `ক্যাম ${toBn(camNum)}`;
    announce();
  });
  root.querySelector('#cs-res').addEventListener('change', (e) => {
    resolution = e.target.value;
    connectAndAnnounce(false);
  });
  root.querySelector('#cs-start').addEventListener('click', () => connectAndAnnounce(false));
  root.querySelector('#cs-sim').addEventListener('click', () => connectAndAnnounce(true));
  root.querySelector('#cs-flip').addEventListener('click', async () => {
    facingMode = facingMode === 'environment' ? 'user' : 'environment';
    await connectAndAnnounce(false);
  });
  root.querySelector('#cs-mic').addEventListener('click', (e) => {
    if (!localStream) return;
    const tracks = localStream.getAudioTracks();
    tracks.forEach((tr) => { tr.enabled = !tr.enabled; });
    e.target.textContent = tracks[0]?.enabled ? '🎤 মাইক চালু' : '🔇 মাইক মিউট';
  });
  root.querySelector('#cs-stop').addEventListener('click', () => {
    stopStream();
    if (hbTimer) clearInterval(hbTimer);
    store.sendCameraHeartbeat({ cam: camNum, offline: true });
    lbl.textContent = 'বন্ধ আছে';
  });

  window.addEventListener('beforeunload', () => {
    store.sendCameraHeartbeat({ cam: camNum, offline: true });
  });

  connectAndAnnounce(false);
}
