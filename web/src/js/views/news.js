import { store } from '../state.js';
import { SANDWIP_UNIONS, NEWS_CATEGORIES, formatBanglaDate } from '../i18n.js';
import { fileToDataUrl, downloadCanvasPng, drawBrandBadge, drawWrappedText, BN_FONT } from '../canvas-utils.js';

export function renderDesk(container, ctx) {
  const s = store.state;
  container.innerHTML = `
    <div class="row-between" style="margin-bottom:14px;">
      <div>
        <h2 style="margin:0;font-size:20px;">📰 নিউজ ডেস্ক ও সন্দ্বীপ ফিড</h2>
        <p style="margin:2px 0 0;font-size:13px;color:var(--text-muted);">১-ক্লিকে ফটোকার্ড বানান, লাইভ টিকারে পাঠান অথবা ফেসবুক ক্যাপশন কপি করুন</p>
      </div>
      <button class="btn btn-primary" id="nd-add">+ নতুন খবর যোগ</button>
    </div>

    <div class="grid-2" style="grid-template-columns:1.5fr 1fr;align-items:start;">
      <div class="stack">
        ${s.news.map((n) => `
          <div class="card">
            <div class="row-between">
              <div class="row">
                <span class="chip chip-red">${n.union}</span>
                <span class="chip">${NEWS_CATEGORIES.find((c) => c.id === n.category)?.bn || 'সন্দ্বীপ'}</span>
                <span class="chip" style="font-weight:500;">${n.createdAt}</span>
              </div>
              <button class="btn btn-sm btn-ghost" data-del="${n.id}">🗑️</button>
            </div>
            <h3 style="margin:10px 0 4px;font-size:16px;">${n.title.replace(/\*/g, '')}</h3>
            <p style="margin:0 0 12px;font-size:13px;color:var(--text-muted);">${n.summary}</p>
            <div class="row">
              <button class="btn btn-sm btn-primary" data-card="${n.id}">🖼️ ফটোকার্ড</button>
              <button class="btn btn-sm ${n.inTicker ? 'btn-gold' : ''}" data-ticker="${n.id}">${n.inTicker ? '✓ টিকারে চালু' : '+ টিকারে দিন'}</button>
              <button class="btn btn-sm" data-copy="${n.id}">📋 FB পোস্ট কপি</button>
            </div>
          </div>
        `).join('')}
      </div>

      <div class="stack">
        <div class="card stack">
          <h3 class="card-title">🔗 চ্যানেল অটোমেশন সংযোগ</h3>
          <p class="card-sub">আপনার নিজস্ব Facebook, YouTube, Telegram Bot ও RSS কনফিগারেশন সংরক্ষণ করে রাখুন</p>
          <div class="field"><label>Facebook Page লিংক</label><input class="input" id="cn-fb" value="${s.brand.facebookUrl}" /></div>
          <div class="field"><label>YouTube Stream Key (ঐচ্ছিক)</label><input class="input" type="password" id="cn-yt" value="${s.connections.ytStreamKey}" placeholder="xxxx-xxxx-xxxx" /></div>
          <div class="field"><label>Telegram Bot Token (ঐচ্ছিক)</label><input class="input" type="password" id="cn-tg" value="${s.connections.telegramBotToken}" placeholder="123456:ABC..." /></div>
          <div class="field"><label>RSS নিউজ ফিড URL</label><input class="input" id="cn-rss" value="${s.connections.rssFeedUrl}" placeholder="https://example.com/feed" /></div>
          <label class="checkbox-row"><input type="checkbox" id="cn-cmt" ${s.connections.fbAutoCommentLink ? 'checked' : ''} /> পোস্টের প্রথম কমেন্টে লিংক রাখার নোট অন</label>
          <button class="btn btn-success" id="cn-save">সংযোগ তথ্য সেভ করুন</button>
          <p style="margin:0;font-size:11.5px;color:var(--text-muted);">নোট: অটো-পোস্টিং চালু করতে ভবিষ্যতে নিরাপদ ব্যাকএন্ড সার্ভারে এই টোকেনগুলো যুক্ত করতে পারবেন।</p>
        </div>
      </div>
    </div>
  `;

  container.querySelector('#nd-add').addEventListener('click', () => {
    ctx.openModal(`
      <h3 style="margin-top:0;">নতুন খবর যোগ করুন</h3>
      <div class="stack">
        <div class="field"><label>শিরোনাম (*হাইলাইট*)</label><textarea class="textarea" id="an-title" placeholder="সন্দ্বীপে আজ *বড় খবর*"></textarea></div>
        <div class="field"><label>সংক্ষিপ্ত বিবরণ</label><textarea class="textarea" id="an-sum"></textarea></div>
        <div class="grid-2">
          <div class="field"><label>ইউনিয়ন</label><select class="select" id="an-union">${SANDWIP_UNIONS.map((u) => `<option value="${u}">${u}</option>`).join('')}</select></div>
          <div class="field"><label>ক্যাটাগরি</label><select class="select" id="an-cat">${NEWS_CATEGORIES.map((c) => `<option value="${c.id}">${c.bn}</option>`).join('')}</select></div>
        </div>
        <label class="checkbox-row"><input type="checkbox" id="an-tick" checked /> লাইভ টিকারে দেখান</label>
        <button class="btn btn-primary" id="an-save">খবর সেভ করুন</button>
      </div>
    `, (m) => {
      m.querySelector('#an-save').addEventListener('click', () => {
        const title = m.querySelector('#an-title').value.trim();
        if (!title) return;
        store.update((st) => {
          st.news.unshift({
            id: `n_${Date.now()}`,
            title,
            summary: m.querySelector('#an-sum').value.trim() || 'বিস্তারিত তথ্য শীঘ্রই আসছে।',
            union: m.querySelector('#an-union').value,
            category: m.querySelector('#an-cat').value,
            reporter: st.brand.defaultReporter,
            credit: st.brand.defaultCredit,
            inTicker: m.querySelector('#an-tick').checked,
            featured: false,
            createdAt: formatBanglaDate()
          });
        });
        ctx.closeModal();
        ctx.toast('নতুন খবর যোগ হয়েছে!', 'success');
      });
    });
  });

  container.querySelectorAll('[data-del]').forEach((b) => {
    b.addEventListener('click', () => {
      store.update((st) => { st.news = st.news.filter((n) => n.id !== b.dataset.del); });
    });
  });

  container.querySelectorAll('[data-ticker]').forEach((b) => {
    b.addEventListener('click', () => {
      store.update((st) => {
        const item = st.news.find((n) => n.id === b.dataset.ticker);
        if (item) item.inTicker = !item.inTicker;
      });
    });
  });

  container.querySelectorAll('[data-card]').forEach((b) => {
    b.addEventListener('click', () => {
      const item = store.state.news.find((n) => n.id === b.dataset.card);
      if (!item) return;
      store.update((st) => {
        st.studioDraft.headline = item.title;
        st.studioDraft.subheadline = item.summary;
        st.studioDraft.union = item.union;
      });
      ctx.navigate('studio', 'photocard');
    });
  });

  container.querySelectorAll('[data-copy]').forEach((b) => {
    b.addEventListener('click', () => {
      const item = store.state.news.find((n) => n.id === b.dataset.copy);
      if (!item) return;
      const txt = `${item.title.replace(/\*/g, '')}\n\n${item.summary}\n\n📍 ${item.union}, সন্দ্বীপ\n#চলমানখবর #সন্দ্বীপ #Sandwip`;
      navigator.clipboard?.writeText(txt).then(() => ctx.toast('ফেসবুক পোস্ট কপি হয়েছে!', 'success'));
    });
  });

  container.querySelector('#cn-save').addEventListener('click', () => {
    store.update((st) => {
      st.brand.facebookUrl = container.querySelector('#cn-fb').value.trim();
      st.connections.ytStreamKey = container.querySelector('#cn-yt').value.trim();
      st.connections.telegramBotToken = container.querySelector('#cn-tg').value.trim();
      st.connections.rssFeedUrl = container.querySelector('#cn-rss').value.trim();
      st.connections.fbAutoCommentLink = container.querySelector('#cn-cmt').checked;
    }, { render: false });
    ctx.toast('চ্যানেল সংযোগ তথ্য সংরক্ষিত হয়েছে!', 'success');
  });
}

