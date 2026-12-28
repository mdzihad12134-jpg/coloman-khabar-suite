import { store } from '../state.js';
import { toBn } from '../i18n.js';
import { drawQrToCanvas } from '../qr.js';

let serverInfo = null;
let directRecorder = null;
let directStream = null;
let directTimer = null;

async function fetchServerInfo() {
  try {
    const res = await fetch('/api/info');
    if (res.ok) serverInfo = await res.json();
  } catch {
    serverInfo = null;
  }
  return serverInfo;
}

export async function renderGoLiveTab(body, ctx) {
  const s = store.state;
  const conn = s.connections;
  const info = await fetchServerInfo();
  const rtmp = info?.rtmp || { ffmpegAvailable: false, active: false, destinations: [] };
  const httpsCamUrl = info?.httpsLanUrls?.[0] || info?.lanUrls?.[0] || window.location.origin;
  const sport = s.activeSport || 'football';

  const obsOverlayUrl = `${window.location.origin}/?mode=overlay&sport=${sport}&transparent=1`;
  const obsProgramUrl = `${window.location.origin}/?mode=program&sport=${sport}`;

  body.innerHTML = `
    <div class="stack">
      <!-- Top Status Strip -->
      <div class="grid-3">
        <div class="stat-card" style="border-left:4px solid ${info?.httpsPort ? '#10B981' : '#F59E0B'};">
          <div style="font-size:12px;color:var(--text-muted);font-weight:700;">মোবাইল ক্যামেরা HTTPS সার্ভার</div>
          <div class="stat-val" style="font-size:17px;margin-top:4px;">${info?.httpsPort ? `✅ চালু (:${info.httpsPort})` : '⚠️ HTTP শুধু'}</div>
          <div class="stat-lbl">${info?.httpsLanUrls?.[0] || 'একই Wi-Fi থেকে আসল ফোন ক্যামেরা চলবে'}</div>
        </div>
        <div class="stat-card" style="border-left:4px solid ${rtmp.ffmpegAvailable ? '#10B981' : '#2563EB'};">
          <div style="font-size:12px;color:var(--text-muted);font-weight:700;">ডাইরেক্ট RTMP ইঞ্জিন (ffmpeg)</div>
          <div class="stat-val" style="font-size:17px;margin-top:4px;">${rtmp.active ? '🔴 LIVE চলছে!' : rtmp.ffmpegAvailable ? '✅ প্রস্তুত' : 'OBS মোড প্রস্তুত'}</div>
          <div class="stat-lbl">${rtmp.ffmpegAvailable ? 'সরাসরি FB + YT একসাথে পাঠানো যাবে' : 'OBS Studio দিয়ে লাইভ এখনই চালু'}</div>
        </div>
        <div class="stat-card" style="border-left:4px solid #DC2626;">
          <div style="font-size:12px;color:var(--text-muted);font-weight:700;">সংযুক্ত QR ক্যামেরা</div>
          <div class="stat-val" style="font-size:17px;margin-top:4px;">${toBn((store.cameras || []).length)} / ৮ টি</div>
          <div class="stat-lbl">অন-এয়ার: ক্যাম ${toBn(s.activeCam || 1)}</div>
        </div>
      </div>

      <!-- STEP 1: Stream Keys -->
      <div class="card stack">
        <div class="row-between">
          <div>
            <h3 class="card-title">১) Facebook ও YouTube Stream Key বসান</h3>
            <p class="card-sub">আপনার Stream Key শুধুমাত্র এই কম্পিউটারেই নিরাপদে সেভ থাকবে</p>
          </div>
          <div class="row">
            <a class="btn btn-sm" href="https://www.facebook.com/live/producer" target="_blank" rel="noreferrer">📘 FB Live Producer ↗</a>
            <a class="btn btn-sm" href="https://studio.youtube.com" target="_blank" rel="noreferrer">▶️ YouTube Studio ↗</a>
          </div>
        </div>

        <div class="grid-3">
          <div class="field">
            <label>Facebook Live Stream Key (Persistent)</label>
            <input class="input" type="password" id="gl-fb-key" value="${conn.fbStreamKey || ''}" placeholder="FB-xxxx-xxxx-xxxx" />
            <span style="font-size:11px;color:var(--text-muted);">Server: <code>rtmps://live-api-s.facebook.com:443/rtmp/</code></span>
          </div>
          <div class="field">
            <label>YouTube Live Stream Key</label>
            <input class="input" type="password" id="gl-yt-key" value="${conn.ytStreamKey || ''}" placeholder="xxxx-xxxx-xxxx-xxxx" />
            <span style="font-size:11px;color:var(--text-muted);">Server: <code>rtmp://a.rtmp.youtube.com/live2</code></span>
          </div>
          <div class="field">
            <label>কাস্টম RTMP URL (ঐচ্ছিক)</label>
            <input class="input" id="gl-custom-rtmp" value="${conn.customRtmpUrl || ''}" placeholder="rtmp://server/live/key" />
            <span style="font-size:11px;color:var(--text-muted);">৩য় কোনো প্ল্যাটফর্মে একসাথে পাঠাতে</span>
          </div>
        </div>

        <div class="row">
          <button class="btn btn-success" id="gl-save-keys">💾 Key সেভ করুন</button>
          <button class="btn btn-sm btn-ghost" id="gl-copy-fb-srv">FB Server URL কপি</button>
          <button class="btn btn-sm btn-ghost" id="gl-copy-yt-srv">YT Server URL কপি</button>
        </div>
      </div>

      <!-- STEP 2: Two Real Broadcast Paths -->
      <div class="grid-2">
        <!-- PATH A: PRO OBS STUDIO (WORKS RIGHT NOW) -->
        <div class="card stack" style="border-top:4px solid #2563EB;">
          <div>
            <span class="chip chip-blue">সবচেয়ে স্থির ও প্রো পদ্ধতি</span>
            <h3 class="card-title" style="margin-top:6px;">উপায় ক: OBS Studio / vMix দিয়ে লাইভ (রেকমেন্ডেড)</h3>
            <p class="card-sub">খেলার মাঠের মাল্টি-ক্যামেরা, DSLR (HDMI Capture Card) এবং আমাদের স্কোরবোর্ড একসাথে Facebook ও YouTube-এ HD লাইভ দিন!</p>
          </div>

          <a class="btn btn-primary btn-lg btn-block" href="/api/obs-scene?sport=${sport}" download="ColomanKhabar-OBS-Scenes.json">
            ⬇️ ১-ক্লিকে OBS Scene Preset (.json) ডাউনলোড
          </a>

          <div class="field">
            <label>১. শুধু স্বচ্ছ স্কোরবোর্ড ওভারলে (নিচে আপনার ক্যামেরা রাখুন)</label>
            <div class="row">
              <input class="input" readonly value="${obsOverlayUrl}" style="flex:1;" />
              <button class="btn btn-sm" id="gl-copy-ov">কপি</button>
            </div>
          </div>

          <div class="field">
            <label>২. সম্পূর্ণ প্রোগ্রাম ফিড (ক্যামেরা + স্কোরবোর্ড একসাথে)</label>
            <div class="row">
              <input class="input" readonly value="${obsProgramUrl}" style="flex:1;" />
              <button class="btn btn-sm" id="gl-copy-prog">কপি</button>
            </div>
          </div>

          <div style="background:var(--surface-2);padding:12px;border-radius:10px;font-size:12.5px;color:var(--text-muted);line-height:1.7;">
            <strong>OBS Studio সেটআপ (মাত্র ২ মিনিট):</strong><br/>
            ১) ফ্রি <strong>OBS Studio</strong> (<a href="https://obsproject.com" target="_blank" style="color:#60A5FA;">obsproject.com</a>) ইনস্টল করে খুলুন।<br/>
            ২) ওপরের মেনু থেকে <strong>Scene Collection → Import</strong> করে ডাউনলোড করা <code>ColomanKhabar-OBS-Scenes.json</code> দিন — সাথে সাথে ৩টি রেডি সিন চলে আসবে!<br/>
            ৩) OBS → <strong>Settings → Stream</strong> এ গিয়ে Service: <code>Facebook Live</code> বা <code>YouTube - RTMPS</code> সিলেক্ট করে আপনার <strong>Stream Key</strong> বসান।<br/>
            ৪) <strong>Start Streaming</strong> চাপুন → Facebook Live Producer-এ <strong>Go Live</strong> চাপুন!
          </div>
        </div>

        <!-- PATH B: DIRECT FROM BROWSER (FFMPEG RTMP) -->
        <div class="card stack" style="border-top:4px solid #DC2626;">
          <div>
            <span class="chip chip-red">OBS ছাড়াই সরাসরি</span>
            <h3 class="card-title" style="margin-top:6px;">উপায় খ: সরাসরি ওয়েবসাইট থেকে Go Live</h3>
            <p class="card-sub">একসাথে Facebook ও YouTube-এ সরাসরি ব্রাউজার ক্যামেরা থেকে লাইভ স্ট্রিম পাঠান</p>
          </div>

          <div class="row">
            <button class="btn btn-primary btn-lg" id="gl-direct-start" ${rtmp.active ? 'disabled' : ''}>🔴 এখনই Go Live</button>
            <button class="btn btn-lg" id="gl-direct-stop" ${rtmp.active ? '' : 'disabled'}>⏹️ লাইভ থামান</button>
          </div>
          <div id="gl-rtmp-status" style="font-size:12.5px;color:var(--text-muted);">
            ${rtmp.active ? `🟢 লাইভ চলছে: ${rtmp.destinations.join(', ')}` : rtmp.ffmpegAvailable ? 'প্রস্তুত — Stream Key সেভ করে Go Live চাপুন।' : '⚠️ সরাসরি পাঠাতে এই মেশিনে <strong>ffmpeg</strong> ইনস্টল করতে হবে।'}
          </div>

          ${!rtmp.ffmpegAvailable ? `
            <div style="background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.35);padding:11px;border-radius:9px;font-size:12.5px;line-height:1.65;">
              <strong>Mac-এ এক লাইনে ffmpeg চালু করুন (ঐচ্ছিক):</strong><br/>
              Terminal খুলে Homebrew থাকলে চালান: <code>brew install ffmpeg</code><br/>
              তারপর আমাদের সার্ভার রিস্টার্ট করলেই <strong>সরাসরি Go Live</strong> বাটন চালু হয়ে যাবে! (ততক্ষণ <strong>উপায় ক: OBS Studio</strong> কোনো সমস্যা ছাড়াই ১০০% চলবে।)
            </div>
          ` : ''}

          <div style="border-top:1px solid var(--border);padding-top:12px;">
            <strong style="font-size:13px;">৪G মোবাইল ডেটা / দূরবর্তী মাঠ থেকে ক্যামেরা আনতে:</strong>
            <ul style="margin:6px 0 0;padding-left:18px;font-size:12.5px;color:var(--text-muted);line-height:1.65;">
              <li><strong>একই Wi-Fi হলে:</strong> আমাদের নিচের <strong>HTTPS QR কোড</strong> স্ক্যান করুন।</li>
              <li><strong>দূরের মাঠ (৪G/৫G নেট):</strong> ফ্রি <a href="https://vdo.ninja" target="_blank" style="color:#60A5FA;">VDO.Ninja</a> দিয়ে ফোনের ক্যামেরা লিংক বানিয়ে OBS Browser Source-এ বসান — ইন্টারনেট দিয়েই জিরো-ল্যাগ HD ভিডিও আসবে!</li>
              <li><strong>DSLR / Handicam:</strong> একটি সস্তা HDMI-to-USB Capture Card দিয়ে পিসিতে লাগালেই OBS-এ <code>Video Capture Device</code> হিসেবে চলে আসবে।</li>
            </ul>
          </div>
        </div>
      </div>

      <!-- STEP 3: Real HTTPS Phone Camera QR Quick Connect -->
      <div class="card">
        <div class="row-between" style="margin-bottom:12px;">
          <div>
            <h3 class="card-title">৩) একই Wi-Fi-তে আসল ফোনের ক্যামেরা যুক্ত করুন (HTTPS QR)</h3>
            <p class="card-sub">নিরাপদ HTTPS লিংক চালু আছে — ফোনে ক্যামেরা ও মাইক্রোফোন ব্লক হবে না! (প্রথমবার <em>Advanced → Proceed</em> চাপুন)</p>
          </div>
          <button class="btn btn-sm" id="gl-go-allcams">সব ৮ ক্যামেরা দেখুন</button>
        </div>
        <div class="grid-4">
          ${[1, 2, 3, 4].map((n) => `
            <div class="cam-slot-card" style="text-align:center;">
              <strong>ক্যাম ${toBn(n)} (HTTPS)</strong>
              <div class="cam-slot-qr"><canvas id="gl-cam-qr-${n}"></canvas></div>
              <div style="font-size:10.5px;color:var(--text-muted);word-break:break-all;">${httpsCamUrl}/?mode=camera&cam=${n}</div>
            </div>
          `).join('')}
        </div>
      </div>
    </div>
  `;

  for (let n = 1; n <= 4; n++) {
    const cv = body.querySelector(`#gl-cam-qr-${n}`);
    if (cv) drawQrToCanvas(cv, `${httpsCamUrl}/?mode=camera&cam=${n}`, { pixelSize: 120, quiet: 2 });
  }

  body.querySelector('#gl-go-allcams').addEventListener('click', () => ctx.navigate('sports', 'camera'));

  body.querySelector('#gl-save-keys').addEventListener('click', () => {
    store.update((st) => {
      st.connections.fbStreamKey = body.querySelector('#gl-fb-key').value.trim();
      st.connections.ytStreamKey = body.querySelector('#gl-yt-key').value.trim();
      st.connections.customRtmpUrl = body.querySelector('#gl-custom-rtmp').value.trim();
    }, { render: false });
    ctx.toast('Stream Key নিরাপদে সেভ হয়েছে!', 'success');
  });

  body.querySelector('#gl-copy-fb-srv').addEventListener('click', () => {
    navigator.clipboard?.writeText('rtmps://live-api-s.facebook.com:443/rtmp/').then(() => ctx.toast('FB Server URL কপি হয়েছে!', 'success'));
  });
  body.querySelector('#gl-copy-yt-srv').addEventListener('click', () => {
    navigator.clipboard?.writeText('rtmp://a.rtmp.youtube.com/live2').then(() => ctx.toast('YT Server URL কপি হয়েছে!', 'success'));
  });
  body.querySelector('#gl-copy-ov').addEventListener('click', () => {
    navigator.clipboard?.writeText(obsOverlayUrl).then(() => ctx.toast('স্বচ্ছ ওভারলে লিংক কপি হয়েছে!', 'success'));
  });
  body.querySelector('#gl-copy-prog').addEventListener('click', () => {
    navigator.clipboard?.writeText(obsProgramUrl).then(() => ctx.toast('প্রোগ্রাম ফিড লিংক কপি হয়েছে!', 'success'));
  });

  body.querySelector('#gl-direct-start').addEventListener('click', async () => {
    const fbKey = body.querySelector('#gl-fb-key').value.trim();
    const ytKey = body.querySelector('#gl-yt-key').value.trim();
    const customUrl = body.querySelector('#gl-custom-rtmp').value.trim();
    const statusEl = body.querySelector('#gl-rtmp-status');
    try {
      const startRes = await fetch('/api/rtmp/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fbStreamKey: fbKey, ytStreamKey: ytKey, customRtmpUrl: customUrl })
      });
      const data = await startRes.json();
      if (!startRes.ok) {
        statusEl.textContent = data.error || 'লাইভ শুরু করা যায়নি';
        return ctx.toast(data.error || 'লাইভ শুরু করা যায়নি');
      }
      directStream = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 }, audio: true });
      directRecorder = new MediaRecorder(directStream, { mimeType: MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus') ? 'video/webm;codecs=vp8,opus' : 'video/webm' });
      directRecorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) {
          fetch('/api/rtmp/chunk', { method: 'POST', body: ev.data }).catch(() => undefined);
        }
      };
      directRecorder.start(1000);
      statusEl.textContent = `🔴 লাইভ চলছে: ${data.destinations.join(', ')}`;
      body.querySelector('#gl-direct-start').disabled = true;
      body.querySelector('#gl-direct-stop').disabled = false;
      ctx.toast('Facebook / YouTube লাইভ চালু হয়েছে!', 'success');
    } catch (err) {
      statusEl.textContent = err.message;
      ctx.toast('লাইভ চালু হয়নি — ক্যামেরা/ffmpeg চেক করুন');
    }
  });

  body.querySelector('#gl-direct-stop').addEventListener('click', async () => {
    if (directRecorder && directRecorder.state === 'recording') directRecorder.stop();
    if (directStream) directStream.getTracks().forEach((tr) => tr.stop());
    if (directTimer) clearInterval(directTimer);
    await fetch('/api/rtmp/stop', { method: 'POST' }).catch(() => undefined);
    body.querySelector('#gl-direct-start').disabled = false;
    body.querySelector('#gl-direct-stop').disabled = true;
    body.querySelector('#gl-rtmp-status').textContent = '⏹️ লাইভ বন্ধ হয়েছে।';
    ctx.toast('লাইভ বন্ধ করা হয়েছে');
  });
}
