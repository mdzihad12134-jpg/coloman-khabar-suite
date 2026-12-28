import { store } from '../state.js';
import { SANDWIP_UNIONS, formatBanglaDate } from '../i18n.js';
import {
  renderPhotocard,
  renderDailyCard,
  renderThumbnail,
  downloadCanvasPng,
  fileToDataUrl,
  drawOfficialLogoSync,
  loadImage,
  drawCoverImage,
  drawRichCenteredHeadline,
  roundRectPath,
  BN_FONT
} from '../canvas-utils.js';

const TEMPLATES = [
  { id: 'coloman-signature', label: 'চলমান খবর (অফিসিয়াল ফ্রেম)' },
  { id: 'tv-red-band', label: 'টিভি কার্ড (লাল ব্যান্ড)' },
  { id: 'white-mist', label: 'সাদা কুয়াশা কার্ড' },
  { id: 'maroon-break', label: 'ব্রেকিং মেরুন' },
  { id: 'pro-quote', label: 'প্রো উক্তি / এক্সপ্লেইনার' },
  { id: 'condolence', label: 'শোক বার্তা' }
];

let dailyOpts = {
  type: 'goodmorning',
  area: 'সন্দ্বীপ',
  temp: '২৪° সে.',
  message: 'নতুন সকাল হোক সত্য, সুন্দর ও কল্যাণের। চলমান খবর সন্দ্বীপের সাথেই থাকুন।',
  fajr: '০৫:০৮ ভোর',
  dhuhr: '১১:৫৫ দুপুর',
  asr: '০৩:৩৯ বিকেল',
  maghrib: '০৫:১৯ সন্ধ্যা',
  isha: '০৬:৩৮ রাত'
};

let thumbOpts = {
  ratio: '16:9',
  badge: 'বিশেষ প্রতিবেদন',
  headline: 'সন্দ্বীপের *বড় খবর*',
  photoDataUrl: ''
};

let reelOpts = {
  ratio: '9:16',
  headline: 'পূর্ব সন্দ্বীপে ফুটসাল টুর্নামেন্টে *উপচে পড়া ভিড়*',
  ticker: 'চলমান খবর সন্দ্বীপ • সর্বশেষ সংবাদ ও খেলার লাইভ আপডেট পেতে পেজে ফলো করুন •',
  duration: 8,
  mediaUrl: '',
  mediaType: 'none', // none | image | video
  showBadge: true,
  isRecording: false
};

let reelRaf = null;
let reelAudioUrl = '';

export function renderStudio(container, ctx, activeSub = 'photocard') {
  const s = store.state;
  const sub = ['photocard', 'daily', 'thumbnail', 'video'].includes(activeSub) ? activeSub : 'photocard';

  container.innerHTML = `
    <div class="row-between" style="margin-bottom:4px;">
      <div class="subtabs">
        <button class="subtab ${sub === 'photocard' ? 'active' : ''}" data-sub="photocard">🖼️ ফটোকার্ড</button>
        <button class="subtab ${sub === 'daily' ? 'active' : ''}" data-sub="daily">🌅 দৈনিক কার্ড</button>
        <button class="subtab ${sub === 'thumbnail' ? 'active' : ''}" data-sub="thumbnail">📺 থাম্বনেইল ও কভার</button>
        <button class="subtab ${sub === 'video' ? 'active' : ''}" data-sub="video">🎬 ভিডিও ও রিল মেকার</button>
      </div>
      <span class="chip chip-red">চলমান খবর স্টুডিও</span>
    </div>
    <div id="studio-body"></div>
  `;

  container.querySelectorAll('[data-sub]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (reelRaf) cancelAnimationFrame(reelRaf);
      ctx.navigate('studio', btn.dataset.sub);
    });
  });

  const body = container.querySelector('#studio-body');
  if (sub === 'photocard') renderPhotocardTab(body, ctx);
  else if (sub === 'daily') renderDailyTab(body, ctx);
  else if (sub === 'thumbnail') renderThumbTab(body, ctx);
  else renderReelTab(body, ctx);
}