export function renderEpaper(container, ctx) {
  const s = store.state;
  const b = s.brand;
  container.innerHTML = `
    <div class="row-between no-print" style="margin-bottom:16px;">
      <div>
        <h2 style="margin:0;font-size:20px;">🗞️ ${b.nameBn} ${b.locationTag} — ই-পেপার</h2>
        <p style="margin:2px 0 0;font-size:13px;color:var(--text-muted);">যেকোনো সংবাদে ক্লিক করলে আলাদা ক্লিপিং কার্ড হিসেবে PNG ডাউনলোড করতে পারবেন</p>
      </div>
      <div class="row">
        <button class="btn btn-primary" id="ep-print">🖨️ PDF / প্রিন্ট</button>
      </div>
    </div>

    <div class="epaper-sheet">
      <div class="epaper-masthead">
        <div style="display:flex;justify-content:center;align-items:center;gap:12px;">
          <img src="${b.logoDataUrl || '/assets/coloman-logo-trim.png'}" alt="চলমান খবর সন্দ্বীপ" style="height:68px;width:auto;object-fit:contain;" />
        </div>
        <div style="font-size:13px;color:#4B5563;margin-top:8px;">${b.tagline}</div>
        <div class="epaper-meta">
          <span>সংখ্যা: ${s.epaperMeta.editionNo}</span>
          <span>${formatBanglaDate()}</span>
          <span>${s.epaperMeta.priceLine}</span>
        </div>
      </div>

      <div class="epaper-columns">
        ${s.news.map((n, idx) => `
          <article class="epaper-article ${idx === 0 ? 'lead' : ''}" data-clip="${n.id}">
            <div style="font-size:11px;font-weight:700;color:#DC2626;margin-bottom:4px;">${n.union} • ${n.reporter}</div>
            <h3>${n.title.replace(/\*/g, '')}</h3>
            <p>${n.summary} বিস্তারিত জানতে এবং সর্বশেষ আপডেট পেতে চলমান খবর সন্দ্বীপের ফেসবুক পেজে চোখ রাখুন।</p>
          </article>
        `).join('')}
      </div>

      <div style="margin-top:20px;padding-top:10px;border-top:2px solid #111827;text-align:center;font-size:12px;color:#4B5563;">
        ${s.epaperMeta.editor} • ${b.website}
      </div>
    </div>
  `;

  container.querySelector('#ep-print').addEventListener('click', () => window.print());

  container.querySelectorAll('[data-clip]').forEach((art) => {
    art.addEventListener('click', () => {
      const item = s.news.find((n) => n.id === art.dataset.clip);
      if (!item) return;
      ctx.openModal(`
        <h3 style="margin-top:0;">সংবাদ ক্লিপিং</h3>
        <div style="background:#FAF7F0;padding:10px;border-radius:10px;text-align:center;">
          <canvas id="ep-clip-canvas" style="max-width:100%;height:auto;"></canvas>
        </div>
        <div class="row" style="margin-top:12px;">
          <button class="btn btn-primary" id="ep-clip-dl">⬇️ ক্লিপিং PNG ডাউনলোড</button>
        </div>
      `, async (m) => {
        const cv = m.querySelector('#ep-clip-canvas');
        cv.width = 900; cv.height = 560;
        const c = cv.getContext('2d');
        c.fillStyle = '#FAF7F0'; c.fillRect(0, 0, 900, 560);
        c.strokeStyle = '#111827'; c.lineWidth = 4; c.strokeRect(20, 20, 860, 520);
        await drawBrandBadge(c, b, 46, 36, 0.85);
        c.fillStyle = '#DC2626'; c.font = `700 22px ${BN_FONT}`; c.textAlign = 'right';
        c.fillText(`${item.union} • ${formatBanglaDate()}`, 850, 72);
        c.fillStyle = '#111827'; c.fillRect(46, 122, 808, 2);
        const y1 = drawWrappedText(c, item.title.replace(/\*/g, ''), 46, 152, 808, `800 36px ${BN_FONT}`, 50, '#991B1B', 'left');
        drawWrappedText(c, item.summary, 46, y1 + 18, 808, `500 24px ${BN_FONT}`, 38, '#1F2937', 'left');
        c.fillStyle = '#6B7280'; c.font = `600 18px ${BN_FONT}`; c.textAlign = 'left';
        c.fillText(b.website, 46, 514);
        m.querySelector('#ep-clip-dl').addEventListener('click', () => {
          downloadCanvasPng(cv, `coloman-clipping-${Date.now()}.png`);
          ctx.toast('ক্লিপিং ডাউনলোড হয়েছে!', 'success');
        });
      });
    });
  });
}

