import { formatBanglaDate, formatBanglaDayOnly, formatBanglaDateOnly } from './i18n.js';
import { renderQrToContext } from './qr.js';

export const BN_FONT = "'Hind Siliguri', 'Noto Sans Bengali', 'Kohinoor Bangla', 'Bangla Sangam MN', sans-serif";
export const OFFICIAL_LOGO_URL = '/assets/coloman-logo-trim.png';
export const OFFICIAL_FRAME_URL = '/assets/coloman-photocard-frame.png';

const imgCache = new Map();

export function loadImage(src) {
  if (!src) return Promise.resolve(null);
  if (imgCache.has(src)) return Promise.resolve(imgCache.get(src));
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (src.startsWith('/')) imgCache.set(src, img);
      resolve(img);
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function drawCoverImage(ctx, img, x, y, w, h, zoom = 1, offsetY = 0) {
  if (!img) {
    const grad = ctx.createLinearGradient(x, y, x + w, y + h);
    grad.addColorStop(0, '#1E293B');
    grad.addColorStop(1, '#0F172A');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.font = `700 ${Math.max(18, Math.round(w * 0.042))}px ${BN_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('এখানে সংবাদের ছবি দিন', x + w / 2, y + h / 2);
    return;
  }
  const ir = img.width / img.height;
  const br = w / h;
  let sw, sh;
  if (ir > br) {
    sh = img.height / zoom;
    sw = sh * br;
  } else {
    sw = img.width / zoom;
    sh = sw / br;
  }
  const sx = (img.width - sw) / 2;
  const sy = Math.max(0, Math.min(img.height - sh, (img.height - sh) / 2 + (offsetY * img.height) / 100));
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

export function drawHalftone(ctx, x, y, w, h, color = 'rgba(17,24,39,0.06)', step = 20, radius = 2.6) {
  ctx.save();
  ctx.fillStyle = color;
  for (let py = y + step / 2; py < y + h; py += step) {
    for (let px = x + step / 2; px < x + w; px += step) {
      ctx.beginPath();
      ctx.arc(px, py, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawSandwipSilhouette(ctx, x, y, scale, fill = 'rgba(255,255,255,0.12)', stroke = null) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.moveTo(42, 0);
  ctx.bezierCurveTo(68, 12, 88, 52, 92, 96);
  ctx.bezierCurveTo(98, 145, 114, 195, 106, 240);
  ctx.bezierCurveTo(96, 272, 74, 286, 56, 276);
  ctx.bezierCurveTo(40, 250, 28, 212, 18, 168);
  ctx.bezierCurveTo(10, 125, 4, 80, 14, 42);
  ctx.bezierCurveTo(20, 18, 30, 4, 42, 0);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws the user's REAL official logo PNG (with crisp optional white pill backdrop on dark cards)
 */
export async function drawOfficialLogo(ctx, brand, x, y, height = 66, opts = {}) {
  const { align = 'left', withPill = true } = opts;
  const img = await loadImage(brand?.logoDataUrl || OFFICIAL_LOGO_URL);
  if (!img) return;
  const ratio = img.width / img.height;
  const targetH = height;
  const targetW = targetH * ratio;
  const drawX = align === 'center' ? x - targetW / 2 : align === 'right' ? x - targetW : x;

  ctx.save();
  if (withPill) {
    ctx.fillStyle = 'rgba(255,255,255,0.96)';
    ctx.shadowColor = 'rgba(0,0,0,0.28)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 4;
    roundRectPath(ctx, drawX - 12, y - 8, targetW + 24, targetH + 16, 10);
    ctx.fill();
    ctx.shadowColor = 'transparent';
  }
  ctx.drawImage(img, drawX, y, targetW, targetH);
  ctx.restore();
}

// Synchronous cached logo drawer (for requestAnimationFrame video loops)
export function drawOfficialLogoSync(ctx, brand, x, y, height = 56, withPill = true) {
  const src = brand?.logoDataUrl || OFFICIAL_LOGO_URL;
  let img = imgCache.get(src);
  if (!img) {
    loadImage(src);
    return;
  }
  const targetW = height * (img.width / img.height);
  ctx.save();
  if (withPill) {
    ctx.fillStyle = 'rgba(255,255,255,0.96)';
    roundRectPath(ctx, x - 10, y - 6, targetW + 20, height + 12, 8);
    ctx.fill();
  }
  ctx.drawImage(img, x, y, targetW, height);
  ctx.restore();
}

// Legacy alias
export async function drawBrandBadge(ctx, brand, x, y, scale = 1) {
  await drawOfficialLogo(ctx, brand, x, y, Math.round(58 * scale), { withPill: true });
}

export function tokenizeHeadline(text) {
  const parts = [];
  const regex = /(\*[^*]+\*)/g;
  let last = 0;
  let match;
  while ((match = regex.exec(text || '')) !== null) {
    if (match.index > last) {
      parts.push({ text: text.slice(last, match.index), highlight: false });
    }
    parts.push({ text: match[1].slice(1, -1), highlight: true });
    last = match.index + match[0].length;
  }
  if (last < (text || '').length) parts.push({ text: text.slice(last), highlight: false });

  const words = [];
  for (const part of parts) {
    const segs = part.text.split(/(\s+)/);
    for (const s of segs) {
      if (s.length) words.push({ text: s, highlight: part.highlight, isSpace: /^\s+$/.test(s) });
    }
  }
  return words;
}

export function drawRichCenteredHeadline(ctx, text, cx, startY, maxWidth, fontSize, lineHeight, baseColor, highlightColor, shadow = true) {
  ctx.save();
  ctx.font = `800 ${fontSize}px ${BN_FONT}`;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';

  const words = tokenizeHeadline(text);
  const lines = [];
  let current = [];
  let curW = 0;

  for (const w of words) {
    const ww = ctx.measureText(w.text).width;
    if (!w.isSpace && curW + ww > maxWidth && current.length) {
      while (current.length && current[current.length - 1].isSpace) {
        curW -= ctx.measureText(current.pop().text).width;
      }
      lines.push({ tokens: current, width: curW });
      current = [w];
      curW = ww;
    } else {
      if (current.length === 0 && w.isSpace) continue;
      current.push(w);
      curW += ww;
    }
  }
  if (current.length) {
    while (current.length && current[current.length - 1].isSpace) {
      curW -= ctx.measureText(current.pop().text).width;
    }
    lines.push({ tokens: current, width: curW });
  }

  let y = startY;
  for (const line of lines) {
    let x = cx - line.width / 2;
    for (const tok of line.tokens) {
      if (shadow) {
        ctx.shadowColor = 'rgba(0,0,0,0.48)';
        ctx.shadowBlur = 12;
        ctx.shadowOffsetY = 3;
      }
      ctx.fillStyle = tok.highlight ? highlightColor : baseColor;
      ctx.fillText(tok.text, x, y);
      x += ctx.measureText(tok.text).width;
    }
    y += lineHeight;
  }
  ctx.restore();
  return y;
}

export function drawWrappedText(ctx, text, x, y, maxWidth, font, lineHeight, color, align = 'left') {
  ctx.save();
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  const words = String(text || '').split(/\s+/);
  let line = '';
  let cy = y;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = w;
      cy += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, cy);
    cy += lineHeight;
  }
  ctx.restore();
  return cy;
}

export function downloadCanvasPng(canvas, filename) {
  const link = document.createElement('a');
  link.download = filename.endsWith('.png') ? filename : `${filename}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export function getAspectDims(aspect) {
  switch (aspect) {
    case '1:1': return { w: 1080, h: 1080 };
    case '9:16': return { w: 1080, h: 1920 };
    case '16:9': return { w: 1280, h: 720 };
    default: return { w: 1080, h: 1350 };
  }
}

function drawDateOnlyFooterBar(ctx, w, h, dayText, dateOnlyText, barColor = '#7F1D1D') {
  ctx.fillStyle = barColor;
  ctx.fillRect(0, h - 58, w, 58);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 24px ${BN_FONT}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(dayText, 44, h - 29);
  ctx.textAlign = 'right';
  ctx.fillText(dateOnlyText, w - 44, h - 29);
}

/**
 * Main Photocard Renderer — default 'coloman-signature' uses the USER'S EXACT OFFICIAL FRAME PNG!
 * Bottom strip shows ONLY Day (left) & Full Date with Year (right).
 */
export async function renderPhotocard(canvas, draft, brand) {
  const isOfficial = draft.template === 'coloman-signature';
  const { w, h } = isOfficial ? { w: 1080, h: 1080 } : getAspectDims(draft.aspect);
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  const [photo, photo2, frameImg] = await Promise.all([
    loadImage(draft.photoDataUrl),
    loadImage(draft.photo2DataUrl),
    isOfficial ? loadImage(OFFICIAL_FRAME_URL) : Promise.resolve(null)
  ]);

  const primary = brand.primaryColor || '#DC2626';
  const secondary = brand.secondaryColor || '#111827';
  const highlight = brand.highlightColor || '#FACC15';
  const dayText = formatBanglaDayOnly();
  const dateOnlyText = formatBanglaDateOnly();
  const hScale = (draft.headlineScale || 100) / 100;
  const sScale = (draft.subScale || 100) / 100;

  if (isOfficial && frameImg) {
    // 1. White backdrop + user's photo placed BEHIND the exact transparent tilted cutout
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
    drawCoverImage(ctx, photo, 136, 178, 808, 514, draft.photoZoom || 1, draft.photoOffsetY || 0);

    // 2. Official Coloman Khabar Sandwip Frame PNG on top (pixel-perfect hole, credit tab, logo, map & bottom strip!)
    ctx.drawImage(frameImg, 0, 0, w, h);

    // 3. Headline centered inside the big clean red lower area (y: 706 .. 955)
    const hSize = Math.round(58 * hScale);
    const hasSub = Boolean(draft.subheadline?.trim());
    const startY = hasSub ? 718 : 744;
    const afterH = drawRichCenteredHeadline(
      ctx,
      draft.headline,
      w / 2,
      startY,
      w - 116,
      hSize,
      hSize * 1.28,
      '#FFFFFF',
      highlight,
      true
    );
    if (hasSub) {
      drawWrappedText(
        ctx,
        draft.subheadline,
        w / 2,
        Math.min(afterH + 8, 922),
        w - 150,
        `600 ${Math.round(25 * sScale)}px ${BN_FONT}`,
        Math.round(33 * sScale),
        'rgba(255,255,255,0.92)',
        'center'
      );
    }

    // 4. Bottom strip: ONLY Day on LEFT & Date with Year on RIGHT (inside the frame's exact y=988..1026 bar)
    ctx.save();
    ctx.font = `800 23px ${BN_FONT}`;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFFFFF';
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 4;
    ctx.textAlign = 'left';
    ctx.fillText(dayText, 56, 1007);
    ctx.textAlign = 'right';
    ctx.fillText(dateOnlyText, w - 56, 1007);
    ctx.restore();

    if (draft.showQr) {
      ctx.fillStyle = '#FFFFFF';
      roundRectPath(ctx, w - 130, 868, 92, 92, 10);
      ctx.fill();
      renderQrToContext(ctx, brand.facebookUrl || 'https://facebook.com/Coloman.Khabar.Sandwip', w - 124, 874, 80);
    }
    if (draft.showAd && brand.adText) {
      ctx.fillStyle = 'rgba(17,24,39,0.92)';
      roundRectPath(ctx, 180, 942, w - 360, 38, 19);
      ctx.fill();
      ctx.fillStyle = '#FDE68A';
      ctx.font = `700 18px ${BN_FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(brand.adText, w / 2, 961);
    }
    return;
  }

  // ===== ALTERNATE STUDIO TEMPLATES (also use the real official logo + Day/Date footer) =====
  if (draft.template === 'tv-red-band') {
    if (photo2) {
      drawCoverImage(ctx, photo, 0, 0, w / 2 - 3, h * 0.68, draft.photoZoom, draft.photoOffsetY);
      drawCoverImage(ctx, photo2, w / 2 + 3, 0, w / 2 - 3, h * 0.68, 1, 0);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(w / 2 - 3, 0, 6, h * 0.68);
    } else {
      drawCoverImage(ctx, photo, 0, 0, w, h * 0.72, draft.photoZoom, draft.photoOffsetY);
    }
    await drawOfficialLogo(ctx, brand, w - 36, 32, 62, { align: 'right', withPill: true });

    const by = Math.round(h * 0.64);
    ctx.fillStyle = primary;
    ctx.fillRect(0, by, w, h - by - 58);
    ctx.fillStyle = highlight;
    ctx.fillRect(0, by, w, 8);

    const hSize = Math.round(w * 0.056 * hScale);
    const afterH = drawRichCenteredHeadline(ctx, draft.headline, w / 2, by + 40, w - 90, hSize, hSize * 1.28, '#FFFFFF', highlight, true);
    if (draft.subheadline) {
      drawWrappedText(ctx, draft.subheadline, w / 2, afterH + 8, w - 120, `600 ${Math.round(w * 0.025 * sScale)}px ${BN_FONT}`, 34, '#FDE68A', 'center');
    }
    drawDateOnlyFooterBar(ctx, w, h, dayText, dateOnlyText, '#7F1D1D');
  } else if (draft.template === 'white-mist') {
    drawCoverImage(ctx, photo, 0, 0, w, h * 0.68, draft.photoZoom, draft.photoOffsetY);
    const mist = ctx.createLinearGradient(0, h * 0.36, 0, h * 0.68);
    mist.addColorStop(0, 'rgba(255,255,255,0)');
    mist.addColorStop(0.85, 'rgba(255,255,255,0.96)');
    mist.addColorStop(1, '#FFFFFF');
    ctx.fillStyle = mist;
    ctx.fillRect(0, h * 0.36, w, h * 0.32);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, h * 0.68, w, h * 0.32);
    drawHalftone(ctx, 0, h * 0.62, w, h * 0.38, 'rgba(220,38,38,0.05)', 22, 2.5);
    await drawOfficialLogo(ctx, brand, w / 2, h * 0.56, 62, { align: 'center', withPill: false });

    const hSize = Math.round(w * 0.054 * hScale);
    const afterH = drawRichCenteredHeadline(ctx, draft.headline, w / 2, h * 0.65, w - 96, hSize, hSize * 1.28, secondary, primary, false);
    if (draft.subheadline) {
      drawWrappedText(ctx, draft.subheadline, w / 2, afterH + 8, w - 120, `600 ${Math.round(w * 0.025 * sScale)}px ${BN_FONT}`, 34, '#475569', 'center');
    }
    drawDateOnlyFooterBar(ctx, w, h, dayText, dateOnlyText, primary);
  } else if (draft.template === 'pro-quote') {
    ctx.fillStyle = '#0B0D12';
    ctx.fillRect(0, 0, w, h);
    if (photo) {
      ctx.save();
      ctx.filter = draft.bgBlur ? 'blur(18px) brightness(0.42)' : 'brightness(0.28) grayscale(0.4)';
      drawCoverImage(ctx, photo, -20, -20, w + 40, h + 40, 1.1, 0);
      ctx.restore();
    }
    await drawOfficialLogo(ctx, brand, 44, 38, 56, { withPill: true });
    ctx.fillStyle = primary;
    ctx.font = `900 ${Math.round(w * 0.2)}px Georgia, serif`;
    ctx.textAlign = 'left';
    ctx.fillText('“', 54, h * 0.25);

    const hSize = Math.round(w * 0.056 * hScale);
    const afterH = drawRichCenteredHeadline(ctx, draft.headline, w / 2, h * 0.28, w - 120, hSize, hSize * 1.32, '#FFFFFF', highlight, true);
    if (photo) {
      const r = Math.round(w * 0.125);
      const cy = Math.min(h - r - 125, afterH + r + 36);
      ctx.save();
      ctx.beginPath(); ctx.arc(w / 2, cy, r, 0, Math.PI * 2); ctx.fillStyle = primary; ctx.fill();
      ctx.beginPath(); ctx.arc(w / 2, cy, r - 7, 0, Math.PI * 2); ctx.clip();
      drawCoverImage(ctx, photo, w / 2 - r, cy - r, r * 2, r * 2, draft.photoZoom, draft.photoOffsetY);
      ctx.restore();
    }
    if (draft.subheadline) {
      drawWrappedText(ctx, `— ${draft.subheadline}`, w / 2, h - 118, w - 120, `700 ${Math.round(w * 0.027 * sScale)}px ${BN_FONT}`, 36, highlight, 'center');
    }
    drawDateOnlyFooterBar(ctx, w, h, dayText, dateOnlyText, primary);
  } else if (draft.template === 'condolence') {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0F1115');
    bg.addColorStop(1, '#1F2937');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 4;
    roundRectPath(ctx, 28, 28, w - 56, h - 110, 20);
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 ${Math.round(w * 0.05)}px ${BN_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('গভীর শোক ও শ্রদ্ধা', w / 2, 92);

    const r = Math.round(w * 0.16);
    ctx.save();
    ctx.beginPath(); ctx.arc(w / 2, h * 0.35, r, 0, Math.PI * 2); ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 6; ctx.stroke(); ctx.clip();
    ctx.filter = 'grayscale(1)';
    drawCoverImage(ctx, photo, w / 2 - r, h * 0.35 - r, r * 2, r * 2, draft.photoZoom, draft.photoOffsetY);
    ctx.restore();

    const hSize = Math.round(w * 0.05 * hScale);
    const afterH = drawRichCenteredHeadline(ctx, draft.headline, w / 2, h * 0.56, w - 120, hSize, hSize * 1.3, '#FFFFFF', '#D1D5DB', false);
    if (draft.subheadline) {
      drawWrappedText(ctx, draft.subheadline, w / 2, afterH + 14, w - 140, `600 ${Math.round(w * 0.025 * sScale)}px ${BN_FONT}`, 34, '#9CA3AF', 'center');
    }
    await drawOfficialLogo(ctx, brand, w / 2, h - 142, 46, { align: 'center', withPill: true });
    drawDateOnlyFooterBar(ctx, w, h, dayText, dateOnlyText, '#111827');
  } else {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#450A0A');
    bg.addColorStop(1, '#111827');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = primary;
    ctx.fillRect(0, 0, 20, h);
    await drawOfficialLogo(ctx, brand, 48, 36, 56, { withPill: true });
    ctx.fillStyle = highlight;
    roundRectPath(ctx, w - 210, 42, 162, 44, 8);
    ctx.fill();
    ctx.fillStyle = '#111827';
    ctx.font = `800 22px ${BN_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ব্রেকিং নিউজ', w - 129, 65);

    ctx.save();
    roundRectPath(ctx, 56, 128, w - 112, Math.round(h * 0.44), 18);
    ctx.clip();
    drawCoverImage(ctx, photo, 56, 128, w - 112, Math.round(h * 0.44), draft.photoZoom, draft.photoOffsetY);
    ctx.restore();

    const hSize = Math.round(w * 0.056 * hScale);
    const afterH = drawRichCenteredHeadline(ctx, draft.headline, w / 2, 168 + Math.round(h * 0.44), w - 120, hSize, hSize * 1.28, '#FFFFFF', highlight, true);
    if (draft.subheadline) {
      drawWrappedText(ctx, draft.subheadline, w / 2, afterH + 10, w - 130, `600 ${Math.round(w * 0.025 * sScale)}px ${BN_FONT}`, 34, '#E5E7EB', 'center');
    }
    drawDateOnlyFooterBar(ctx, w, h, dayText, dateOnlyText, primary);
  }
}

/**
 * Broadcast Match Fixture VS Graphic Generator (1080x1080) with dynamic Home/Away team colors!
 */
export async function renderFixturePoster(canvas, fx, brand) {
  const w = 1080;
  const h = 1080;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const hc = fx.homeColor || '#DC2626';
  const ac = fx.awayColor || '#2563EB';

  // Dark stadium carbon base
  ctx.fillStyle = '#090B10';
  ctx.fillRect(0, 0, w, h);

  // Diagonal split dynamic team color lighting
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(w * 0.62, 0); ctx.lineTo(w * 0.38, h); ctx.lineTo(0, h); ctx.closePath();
  const hg = ctx.createLinearGradient(0, 0, w * 0.6, h);
  hg.addColorStop(0, hc);
  hg.addColorStop(0.55, `${hc}55`);
  hg.addColorStop(1, '#090B10');
  ctx.fillStyle = hg;
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(w * 0.62, 0); ctx.lineTo(w, 0); ctx.lineTo(w, h); ctx.lineTo(w * 0.38, h); ctx.closePath();
  const ag = ctx.createLinearGradient(w, 0, w * 0.4, h);
  ag.addColorStop(0, ac);
  ag.addColorStop(0.55, `${ac}55`);
  ag.addColorStop(1, '#090B10');
  ctx.fillStyle = ag;
  ctx.fill();
  ctx.restore();

  // Subtle diagonal slash beam
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(w * 0.62, 0); ctx.lineTo(w * 0.38, h); ctx.stroke();
  ctx.restore();

  drawHalftone(ctx, 0, 0, w, h, 'rgba(255,255,255,0.03)', 26, 2);

  // Top bar: Logo + Sport pill
  await drawOfficialLogo(ctx, brand, 54, 48, 56, { withPill: true });
  ctx.fillStyle = '#FFFFFF';
  roundRectPath(ctx, w - 280, 56, 226, 48, 6);
  ctx.fill();
  ctx.fillStyle = '#090B10';
  ctx.font = `900 22px ${BN_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(fx.sport || 'ম্যাচ ফিক্সচার', w - 167, 81);

  // Tournament Header
  ctx.fillStyle = '#FACC15';
  ctx.font = `800 30px ${BN_FONT}`;
  ctx.fillText(fx.tournament || 'সন্দ্বীপ স্পোর্টস টুর্নামেন্ট–২০২৬', w / 2, 185);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 46px ${BN_FONT}`;
  ctx.fillText(fx.title || 'হাইভোল্টেজ ম্যাচ', w / 2, 245);

  // Home Team Shield + Name
  const drawTeamCrest = (cx, cy, color, name) => {
    ctx.save();
    // Shield hexagon
    ctx.beginPath();
    ctx.moveTo(cx, cy - 110);
    ctx.lineTo(cx + 95, cy - 68);
    ctx.lineTo(cx + 84, cy + 48);
    ctx.lineTo(cx, cy + 112);
    ctx.lineTo(cx - 84, cy + 48);
    ctx.lineTo(cx - 95, cy - 68);
    ctx.closePath();
    ctx.fillStyle = '#0F172A';
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 10;
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 92);
    ctx.lineTo(cx + 76, cy - 56);
    ctx.lineTo(cx + 68, cy + 38);
    ctx.lineTo(cx, cy + 92);
    ctx.lineTo(cx - 68, cy + 38);
    ctx.lineTo(cx - 76, cy - 56);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = color.toLowerCase() === '#ffffff' ? '#111827' : '#FFFFFF';
    ctx.font = `900 58px ${BN_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((name || 'দল').slice(0, 2), cx, cy + 2);

    ctx.fillStyle = '#FFFFFF';
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 14;
    ctx.font = `900 36px ${BN_FONT}`;
    drawWrappedText(ctx, name || 'দল', cx, cy + 136, 360, `900 34px ${BN_FONT}`, 44, '#FFFFFF', 'center');
    ctx.restore();
  };

  drawTeamCrest(246, 480, hc, fx.home);
  drawTeamCrest(w - 246, 480, ac, fx.away);

  // Center VS Diamond Badge
  ctx.save();
  ctx.translate(w / 2, 480);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#090B10';
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 8;
  roundRectPath(ctx, -64, -64, 128, 128, 14);
  ctx.fill();
  ctx.stroke();
  ctx.rotate(-Math.PI / 4);
  ctx.fillStyle = '#FACC15';
  ctx.font = `900 62px ${BN_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('VS', 0, 4);
  ctx.restore();

  // Match Info Bar (Date, Time, Venue)
  ctx.fillStyle = 'rgba(11,13,18,0.88)';
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 2;
  roundRectPath(ctx, 72, 760, w - 144, 150, 18);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#FACC15';
  ctx.font = `800 34px ${BN_FONT}`;
  ctx.fillText(`${fx.date || 'তারিখ'}   •   ${fx.time || 'সময়'}`, w / 2, 815);
  ctx.fillStyle = '#E5E7EB';
  ctx.font = `700 28px ${BN_FONT}`;
  ctx.fillText(`ভেন্যু: ${fx.venue || 'সন্দ্বীপ'}`, w / 2, 870);

  // Footer
  ctx.fillStyle = '#DC2626';
  ctx.fillRect(0, h - 68, w, 68);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 24px ${BN_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`সরাসরি দেখতে চোখ রাখুন • ${brand.nameBn} ${brand.locationTag}`, w / 2, h - 34);
}

/**
 * Daily Cards Renderer
 */
export async function renderDailyCard(canvas, opts, brand) {
  const w = 1080;
  const h = 1080;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const dayText = formatBanglaDayOnly();
  const dateOnlyText = formatBanglaDateOnly();

  if (opts.type === 'goodmorning') {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#F59E0B');
    g.addColorStop(0.55, '#DC2626');
    g.addColorStop(1, '#7F1D1D');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    drawSandwipSilhouette(ctx, 690, 110, 2.2, 'rgba(255,255,255,0.14)');
    await drawOfficialLogo(ctx, brand, 56, 52, 54, { withPill: true });
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.font = `900 96px ${BN_FONT}`;
    ctx.fillText('শুভ সকাল', w / 2, 430);
    ctx.font = `700 44px ${BN_FONT}`;
    ctx.fillStyle = '#FEF3C7';
    ctx.fillText(opts.area || 'সন্দ্বীপ', w / 2, 520);
    drawWrappedText(ctx, opts.message || 'নতুন সকাল হোক সত্য, সুন্দর ও কল্যাণের।', w / 2, 620, 820, `600 34px ${BN_FONT}`, 50, '#FFFFFF', 'center');
  } else if (opts.type === 'prayer') {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#064E3B');
    g.addColorStop(1, '#022C22');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    drawHalftone(ctx, 0, 0, w, h, 'rgba(255,255,255,0.04)', 30, 2.5);
    await drawOfficialLogo(ctx, brand, 56, 48, 52, { withPill: true });
    ctx.fillStyle = '#FCD34D';
    ctx.textAlign = 'center';
    ctx.font = `800 58px ${BN_FONT}`;
    ctx.fillText('নামাজের সময়সূচি', w / 2, 220);
    ctx.fillStyle = '#D1FAE5';
    ctx.font = `600 30px ${BN_FONT}`;
    ctx.fillText(`${opts.area || 'সন্দ্বীপ'}`, w / 2, 286);

    const rows = [
      ['ফজর', opts.fajr || '০৫:০৮ ভোর'],
      ['জোহর', opts.dhuhr || '১১:৫৫ দুপুর'],
      ['আসর', opts.asr || '০৩:৩৯ বিকেল'],
      ['মাগরিব', opts.maghrib || '০৫:১৯ সন্ধ্যা'],
      ['এশা', opts.isha || '০৬:৩৮ রাত']
    ];
    let ry = 350;
    for (const [name, time] of rows) {
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      roundRectPath(ctx, 130, ry, w - 260, 96, 18);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 36px ${BN_FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(name, 178, ry + 60);
      ctx.fillStyle = '#FCD34D';
      ctx.textAlign = 'right';
      ctx.fillText(time, w - 178, ry + 60);
      ry += 116;
    }
  } else if (opts.type === 'weather') {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#0C4A6E');
    g.addColorStop(1, '#1E293B');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    drawSandwipSilhouette(ctx, 690, 210, 2.3, 'rgba(56,189,248,0.18)', 'rgba(56,189,248,0.45)');
    await drawOfficialLogo(ctx, brand, 56, 48, 52, { withPill: true });
    ctx.fillStyle = '#38BDF8';
    ctx.textAlign = 'left';
    ctx.font = `800 48px ${BN_FONT}`;
    ctx.fillText('আজকের আবহাওয়া', 72, 230);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 132px ${BN_FONT}`;
    ctx.fillText(opts.temp || '২৪° সে.', 72, 410);
    ctx.font = `700 36px ${BN_FONT}`;
    ctx.fillStyle = '#E0F2FE';
    ctx.fillText(`${opts.area || 'সন্দ্বীপ ও চট্টগ্রাম উপকূল'}`, 72, 490);
    drawWrappedText(ctx, opts.message || 'গুপ্তছড়া–কুমিরা নৌরুটে সতর্কতার সাথে চলাচল করুন।', 72, 570, 580, `600 30px ${BN_FONT}`, 46, '#CBD5E1', 'left');
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#111827');
    g.addColorStop(1, '#7F1D1D');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    await drawOfficialLogo(ctx, brand, 56, 48, 50, { withPill: true });
    ctx.fillStyle = '#FACC15';
    ctx.textAlign = 'right';
    ctx.font = `800 42px ${BN_FONT}`;
    ctx.fillText(opts.type === 'top10' ? 'আজকের শীর্ষ খবর' : 'আজকের এই দিনে', w - 64, 100);

    const lines = (opts.message || '').split('\n').filter(Boolean).slice(0, 6);
    let ly = 210;
    lines.forEach((line, idx) => {
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      roundRectPath(ctx, 64, ly, w - 128, 104, 14);
      ctx.fill();
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.arc(116, ly + 52, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `800 26px ${BN_FONT}`;
      ctx.fillText(String(idx + 1), 116, ly + 53);
      ctx.textAlign = 'left';
      ctx.font = `600 26px ${BN_FONT}`;
      ctx.fillText(line.slice(0, 52), 160, ly + 53);
      ly += 120;
    });
  }
  drawDateOnlyFooterBar(ctx, w, h, dayText, dateOnlyText, 'rgba(0,0,0,0.48)');
}

export async function renderThumbnail(canvas, opts, brand) {
  const isVertical = opts.ratio === '9:16';
  const w = isVertical ? 1080 : 1280;
  const h = isVertical ? 1920 : 720;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const photo = await loadImage(opts.photoDataUrl);
  if (photo) {
    drawCoverImage(ctx, photo, 0, 0, w, h, 1.05, 0);
  } else {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#0F172A');
    bg.addColorStop(0.55, '#1E293B');
    bg.addColorStop(1, '#7F1D1D');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    drawSandwipSilhouette(ctx, isVertical ? w - 340 : w - 320, 40, isVertical ? 2.5 : 2.1, 'rgba(255,255,255,0.1)');
  }

  const grad = ctx.createLinearGradient(0, isVertical ? h * 0.45 : 0, isVertical ? 0 : w * 0.72, isVertical ? h : 0);
  grad.addColorStop(0, 'rgba(11,13,18,0.12)');
  grad.addColorStop(1, 'rgba(127,29,29,0.94)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  await drawOfficialLogo(ctx, brand, 44, 40, isVertical ? 64 : 52, { withPill: true });

  ctx.fillStyle = '#FACC15';
  roundRectPath(ctx, 44, isVertical ? h * 0.56 : h * 0.36, 226, 50, 8);
  ctx.fill();
  ctx.fillStyle = '#111827';
  ctx.font = `800 26px ${BN_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(opts.badge || 'বিশেষ প্রতিবেদন', 157, (isVertical ? h * 0.56 : h * 0.36) + 26);

  drawRichCenteredHeadline(
    ctx,
    opts.headline || 'সন্দ্বীপের *বড় খবর*',
    isVertical ? w / 2 : 420,
    isVertical ? h * 0.63 : h * 0.46,
    isVertical ? w - 100 : 760,
    isVertical ? 82 : 68,
    isVertical ? 106 : 86,
    '#FFFFFF',
    '#FACC15',
    true
  );
}

/**
 * Broadcast Match Result / Stats Poster PNG using dynamic team colors
 */
export async function renderSportsPoster(canvas, sport, match, brand) {
  const w = 1080;
  const h = 1080;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const hc = match.home.color || '#DC2626';
  const ac = match.away.color || '#2563EB';

  ctx.fillStyle = '#090B10';
  ctx.fillRect(0, 0, w, h);
  const g1 = ctx.createRadialGradient(220, 260, 40, 220, 260, 560);
  g1.addColorStop(0, `${hc}66`); g1.addColorStop(1, 'transparent');
  ctx.fillStyle = g1; ctx.fillRect(0, 0, w, h);
  const g2 = ctx.createRadialGradient(860, 260, 40, 860, 260, 560);
  g2.addColorStop(0, `${ac}66`); g2.addColorStop(1, 'transparent');
  ctx.fillStyle = g2; ctx.fillRect(0, 0, w, h);

  await drawOfficialLogo(ctx, brand, 54, 48, 52, { withPill: true });

  ctx.fillStyle = '#FACC15';
  ctx.font = `800 30px ${BN_FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(match.tournament || 'সন্দ্বীপ স্পোর্টস লাইভ', w / 2, 198);

  if (sport === 'football') {
    ctx.fillStyle = 'rgba(15,23,42,0.9)';
    roundRectPath(ctx, 64, 250, w - 128, 250, 18);
    ctx.fill();
    ctx.fillStyle = hc; ctx.fillRect(64, 250, 18, 250);
    ctx.fillStyle = ac; ctx.fillRect(w - 82, 250, 18, 250);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 38px ${BN_FONT}`;
    ctx.fillText(match.home.short, 265, 360);
    ctx.fillText(match.away.short, w - 265, 360);
    ctx.fillStyle = '#090B10';
    roundRectPath(ctx, w / 2 - 125, 316, 250, 118, 14);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 76px ${BN_FONT}`;
    ctx.fillText(`${match.home.score} - ${match.away.score}`, w / 2, 398);

    const rows = [
      ['বল দখল', `${match.stats.possession[0]}%`, `${match.stats.possession[1]}%`],
      ['মোট শট', match.stats.shots[0], match.stats.shots[1]],
      ['গোলে শট', match.stats.onTarget[0], match.stats.onTarget[1]],
      ['কর্নার', match.stats.corners[0], match.stats.corners[1]],
      ['ফাউল', match.stats.fouls[0], match.stats.fouls[1]],
      ['হলুদ কার্ড', match.stats.yellow[0], match.stats.yellow[1]]
    ];
    let ry = 550;
    for (const [label, lv, rv] of rows) {
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      roundRectPath(ctx, 100, ry, w - 200, 60, 8);
      ctx.fill();
      ctx.fillStyle = hc; ctx.fillRect(100, ry, 8, 60);
      ctx.fillStyle = ac; ctx.fillRect(w - 108, ry, 8, 60);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 28px ${BN_FONT}`;
      ctx.textAlign = 'left'; ctx.fillText(String(lv), 132, ry + 40);
      ctx.textAlign = 'right'; ctx.fillText(String(rv), w - 132, ry + 40);
      ctx.textAlign = 'center'; ctx.fillStyle = '#CBD5E1'; ctx.fillText(label, w / 2, ry + 40);
      ry += 72;
    }
  } else if (sport === 'cricket') {
    const bat = match[match.batting || 'home'];
    const ov = `${Math.floor(bat.balls / 6)}.${bat.balls % 6}`;
    ctx.fillStyle = 'rgba(15,23,42,0.92)';
    roundRectPath(ctx, 64, 250, w - 128, 240, 18);
    ctx.fill();
    ctx.fillStyle = bat.color || hc; ctx.fillRect(64, 250, w - 128, 12);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 42px ${BN_FONT}`;
    ctx.fillText(bat.name, w / 2, 326);
    ctx.fillStyle = '#FACC15';
    ctx.font = `900 94px ${BN_FONT}`;
    ctx.fillText(`${bat.runs}/${bat.wickets}`, w / 2, 428);
    ctx.fillStyle = '#E2E8F0';
    ctx.font = `700 28px ${BN_FONT}`;
    ctx.fillText(`ওভার: ${ov} / ${match.maxOvers}`, w / 2, 472);

    let ry = 540;
    for (const b of (match.batters || []).slice(0, 5)) {
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      roundRectPath(ctx, 84, ry, w - 168, 72, 10);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'left'; ctx.font = `700 28px ${BN_FONT}`; ctx.fillText(b.name, 120, ry + 45);
      ctx.textAlign = 'right'; ctx.fillStyle = '#FACC15'; ctx.fillText(`${b.runs} (${b.balls})  •  ৪:${b.fours}  ৬:${b.sixes}`, w - 120, ry + 45);
      ry += 84;
    }
  } else {
    ctx.fillStyle = 'rgba(15,23,42,0.92)';
    roundRectPath(ctx, 64, 280, w - 128, 420, 20);
    ctx.fill();
    ctx.fillStyle = hc; ctx.fillRect(64, 280, 18, 420);
    ctx.fillStyle = ac; ctx.fillRect(w - 82, 280, 18, 420);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 42px ${BN_FONT}`;
    ctx.fillText(match.home.short, 270, 405);
    ctx.fillText(match.away.short, w - 270, 405);
    ctx.fillStyle = '#FACC15';
    ctx.font = `900 98px ${BN_FONT}`;
    ctx.fillText(`${match.home.points} - ${match.away.points}`, w / 2, 540);
    ctx.fillStyle = '#CBD5E1';
    ctx.font = `700 28px ${BN_FONT}`;
    ctx.fillText(`সেট: ${match.home.sets} - ${match.away.sets}`, w / 2, 620);
  }

  drawDateOnlyFooterBar(ctx, w, h, formatBanglaDayOnly(), formatBanglaDateOnly(), '#DC2626');
}