function renderPhotocardTab(body, ctx) {
  const s = store.state;
  const d = s.studioDraft;

  body.innerHTML = `
    <div class="studio-split">
      <div class="card stack">
        <div class="field">
          <label>১. ছবি দিন</label>
          <input type="file" accept="image/*" class="input" id="pc-photo" />
        </div>

        <div class="field">
          <label>২. শিরোনাম লিখুন <span style="color:var(--gold);">(রঙিন করতে শব্দের পাশে * দিন)</span></label>
          <textarea class="textarea" id="pc-headline">${d.headline}</textarea>
        </div>

        <div>
          <label style="display:block;font-size:12.5px;font-weight:700;color:var(--text-muted);margin-bottom:6px;">৩. ডিজাইন</label>
          <div class="template-grid">
            ${TEMPLATES.map((tp) => `
              <button class="tpl-pill ${d.template === tp.id ? 'active' : ''}" data-tpl="${tp.id}">${tp.label}</button>
            `).join('')}
          </div>
        </div>

        <div class="row">
          <button class="btn btn-primary btn-lg" style="flex:1;" id="pc-download">⬇️ ৪. PNG ডাউনলোড</button>
          <button class="btn" id="pc-caption">📋 ক্যাপশন</button>
        </div>

        <details class="clean-fold">
          <summary>আরও অপশন (সাব-হেডলাইন, মাপ, জুম, QR, অ্যাড)</summary>
          <div class="stack" style="margin-top:12px;">
            <div class="field">
              <label>সাব-হেডলাইন (ঐচ্ছিক)</label>
              <input class="input" id="pc-sub" value="${d.subheadline || ''}" placeholder="সংক্ষিপ্ত তথ্য" />
            </div>
            <div class="grid-2">
              <div class="field">
                <label>কার্ডের মাপ</label>
                <select class="select" id="pc-aspect">
                  <option value="1:1" ${d.aspect === '1:1' ? 'selected' : ''}>১:১ (স্কয়ার / অফিসিয়াল)</option>
                  <option value="4:5" ${d.aspect === '4:5' ? 'selected' : ''}>৪:৫ (ফেসবুক পোস্ট)</option>
                  <option value="9:16" ${d.aspect === '9:16' ? 'selected' : ''}>৯:১৬ (স্টোরি / রিল)</option>
                </select>
              </div>
              <div class="field">
                <label>ইউনিয়ন / এলাকা</label>
                <select class="select" id="pc-union">
                  ${SANDWIP_UNIONS.map((u) => `<option value="${u}" ${d.union === u ? 'selected' : ''}>${u}</option>`).join('')}
                </select>
              </div>
            </div>
            <div class="grid-2">
              <div class="field">
                <label>২য় ছবি (পাশাপাশি কার্ড)</label>
                <input type="file" accept="image/*" class="input" id="pc-photo2" />
              </div>
              <div class="field">
                <label>ছবি জুম: <span id="pc-zoom-val">${Math.round((d.photoZoom || 1) * 100)}%</span></label>
                <input type="range" class="range" id="pc-zoom" min="1" max="2.2" step="0.05" value="${d.photoZoom || 1}" />
              </div>
            </div>
            <div class="grid-2">
              <div class="field">
                <label>শিরোনামের মাপ: <span id="pc-hscale-val">${d.headlineScale || 100}%</span></label>
                <input type="range" class="range" id="pc-hscale" min="70" max="135" value="${d.headlineScale || 100}" />
              </div>
              <div class="field">
                <label>হাইলাইট রং</label>
                <div class="swatch-row">
                  ${['#FACC15', '#FFFFFF', '#FCA5A5', '#38BDF8', '#4ADE80'].map((c) => `
                    <button class="swatch ${s.brand.highlightColor === c ? 'active' : ''}" data-hl="${c}" style="background:${c};"></button>
                  `).join('')}
                </div>
              </div>
            </div>
            <div class="field" style="display:none;"><input id="pc-credit" value="${d.credit || ''}" /></div>
            <div class="row" style="gap:14px;">
              <label class="checkbox-row"><input type="checkbox" id="pc-date" ${d.showDate ? 'checked' : ''} /> তারিখ</label>
              <label class="checkbox-row"><input type="checkbox" id="pc-qr" ${d.showQr ? 'checked' : ''} /> QR কোড</label>
              <label class="checkbox-row"><input type="checkbox" id="pc-ad" ${d.showAd ? 'checked' : ''} /> অ্যাড</label>
              <label class="checkbox-row"><input type="checkbox" id="pc-blur" ${d.bgBlur ? 'checked' : ''} /> ব্লার</label>
            </div>
            <div class="row">
              <button class="btn btn-sm" id="pc-save-news">ডেস্কে যোগ</button>
              <button class="btn btn-sm btn-ghost" id="pc-clear-photo">ছবি রিসেট</button>
            </div>
          </div>
        </details>
      </div>

      <div class="studio-preview-sticky card">
        <div class="row-between" style="margin-bottom:10px;">
          <span class="card-title">প্রিভিউ</span>
          <span class="chip chip-green">নিচে বামে বার • ডানে তারিখ</span>
        </div>
        <div class="canvas-stage">
          <canvas id="pc-canvas"></canvas>
        </div>
      </div>
    </div>
  `;

  const canvas = body.querySelector('#pc-canvas');
  const redraw = () => renderPhotocard(canvas, store.state.studioDraft, store.state.brand);
  redraw();

  body.querySelectorAll('[data-tpl]').forEach((b) => {
    b.addEventListener('click', () => {
      store.update((st) => {
        st.studioDraft.template = b.dataset.tpl;
        if (b.dataset.tpl === 'coloman-signature') st.studioDraft.aspect = '1:1';
      }, { render: false });
      body.querySelectorAll('[data-tpl]').forEach((x) => x.classList.toggle('active', x === b));
      redraw();
    });
  });

  body.querySelectorAll('[data-hl]').forEach((sw) => {
    sw.addEventListener('click', () => {
      store.update((st) => { st.brand.highlightColor = sw.dataset.hl; }, { render: false });
      body.querySelectorAll('[data-hl]').forEach((x) => x.classList.toggle('active', x === sw));
      redraw();
    });
  });

  const bindField = (id, fn) => {
    const el = body.querySelector(id);
    if (!el) return;
    el.addEventListener('input', () => {
      store.update(fn, { render: false, syncServer: false });
      redraw();
    });
    el.addEventListener('change', () => {
      store.update(fn, { render: false, syncServer: false });
      redraw();
    });
  };

  bindField('#pc-aspect', (st) => { st.studioDraft.aspect = body.querySelector('#pc-aspect').value; });
  bindField('#pc-union', (st) => { st.studioDraft.union = body.querySelector('#pc-union').value; });
  bindField('#pc-headline', (st) => { st.studioDraft.headline = body.querySelector('#pc-headline').value; });
  bindField('#pc-sub', (st) => { st.studioDraft.subheadline = body.querySelector('#pc-sub').value; });
  bindField('#pc-credit', (st) => { st.studioDraft.credit = body.querySelector('#pc-credit').value; });
  bindField('#pc-zoom', (st) => {
    const v = Number(body.querySelector('#pc-zoom').value);
    st.studioDraft.photoZoom = v;
    body.querySelector('#pc-zoom-val').textContent = `${Math.round(v * 100)}%`;
  });
  bindField('#pc-hscale', (st) => {
    const v = Number(body.querySelector('#pc-hscale').value);
    st.studioDraft.headlineScale = v;
    body.querySelector('#pc-hscale-val').textContent = `${v}%`;
  });
  bindField('#pc-date', (st) => { st.studioDraft.showDate = body.querySelector('#pc-date').checked; });
  bindField('#pc-qr', (st) => { st.studioDraft.showQr = body.querySelector('#pc-qr').checked; });
  bindField('#pc-ad', (st) => { st.studioDraft.showAd = body.querySelector('#pc-ad').checked; });
  bindField('#pc-blur', (st) => { st.studioDraft.bgBlur = body.querySelector('#pc-blur').checked; });

  body.querySelector('#pc-photo').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = await fileToDataUrl(file);
    store.update((st) => { st.studioDraft.photoDataUrl = url; }, { render: false, syncServer: false });
    redraw();
  });

  body.querySelector('#pc-photo2').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = await fileToDataUrl(file);
    store.update((st) => { st.studioDraft.photo2DataUrl = url; }, { render: false, syncServer: false });
    redraw();
  });

  body.querySelector('#pc-clear-photo').addEventListener('click', () => {
    store.update((st) => { st.studioDraft.photoDataUrl = ''; st.studioDraft.photo2DataUrl = ''; }, { render: false, syncServer: false });
    redraw();
  });

  body.querySelector('#pc-download').addEventListener('click', () => {
    downloadCanvasPng(canvas, `coloman-khabar-card-${Date.now()}.png`);
    ctx.toast('ফটোকার্ড PNG ডাউনলোড হয়েছে!', 'success');
  });

  body.querySelector('#pc-caption').addEventListener('click', async () => {
    const sd = store.state.studioDraft;
    const caption = `${sd.headline.replace(/\*/g, '')}\n\n${sd.subheadline ? sd.subheadline + '\n\n' : ''}📍 ${sd.union}, সন্দ্বীপ\n#চলমানখবর #সন্দ্বীপ #Sandwip #ColomanKhabar`;
    try {
      await navigator.clipboard.writeText(caption);
      ctx.toast('ফেসবুক ক্যাপশন ও হ্যাশট্যাগ কপি হয়েছে!', 'success');
    } catch {
      ctx.toast('কপি করতে পারেনি, ব্রাউজার পারমিশন চেক করুন');
    }
  });

  body.querySelector('#pc-save-news').addEventListener('click', () => {
    const sd = store.state.studioDraft;
    store.update((st) => {
      st.news.unshift({
        id: `n_${Date.now()}`,
        title: sd.headline,
        summary: sd.subheadline || 'বিস্তারিত আসছে...',
        category: 'sandwip',
        union: sd.union,
        reporter: st.brand.defaultReporter,
        credit: sd.credit,
        inTicker: true,
        featured: false,
        createdAt: formatBanglaDate()
      });
    }, { render: false });
    ctx.toast('খবরটি নিউজ ডেস্কে ও টিকারে যোগ হয়েছে!', 'success');
  });
}

