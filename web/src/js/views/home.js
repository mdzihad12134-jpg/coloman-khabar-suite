import { store } from '../state.js';

export function renderHome(container, ctx) {
  const s = store.state;
  const b = s.brand;

  container.innerHTML = `
    <div class="home-hero">
      <div class="logo-pill lg">
        <img src="${b.logoDataUrl || '/assets/coloman-logo-trim.png'}" alt="চলমান খবর সন্দ্বীপ" />
      </div>
      <h1>আজ কী করতে চান?</h1>
      <p>কোনো জটিল মেনু নেই — নিচের যেকোনো একটি বড় বাটনে চাপলেই কাজ শুরু হবে।</p>
    </div>

    <div class="big-grid">
      <button class="big-card c-live" data-open="cam:news">
        <div class="big-ico">🔴</div>
        <div>
          <h2>লাইভ ক্যামেরা</h2>
          <p>খবরের লাইভ, টিকার, লোগো ও ২য় ফোন ক্যামেরা</p>
        </div>
      </button>

      <button class="big-card c-sports" data-open="cam:sports">
        <div class="big-ico">⚽</div>
        <div>
          <h2>খেলা লাইভ</h2>
          <p>ফুটবল, ক্রিকেট, ব্যাডমিন্টন, ভলিবল ও রিপ্লে</p>
        </div>
      </button>

      <button class="big-card c-photo" data-open="studio:photocard">
        <div class="big-ico">🖼️</div>
        <div>
          <h2>ফটোকার্ড বানান</h2>
          <p>আপনার আসল ফ্রেমে বার ও তারিখসহ HD কার্ড</p>
        </div>
      </button>

      <button class="big-card c-fixture" data-open="sports:fixture">
        <div class="big-ico">⚔️</div>
        <div>
          <h2>ফিক্সচার পোস্টার</h2>
          <p>দুই দলের জার্সি রং দিয়ে VS পোস্টার PNG</p>
        </div>
      </button>
    </div>

    <div class="mini-tools-wrap">
      <div class="mini-tools-label">আরও টুলস</div>
      <div class="mini-tools-grid">
        <button class="mini-tool" data-go="studio:daily">🌅 দৈনিক কার্ড</button>
        <button class="mini-tool" data-go="studio:video">🎬 ভিডিও রিল</button>
        <button class="mini-tool" data-go="live:golive">📡 FB / YT সেটআপ</button>
        <button class="mini-tool" data-go="sports:camera">📷 ৮ ক্যামেরা QR</button>
        <button class="mini-tool" data-go="epaper">🗞️ ই-পেপার</button>
        <button class="mini-tool" data-go="brand">⚙️ সেটিংস</button>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-open]').forEach((el) => {
    el.addEventListener('click', () => {
      const [page, sub] = el.dataset.open.split(':');
      ctx.navigate(page, sub);
    });
  });

  container.querySelectorAll('[data-go]').forEach((el) => {
    el.addEventListener('click', () => {
      const [page, sub] = el.dataset.go.split(':');
      ctx.navigate(page, sub);
    });
  });
}