export function renderBrand(container, ctx) {
  const s = store.state;
  const b = s.brand;
  container.innerHTML = `
    <div class="grid-2">
      <div class="card stack">
        <h3 class="card-title">🎨 ব্র্যান্ড কিট (চলমান খবর সন্দ্বীপ)</h3>
        <p class="card-sub">এখানে একবার বদলালেই ফটোকার্ড, ভিডিও, লাইভ ক্যামেরা, স্পোর্টস স্কোরবোর্ড ও ই-পেপারে অটো আপডেট হবে</p>
        <div class="grid-2">
          <div class="field"><label>বাম অংশ</label><input class="input" id="br-left" value="${b.splitLeft}" /></div>
          <div class="field"><label>ডান অংশ</label><input class="input" id="br-right" value="${b.splitRight}" /></div>
        </div>
        <div class="grid-2">
          <div class="field"><label>এলাকা ট্যাগ</label><input class="input" id="br-loc" value="${b.locationTag}" /></div>
          <div class="field"><label>ডিফল্ট রিপোর্টার</label><input class="input" id="br-rep" value="${b.defaultReporter}" /></div>
        </div>
        <div class="field"><label>স্লোগান</label><input class="input" id="br-tag" value="${b.tagline}" /></div>
        <div class="field"><label>ওয়েবসাইট / পেজ ঠিকানা</label><input class="input" id="br-web" value="${b.website}" /></div>
        <div class="grid-2">
          <div class="field"><label>প্রাথমিক রং (Red)</label><input class="input" type="color" id="br-pcol" value="${b.primaryColor}" style="height:44px;" /></div>
          <div class="field"><label>ডিফল্ট ক্রেডিট লেখা</label><input class="input" id="br-cred" value="${b.defaultCredit}" /></div>
        </div>
        <div class="field"><label>স্পনসর / বিজ্ঞাপন লেখা</label><input class="input" id="br-ad" value="${b.adText}" /></div>
        <div class="field"><label>নিজস্ব লোগো PNG আপলোড (ঐচ্ছিক)</label><input class="input" type="file" accept="image/*" id="br-logo" /></div>
        <div class="row">
          <button class="btn btn-primary" id="br-save">ব্র্যান্ড সেভ করুন</button>
          <button class="btn btn-ghost" id="br-clear-logo">কাস্টম লোগো সরান</button>
        </div>
      </div>

      <div class="stack">
        <div class="card stack">
          <h3 class="card-title">প্রিভিউ ও অ্যাপ সেটিংস</h3>
          <div style="background:#FFFFFF;padding:24px;border-radius:14px;text-align:center;">
            <img src="${b.logoDataUrl || '/assets/coloman-logo-trim.png'}" alt="চলমান খবর" style="height:66px;width:auto;object-fit:contain;" />
            <div style="margin-top:10px;font-size:13px;color:#111827;font-weight:700;">${b.locationTag} • ${b.website}</div>
          </div>
          <div class="row">
            <button class="btn" id="st-theme">${s.theme === 'dark' ? '☀️ লাইট মোড' : '🌙 ডার্ক মোড'}</button>
            <button class="btn" id="st-lang">${s.lang === 'bn' ? 'Switch to English' : 'বাংলায় দেখুন'}</button>
          </div>
        </div>

        <div class="card stack">
          <h3 class="card-title">ব্যাকআপ ও রিসেট</h3>
          <div class="row">
            <button class="btn" id="st-export">⬇️ ব্যাকআপ JSON</button>
            <label class="btn" style="margin:0;">
              ⬆️ রিস্টোর JSON
              <input type="file" accept="application/json" id="st-import" hidden />
            </label>
            <button class="btn btn-ghost" id="st-reset">ডিফল্ট রিসেট</button>
          </div>
        </div>
      </div>
    </div>
  `;

  container.querySelector('#br-save').addEventListener('click', () => {
    store.update((st) => {
      st.brand.splitLeft = container.querySelector('#br-left').value.trim() || 'চলমান';
      st.brand.splitRight = container.querySelector('#br-right').value.trim() || 'খবর';
      st.brand.nameBn = `${st.brand.splitLeft} ${st.brand.splitRight}`;
      st.brand.locationTag = container.querySelector('#br-loc').value.trim() || 'সন্দ্বীপ';
      st.brand.defaultReporter = container.querySelector('#br-rep').value.trim();
      st.brand.tagline = container.querySelector('#br-tag').value.trim();
      st.brand.website = container.querySelector('#br-web').value.trim();
      st.brand.primaryColor = container.querySelector('#br-pcol').value;
      st.brand.defaultCredit = container.querySelector('#br-cred').value.trim();
      st.brand.adText = container.querySelector('#br-ad').value.trim();
    });
    document.documentElement.style.setProperty('--brand', store.state.brand.primaryColor);
    ctx.toast('ব্র্যান্ড কিট আপডেট হয়েছে!', 'success');
  });

  container.querySelector('#br-logo').addEventListener('change', async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const url = await fileToDataUrl(f);
    store.update((st) => { st.brand.logoDataUrl = url; });
    ctx.toast('কাস্টম লোগো সেভ হয়েছে!', 'success');
  });

  container.querySelector('#br-clear-logo').addEventListener('click', () => {
    store.update((st) => { st.brand.logoDataUrl = ''; });
    ctx.toast('চলমান খবর ডিফল্ট লোগো ফিরে এসেছে');
  });

  container.querySelector('#st-theme').addEventListener('click', () => ctx.toggleTheme());
  container.querySelector('#st-lang').addEventListener('click', () => ctx.toggleLang());

  container.querySelector('#st-export').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(store.state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `coloman-khabar-backup-${Date.now()}.json`;
    a.click();
    ctx.toast('ব্যাকআপ ডাউনলোড হয়েছে!', 'success');
  });

  container.querySelector('#st-import').addEventListener('change', async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const parsed = JSON.parse(await f.text());
      store.applyRemote(parsed);
      ctx.toast('ব্যাকআপ রিস্টোর হয়েছে!', 'success');
    } catch {
      ctx.toast('সঠিক JSON ফাইল নয়');
    }
  });

  container.querySelector('#st-reset').addEventListener('click', () => {
    store.resetAll();
    ctx.toast('ডিফল্ট সেটিংসে ফিরে গেছে');
  });
}