function renderDailyTab(body, ctx) {
  body.innerHTML = `
    <div class="studio-split">
      <div class="card stack">
        <h3 class="card-title">দৈনিক কার্ড জেনারেটর</h3>
        <div class="template-grid" style="grid-template-columns:repeat(2,1fr);">
          ${[
            ['goodmorning', '🌅 শুভ সকাল'],
            ['prayer', '🕌 নামাজের সময়সূচি'],
            ['weather', '🌦️ আবহাওয়া সন্দ্বীপ'],
            ['top10', '🔥 আজকের শীর্ষ খবর']
          ].map(([id, lbl]) => `
            <button class="tpl-pill ${dailyOpts.type === id ? 'active' : ''}" data-dtype="${id}">${lbl}</button>
          `).join('')}
        </div>

        <div class="grid-2">
          <div class="field">
            <label>এলাকা / জেলা</label>
            <input class="input" id="dc-area" value="${dailyOpts.area}" />
          </div>
          <div class="field">
            <label>তাপমাত্রা (আবহাওয়া কার্ডে)</label>
            <input class="input" id="dc-temp" value="${dailyOpts.temp}" />
          </div>
        </div>

        ${dailyOpts.type === 'prayer' ? `
          <div class="grid-3">
            <div class="field"><label>ফজর</label><input class="input" id="dc-fajr" value="${dailyOpts.fajr}" /></div>
            <div class="field"><label>জোহর</label><input class="input" id="dc-dhuhr" value="${dailyOpts.dhuhr}" /></div>
            <div class="field"><label>আসর</label><input class="input" id="dc-asr" value="${dailyOpts.asr}" /></div>
            <div class="field"><label>মাগরিব</label><input class="input" id="dc-maghrib" value="${dailyOpts.maghrib}" /></div>
            <div class="field"><label>এশা</label><input class="input" id="dc-isha" value="${dailyOpts.isha}" /></div>
          </div>
        ` : `
          <div class="field">
            <label>${dailyOpts.type === 'top10' ? 'প্রতি লাইনে ১টি শিরোনাম লিখুন' : 'বার্তা / বিবরণ'}</label>
            <textarea class="textarea" id="dc-msg" rows="5">${dailyOpts.type === 'top10' ? store.state.news.map((n) => n.title.replace(/\*/g, '')).join('\n') : dailyOpts.message}</textarea>
          </div>
        `}

        <button class="btn btn-primary btn-lg" id="dc-download">⬇️ দৈনিক কার্ড PNG ডাউনলোড</button>
      </div>

      <div class="card studio-preview-sticky">
        <div class="row-between" style="margin-bottom:10px;">
          <span class="card-title">লাইভ প্রিভিউ (১০৮০×১০৮০)</span>
        </div>
        <div class="canvas-stage"><canvas id="dc-canvas"></canvas></div>
      </div>
    </div>
  `;

  const canvas = body.querySelector('#dc-canvas');
  const redraw = () => {
    const msgEl = body.querySelector('#dc-msg');
    if (msgEl) dailyOpts.message = msgEl.value;
    renderDailyCard(canvas, dailyOpts, store.state.brand);
  };
  if (dailyOpts.type === 'top10') {
    const m = body.querySelector('#dc-msg');
    if (m) dailyOpts.message = m.value;
  }
  redraw();

  body.querySelectorAll('[data-dtype]').forEach((b) => {
    b.addEventListener('click', () => {
      dailyOpts.type = b.dataset.dtype;
      renderDailyTab(body, ctx);
    });
  });

  ['#dc-area', '#dc-temp', '#dc-msg', '#dc-fajr', '#dc-dhuhr', '#dc-asr', '#dc-maghrib', '#dc-isha'].forEach((id) => {
    const el = body.querySelector(id);
    if (!el) return;
    el.addEventListener('input', () => {
      dailyOpts.area = body.querySelector('#dc-area')?.value || dailyOpts.area;
      dailyOpts.temp = body.querySelector('#dc-temp')?.value || dailyOpts.temp;
      if (body.querySelector('#dc-fajr')) dailyOpts.fajr = body.querySelector('#dc-fajr').value;
      if (body.querySelector('#dc-dhuhr')) dailyOpts.dhuhr = body.querySelector('#dc-dhuhr').value;
      if (body.querySelector('#dc-asr')) dailyOpts.asr = body.querySelector('#dc-asr').value;
      if (body.querySelector('#dc-maghrib')) dailyOpts.maghrib = body.querySelector('#dc-maghrib').value;
      if (body.querySelector('#dc-isha')) dailyOpts.isha = body.querySelector('#dc-isha').value;
      redraw();
    });
  });

  body.querySelector('#dc-download').addEventListener('click', () => {
    downloadCanvasPng(canvas, `coloman-daily-${dailyOpts.type}-${Date.now()}.png`);
    ctx.toast('দৈনিক কার্ড ডাউনলোড হয়েছে!', 'success');
  });
}

