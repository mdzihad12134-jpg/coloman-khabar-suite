/**
 * Compact standards-compliant QR Code generator (Byte mode, ECC Level L, Versions 1..6)
 * Zero external dependencies — renders scannable QR matrices directly onto Canvas.
 */

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a, b) {
  return a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const root = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], root);
    }
    poly = next;
  }
  return poly;
}

function rsRemainder(data, eccLen) {
  const gen = rsGeneratorPoly(eccLen);
  const res = new Uint8Array(data.length + eccLen);
  res.set(data, 0);
  for (let i = 0; i < data.length; i++) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return res.slice(data.length);
}

// Level L specs for versions 1..6: [size, dataCodewords, eccPerBlock, numBlocks, alignmentCenters]
const VERSION_SPECS = {
  1: [21, 19, 7, 1, []],
  2: [25, 34, 10, 1, [6, 18]],
  3: [29, 55, 15, 1, [6, 22]],
  4: [33, 80, 20, 1, [6, 26]],
  5: [37, 108, 26, 1, [6, 30]],
  6: [41, 136, 18, 2, [6, 34]]
};

function chooseVersion(byteLen) {
  for (let v = 1; v <= 6; v++) {
    const cap = VERSION_SPECS[v][1] - 2; // 4-bit mode + 8-bit len + 4-bit term ≈ 2 bytes overhead
    if (byteLen <= cap) return v;
  }
  return 6;
}

function makeMatrix(text) {
  const bytes = Array.from(new TextEncoder().encode(text)).slice(0, 134);
  const version = chooseVersion(bytes.length);
  const [size, totalData, eccPerBlock, numBlocks, align] = VERSION_SPECS[version];

  // Bit buffer: Byte mode (0100) + length (8 bits) + data + terminator
  const bits = [];
  const pushBits = (val, count) => {
    for (let i = count - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };
  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);
  const maxBits = totalData * 8;
  pushBits(0, Math.min(4, maxBits - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);

  const data = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
    data.push(byte);
  }
  let padToggle = 0;
  while (data.length < totalData) {
    data.push(padToggle % 2 === 0 ? 0xec : 0x11);
    padToggle++;
  }

  // Split into blocks & compute ECC
  const blockLen = Math.floor(totalData / numBlocks);
  const dataBlocks = [];
  const eccBlocks = [];
  for (let b = 0; b < numBlocks; b++) {
    const slice = data.slice(b * blockLen, (b + 1) * blockLen);
    dataBlocks.push(slice);
    eccBlocks.push(Array.from(rsRemainder(slice, eccPerBlock)));
  }

  const interleaved = [];
  for (let i = 0; i < blockLen; i++) {
    for (const blk of dataBlocks) interleaved.push(blk[i]);
  }
  for (let i = 0; i < eccPerBlock; i++) {
    for (const blk of eccBlocks) interleaved.push(blk[i]);
  }

  const stream = [];
  for (const cw of interleaved) {
    for (let i = 7; i >= 0; i--) stream.push((cw >> i) & 1);
  }

  const modules = Array.from({ length: size }, () => new Array(size).fill(null));
  const reserved = Array.from({ length: size }, () => new Array(size).fill(false));

  const setModule = (r, c, val, isFunc = false) => {
    if (r < 0 || r >= size || c < 0 || c >= size) return;
    modules[r][c] = val;
    if (isFunc) reserved[r][c] = true;
  };

  const placeFinder = (r0, c0) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = r0 + r;
        const cc = c0 + c;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
        const onBorder = inOuter && (r === 0 || r === 6 || c === 0 || c === 6);
        const inCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        setModule(rr, cc, onBorder || inCenter, true);
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  // Alignment patterns
  for (const r of align) {
    for (const c of align) {
      if ((r === 6 && c === 6) || (r === 6 && c === size - 7) || (r === size - 7 && c === 6)) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dark = Math.max(Math.abs(dr), Math.abs(dc)) === 2 || (dr === 0 && dc === 0);
          setModule(r + dr, c + dc, dark, true);
        }
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    setModule(6, i, i % 2 === 0, true);
    setModule(i, 6, i % 2 === 0, true);
  }

  // Dark module
  setModule(size - 8, 8, true, true);

  // Reserve format info areas
  for (let i = 0; i < 9; i++) {
    reserved[8][i] = true;
    reserved[i][8] = true;
  }
  for (let i = size - 8; i < size; i++) {
    reserved[8][i] = true;
    reserved[i][8] = true;
  }

  // Place data bits in zig-zag with mask 0 ((r + c) % 2 === 0)
  let bitIdx = 0;
  let upward = true;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let i = 0; i < size; i++) {
      const r = upward ? size - 1 - i : i;
      for (const c of [col, col - 1]) {
        if (!reserved[r][c]) {
          const rawBit = bitIdx < stream.length ? stream[bitIdx++] : 0;
          const masked = ((r + c) % 2 === 0) ? rawBit ^ 1 : rawBit;
          modules[r][c] = masked === 1;
        }
      }
    }
    upward = !upward;
  }

  // Format info for ECC Level L (01) + Mask 0 (000) -> 0x77C4 (111011111000100)
  const format = 0b111011111000100;
  const fBit = (i) => ((format >> i) & 1) === 1;
  for (let i = 0; i < 6; i++) setModule(8, i, fBit(14 - i), true);
  setModule(8, 7, fBit(8), true);
  setModule(8, 8, fBit(7), true);
  setModule(7, 8, fBit(6), true);
  for (let i = 0; i < 6; i++) setModule(5 - i, 8, fBit(5 - i), true);

  for (let i = 0; i < 8; i++) setModule(size - 1 - i, 8, fBit(14 - i), true);
  for (let i = 0; i < 8; i++) setModule(8, size - 8 + i, fBit(7 - i), true);

  return { size, modules };
}

export function drawQrToCanvas(canvas, text, opts = {}) {
  const { pixelSize = 180, quiet = 3, fg = '#111827', bg = '#FFFFFF' } = opts;
  const { size, modules } = makeMatrix(String(text || 'https://facebook.com/Coloman.Khabar.Sandwip'));
  const total = size + quiet * 2;
  const scale = Math.max(1, Math.floor(pixelSize / total));
  canvas.width = total * scale;
  canvas.height = total * scale;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = fg;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (modules[r][c]) {
        ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
      }
    }
  }
}

export function renderQrToContext(ctx, text, x, y, sizePx) {
  const tmp = document.createElement('canvas');
  drawQrToCanvas(tmp, text, { pixelSize: sizePx, quiet: 2 });
  ctx.drawImage(tmp, x, y, sizePx, sizePx);
}