function renderThumbTab(body, ctx) {
  body.innerHTML = `
    <div class="studio-split">
      <div class="card stack">
        <h3 class="card-title">YouTube থাম্বনেইল ও Reels কভার</h3>
        <div class="grid-2">
          <div class="field">
            <label>মাপ</label>
            <select class="select" id="th-ratio">
              <option value="16:9" ${thumbOpts.ratio === '16:9' ? 'selected' : ''}>১৬:৯ (YouTube / Facebook)</option>
              <option value="9:16" ${thumbOpts.ratio === '9:16' ? 'selected' : ''}>৯:১৬ (Reels / Shorts কভার)</option>
            </select>
          </div>
          <div class="field">
            <label>ব্যাজ লেখা</label>
            <input class="input" id="th-badge" value="${thumbOpts.badge}" />
          </div>
        </div>
        <div class="field">
          <label>শিরোনাম (*হাইলাইট*)</label>
          <input class="input" id="th-head" value="${thumbOpts.headline}" />
        </div>
        <div class="field">
          <label>ব্যাকগ্রাউন্ড ছবি</label>
          <input type="file" accept="image/*" class="input" id="th-photo" />
        </div>
        <button class="btn btn-primary btn-lg" id="th-download">⬇️ PNG ডাউনলোড</button>
      </div>
      <div class="card studio-preview-sticky">
        <div class="canvas-stage"><canvas id="th-canvas"></canvas></div>
      </div>
    </div>
  `;
  const canvas = body.querySelector('#th-canvas');
  const redraw = () => renderThumbnail(canvas, thumbOpts, store.state.brand);
  redraw();

  body.querySelector('#th-ratio').addEventListener('change', (e) => { thumbOpts.ratio = e.target.value; redraw(); });
  body.querySelector('#th-badge').addEventListener('input', (e) => { thumbOpts.badge = e.target.value; redraw(); });
  body.querySelector('#th-head').addEventListener('input', (e) => { thumbOpts.headline = e.target.value; redraw(); });
  body.querySelector('#th-photo').addEventListener('change', async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    thumbOpts.photoDataUrl = await fileToDataUrl(f);
    redraw();
  });
  body.querySelector('#th-download').addEventListener('click', () => {
    downloadCanvasPng(canvas, `coloman-thumbnail-${Date.now()}.png`);
    ctx.toast('থাম্বনেইল ডাউনলোড হয়েছে!', 'success');
  });
}

function renderReelTab(body, ctx) {
  body.innerHTML = `
    <div class="studio-split">
      <div class="card stack">
        <div>
          <h3 class="card-title">🎬 ভিডিও ও রিল মেকার (ওয়াটারমার্ক মুক্ত)</h3>
          <p class="card-sub">ব্রাউজারেই অ্যানিমেটেড নিউজ রিল বানান, ভয়েসওভার রেকর্ড করুন ও WebM ভিডিও ডাউনলোড করুন</p>
        </div>

        <div class="grid-2">
          <div class="field">
            <label>ভিডিওর মাপ</label>
            <select class="select" id="rl-ratio">
              <option value="9:16" ${reelOpts.ratio === '9:16' ? 'selected' : ''}>৯:১৬ (Reels / Shorts)</option>
              <option value="16:9" ${reelOpts.ratio === '16:9' ? 'selected' : ''}>১৬:৯ (YouTube / FB)</option>
              <option value="1:1" ${reelOpts.ratio === '1:1' ? 'selected' : ''}>১:১ (স্কয়ার)</option>
            </select>
          </div>
          <div class="field">
            <label>রেন্ডার দৈর্ঘ্য (সেকেন্ড)</label>
            <input type="number" class="input" id="rl-dur" min="4" max="30" value="${reelOpts.duration}" />
          </div>
        </div>

        <div class="field">
          <label>ভিডিও হেডলাইন (*হাইলাইট*)</label>
          <textarea class="textarea" id="rl-head">${reelOpts.headline}</textarea>
        </div>
        <div class="field">
          <label>নিচের স্ক্রোলিং টিকার</label>
          <input class="input" id="rl-ticker" value="${reelOpts.ticker}" />
        </div>

        <div class="field">
          <label>ছবি বা ভিডিও ক্লিপ আপলোড করুন</label>
          <input type="file" accept="image/*,video/*" class="input" id="rl-media" />
        </div>

        <div class="row">
          <button class="btn" id="rl-voice-rec">🎤 ভয়েসওভার রেকর্ড</button>
          <span id="rl-voice-status" style="font-size:12.5px;color:var(--text-muted);">${reelAudioUrl ? 'ভয়েসওভার প্রস্তুত ✓' : 'মাইকে নিজের কণ্ঠ রেকর্ড করতে পারেন'}</span>
        </div>

        <div class="row">
          <button class="btn btn-primary btn-lg" id="rl-export">⏺️ ভিডিও রেন্ডার ও ডাউনলোড</button>
          <span id="rl-progress" class="chip chip-gold" style="display:none;">রেন্ডার হচ্ছে...</span>
        </div>
        <p style="margin:0;font-size:12px;color:var(--text-muted);">*টিপ: ভিডিও ফাইলটি সরাসরি আপনার ডিভাইসেই তৈরি ও সেভ হয় — সার্ভারে আপলোড হয় না।</p>
      </div>

      <div class="card studio-preview-sticky">
        <div class="row-between" style="margin-bottom:10px;">
          <span class="card-title">রিয়েল-টাইম অ্যানিমেশন প্রিভিউ</span>
          <span class="chip chip-green">${reelOpts.ratio}</span>
        </div>
        <div class="canvas-stage"><canvas id="rl-canvas"></canvas></div>
      </div>
    </div>
  `;

  const canvas = body.querySelector('#rl-canvas');
  let mediaEl = null;
  let imgEl = null;
  let startTime = performance.now();

  const updateCanvasSize = () => {
    if (reelOpts.ratio === '16:9') { canvas.width = 960; canvas.height = 540; }
    else if (reelOpts.ratio === '1:1') { canvas.width = 720; canvas.height = 720; }
    else { canvas.width = 540; canvas.height = 960; }
  };
  updateCanvasSize();

  const drawFrame = (now) => {
    const t = ((now - startTime) / 1000);
    const w = canvas.width;
    const h = canvas.height;
    const ctx2d = canvas.getContext('2d');
    const brand = store.state.brand;

    ctx2d.fillStyle = '#0B0D12';
    ctx2d.fillRect(0, 0, w, h);

    if (reelOpts.mediaType === 'video' && mediaEl && mediaEl.readyState >= 2) {
      drawCoverImage(ctx2d, mediaEl, 0, 0, w, h, 1 + 0.03 * Math.sin(t * 0.6), 0);
    } else if (reelOpts.mediaType === 'image' && imgEl) {
      drawCoverImage(ctx2d, imgEl, 0, 0, w, h, 1.04 + 0.04 * Math.sin(t * 0.5), 0);
    } else {
      const g = ctx2d.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#1C2333');
      g.addColorStop(0.55, '#0F172A');
      g.addColorStop(1, '#7F1D1D');
      ctx2d.fillStyle = g;
      ctx2d.fillRect(0, 0, w, h);
      ctx2d.fillStyle = 'rgba(255,255,255,0.08)';
      ctx2d.beginPath();
      ctx2d.arc(w * 0.5 + Math.sin(t * 0.9) * 50, h * 0.35, 110, 0, Math.PI * 2);
      ctx2d.fill();
    }

    // Bottom gradient
    const shade = ctx2d.createLinearGradient(0, h * 0.45, 0, h);
    shade.addColorStop(0, 'rgba(0,0,0,0)');
    shade.addColorStop(1, 'rgba(11,13,18,0.92)');
    ctx2d.fillStyle = shade;
    ctx2d.fillRect(0, h * 0.45, w, h * 0.55);

    // Official Logo
    drawOfficialLogoSync(ctx2d, brand, 24, 24, w > h ? 42 : 38, true);

    // Breaking pill pulsing
    const pulse = 0.78 + 0.22 * Math.sin(t * 6);
    ctx2d.save();
    ctx2d.globalAlpha = pulse;
    ctx2d.fillStyle = '#DC2626';
    roundRectPath(ctx2d, w - 148, 28, 122, 32, 6);
    ctx2d.fill();
    ctx2d.fillStyle = '#FFF';
    ctx2d.font = `800 15px ${BN_FONT}`;
    ctx2d.textAlign = 'center';
    ctx2d.textBaseline = 'middle';
    ctx2d.fillText('● সংবাদ', w - 87, 45);
    ctx2d.restore();

    // Animated headline
    const slideOffset = Math.max(0, 1 - t * 2) * 32;
    drawRichCenteredHeadline(
      ctx2d,
      reelOpts.headline,
      w / 2,
      h - (reelOpts.ratio === '16:9' ? 165 : 275) + slideOffset,
      w - 56,
      reelOpts.ratio === '16:9' ? 34 : 36,
      reelOpts.ratio === '16:9' ? 46 : 48,
      '#FFFFFF',
      '#FACC15',
      true
    );

    // Ticker bar
    const tickerH = 40;
    ctx2d.fillStyle = '#111827';
    ctx2d.fillRect(0, h - tickerH, w, tickerH);
    ctx2d.fillStyle = '#DC2626';
    ctx2d.fillRect(0, h - tickerH, w, 3);
    ctx2d.save();
    ctx2d.beginPath();
    ctx2d.rect(0, h - tickerH, w, tickerH);
    ctx2d.clip();
    ctx2d.font = `700 17px ${BN_FONT}`;
    ctx2d.fillStyle = '#FFFFFF';
    ctx2d.textBaseline = 'middle';
    ctx2d.textAlign = 'left';
    const textW = ctx2d.measureText(reelOpts.ticker).width + 80;
    const tx = w - ((t * 95) % (w + textW));
    ctx2d.fillText(reelOpts.ticker, tx, h - tickerH / 2 + 1);
    ctx2d.restore();

    if (document.body.contains(canvas)) {
      reelRaf = requestAnimationFrame(drawFrame);
    }
  };
  reelRaf = requestAnimationFrame(drawFrame);

  body.querySelector('#rl-ratio').addEventListener('change', (e) => { reelOpts.ratio = e.target.value; updateCanvasSize(); });
  body.querySelector('#rl-dur').addEventListener('input', (e) => { reelOpts.duration = Math.max(4, Math.min(30, Number(e.target.value) || 8)); });
  body.querySelector('#rl-head').addEventListener('input', (e) => { reelOpts.headline = e.target.value; });
  body.querySelector('#rl-ticker').addEventListener('input', (e) => { reelOpts.ticker = e.target.value; });

  body.querySelector('#rl-media').addEventListener('change', async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.type.startsWith('video/')) {
      const url = URL.createObjectURL(f);
      mediaEl = document.createElement('video');
      mediaEl.src = url;
      mediaEl.muted = true;
      mediaEl.loop = true;
      await mediaEl.play().catch(() => undefined);
      reelOpts.mediaType = 'video';
    } else {
      const url = await fileToDataUrl(f);
      imgEl = await loadImage(url);
      reelOpts.mediaType = 'image';
    }
    startTime = performance.now();
  });

  // Simple mic voiceover recorder
  let voiceRec = null;
  let voiceChunks = [];
  body.querySelector('#rl-voice-rec').addEventListener('click', async () => {
    const btn = body.querySelector('#rl-voice-rec');
    const st = body.querySelector('#rl-voice-status');
    if (voiceRec && voiceRec.state === 'recording') {
      voiceRec.stop();
      btn.textContent = '🎤 ভয়েসওভার রেকর্ড';
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      voiceChunks = [];
      voiceRec = new MediaRecorder(stream);
      voiceRec.ondataavailable = (ev) => { if (ev.data.size) voiceChunks.push(ev.data); };
      voiceRec.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(voiceChunks, { type: 'audio/webm' });
        reelAudioUrl = URL.createObjectURL(blob);
        st.textContent = 'ভয়েসওভার রেকর্ড হয়েছে ✓';
        ctx.toast('ভয়েসওভার প্রস্তুত!', 'success');
      };
      voiceRec.start();
      btn.textContent = '⏹️ রেকর্ড থামান';
      st.textContent = 'রেকর্ডিং চলছে...';
    } catch {
      ctx.toast('মাইক্রোফোন অনুমতি পাওয়া যায়নি');
    }
  });

  body.querySelector('#rl-export').addEventListener('click', () => {
    if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
      return ctx.toast('এই ব্রাউজারে ভিডিও রেকর্ডিং সাপোর্ট নেই');
    }
    const progress = body.querySelector('#rl-progress');
    const btn = body.querySelector('#rl-export');
    progress.style.display = 'inline-flex';
    btn.disabled = true;
    startTime = performance.now();

    const stream = canvas.captureStream(30);
    const recorder = new MediaRecorder(stream, { mimeType: MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm' });
    const chunks = [];
    recorder.ondataavailable = (ev) => { if (ev.data.size) chunks.push(ev.data); };
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `coloman-reel-${Date.now()}.webm`;
      a.click();
      progress.style.display = 'none';
      btn.disabled = false;
      ctx.toast('ভিডিও রিল ডাউনলোড হয়েছে!', 'success');
    };
    recorder.start();
    const totalMs = reelOpts.duration * 1000;
    const tStart = Date.now();
    const timer = setInterval(() => {
      const pct = Math.min(100, Math.round(((Date.now() - tStart) / totalMs) * 100));
      progress.textContent = `রেন্ডার হচ্ছে... ${pct}%`;
      if (pct >= 100) {
        clearInterval(timer);
        if (recorder.state === 'recording') recorder.stop();
      }
    }, 250);
  });
}
