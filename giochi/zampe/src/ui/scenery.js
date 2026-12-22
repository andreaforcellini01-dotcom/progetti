// Sfondi dei terreni, disegnati pixel per pixel. 384x216 ingranditi 2.5 volte: un pixel dello sfondo e'
// grande come un pixel degli animali. Ogni terreno ha un cielo (dietro alle nuvole che si muovono), una scena
// e, se serve, dei pixel animati (lava, acqua, pale del mulino...).
export const BW = 384, BH = 216, BG_SCALE = 2.5;
const HZ = 120; // dove comincia il terreno: la fila dietro ha i piedi a 132, quella davanti a 163-174
const { sin, cos, abs, floor, round, min, max, hypot, sqrt, PI } = Math;

// ---------- attrezzi ----------
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
export function hash(x, y, s = 0) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 974711);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
export function noise(x, y, s = 0) {
  const xi = floor(x), yi = floor(y), f = x - xi, g = y - yi, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, y, s = 0) => noise(x, y, s) * 0.55 + noise(x * 2.1, y * 2.1, s + 7) * 0.3 + noise(x * 4.3, y * 4.3, s + 13) * 0.15;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
const bay = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export function mix(a, b, t) {
  const f = s => round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t);
  return (f(16) << 16) | (f(8) << 8) | f(0);
}
// colore della scala (dal buio alla luce) per un valore 0-1; tra due colori vicini c'e' il retino
export function tone(ramp, v, x, y, soft = 0.45) {
  const k = clamp(v, 0, 0.9999) * (ramp.length - 1), i = floor(k), f = clamp((k - i - 0.5) / soft + 0.5);
  return ramp[f > bay(x, y) ? i + 1 : i];
}

export class Buf {
  constructor(w = BW, h = BH) { this.w = w; this.h = h; this.d = new Uint32Array(w * h); this.live = new Map(); }
  set(x, y, c) {
    x = round(x); y = round(y);
    if (c == null || x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = y * this.w + x;
    this.d[i] = 0xff000000 | ((c & 255) << 16) | (c & 0xff00) | (c >> 16);
    if (this.live.size) this.live.delete(i);
  }
  get(x, y) { const v = this.d[y * this.w + x]; return v ? ((v & 255) << 16) | (v & 0xff00) | ((v >> 16) & 255) : null; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); }
  // pixel animato: fn(k) = colore al fotogramma k, oppure null per lasciar vedere lo sfondo fermo
  an(x, y, fn) { x = round(x); y = round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.live.set(y * this.w + x, fn); }
  tint(x, y, c, a) { x = round(x); y = round(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const o = this.get(x, y); if (o == null) return; const l = this.live.get(y * this.w + x); this.set(x, y, mix(o, c, a)); if (l) this.an(x, y, l); }
  glow(cx, cy, r, c, a = 0.6, ry = r) {
    for (let y = floor(cy - ry); y <= cy + ry; y++) for (let x = floor(cx - r); x <= cx + r; x++) {
      const v = 1 - hypot((x - cx) / r, (y - cy) / ry); if (v <= 0) continue;
      const q = floor(v * 5 + bay(x, y)) / 5; if (q > 0) this.tint(x, y, c, min(1, q * a));
    }
  }
  canvas(pick) {
    const c = document.createElement('canvas'); c.width = this.w; c.height = this.h;
    const ctx = c.getContext('2d'), img = ctx.createImageData(this.w, this.h);
    if (pick == null) new Uint32Array(img.data.buffer).set(this.d);
    else {
      const o = new Uint32Array(img.data.buffer);
      for (const [i, fn] of this.live) { const v = fn(pick); if (v != null) o[i] = 0xff000000 | ((v & 255) << 16) | (v & 0xff00) | (v >> 16); }
    }
    ctx.putImageData(img, 0, 0); return c;
  }
}

// gruppo di palle illuminate da in alto a sinistra: nuvole, chiome, cespugli, sassi. list = [x, y, rx, ry]
function blob(b, list, ramp, o = {}) {
  const { rough = 0, grain = 0, seed = 1, flat = 1e9, gain = 1, bias = 0, lx = -0.42, ly = -0.72 } = o;
  const x0 = floor(min(...list.map(c => c[0] - c[2])) - 2), x1 = max(...list.map(c => c[0] + c[2])) + 2;
  const y0 = floor(min(...list.map(c => c[1] - (c[3] || c[2]))) - 2), y1 = min(flat, max(...list.map(c => c[1] + (c[3] || c[2]))) + 2);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    let best = -1, L = 0; const e = rough ? (noise(x * 0.55, y * 0.55, seed) - 0.5) * rough : 0;
    for (const [cx, cy, rx, ry = rx] of list) {
      const nx = (x - cx) / rx, ny = (y - cy) / ry, q = nx * nx + ny * ny + e; if (q >= 1) continue;
      const z = sqrt(1 - max(0, q)) * min(rx, ry); if (z > best) { best = z; L = nx * lx + ny * ly + sqrt(1 - max(0, q)) * 0.45; }
    }
    if (best < 0) continue;
    b.set(x, y, tone(ramp, 0.42 + bias + L * 0.55 * gain + (grain ? (hash(x, y, seed) - 0.5) * grain : 0), x, y));
  }
}

// ---------- pezzi di paesaggio ----------
function sky(s, ramp, h = HZ + 6, o = {}) {
  for (let y = 0; y < HZ + 12; y++) for (let x = 0; x < BW; x++) s.set(x, y, tone(ramp, y / h + (o.wave ? (fbm(x * 0.012, y * 0.05, 5) - 0.5) * o.wave : 0), x, y, 0.6));
}
// nuvola a batuffoli: dietro i ciuffi alti e chiari, davanti quelli bassi; il fondo e' tondeggiante e in ombra
function cloud(b, cx, base, w, ramp, seed) {
  const r = rng(seed * 7 + 3), l = [], peak = 0.36 + r() * 0.28, n = 3 + round(w / 16);
  for (let i = 0; i < n; i++) { // fila bassa, piu' piccola verso le punte
    const t = (i + 0.5) / n, k = sin(t * PI), rx = w * (0.075 + 0.07 * k) + r() * 2;
    l.push([cx + (t - 0.5) * w * 0.86, base - rx * 0.62 - r() * 2, rx * 1.12, rx * 0.72]);
  }
  for (let i = 0, m = 2 + round(w / 22); i < m; i++) { // cima
    const t = peak + ((i + 0.5) / m - 0.5) * 0.56, k = 1 - abs(t - peak) * 2, rx = w * (0.08 + 0.085 * k) + r() * 2;
    l.push([cx + (t - 0.5) * w, base - w * (0.1 + 0.13 * k) - r() * 2, rx, rx * 0.92]);
  }
  const top = min(...l.map(c => c[1] - c[3])), h = base - top;
  l.sort((p, q) => p[1] - q[1]);
  l.forEach((c, i) => blob(b, [c], ramp, { rough: 0.16, seed: seed + i, gain: 0.95, bias: 0.3 - ((c[1] - top) / h) * 0.34 }));
}
// Ogni ecosistema ha le sue nuvole: [altezza della texture, disegno]
const CLOUDS = {
  puff: [w => w * 0.5 + 6, (b, w, ramp, seed) => cloud(b, b.w / 2, b.h - 3, w, ramp, seed)],
  // vulcano: cenere densa e contorta, illuminata dal basso dalla lava
  ash: [w => w * 0.42 + 10, (b, w, ramp, seed) => {
    const r = rng(seed * 11 + 5), l = [], cy = b.h * 0.56;
    for (let i = 0, n = 10 + round(w / 7); i < n; i++) { const t = r(), k = sin(t * PI) ** 0.7; l.push([8 + t * w, cy + (r() - 0.5) * b.h * 0.6 * k, 4 + w * 0.075 * k + r() * 3]); }
    l.sort((p, q) => p[1] - q[1]);
    l.forEach((c, i) => blob(b, [c], ramp, { rough: 0.7, grain: 0.12, seed: seed + i, lx: -0.15, ly: 0.85, gain: 0.9, bias: -0.3 + (c[1] / b.h) * 0.3 }));
  }],
  // neve: coltre bassa e pesante, grigia sotto, da cui scende la neve
  snow: [w => w * 0.2 + 34, (b, w, ramp, seed) => {
    const r = rng(seed * 5 + 1), base = b.h - 26, l = [];
    for (let x = 8; x < w + 8; x++) for (let y = base - 3; y < b.h; y++) { const u = (x - 8) / w, e = min(1, u * 5, (1 - u) * 5), d = (y - base + 3) / 26; if (noise((x + (y - base) * 0.5) * 0.42, y * 0.05, seed) * e > 0.5 + d * 0.32 && bay(x, y) > d) b.set(x, y, ramp[2]); }
    for (let L = 0; L < 2; L++) for (let i = 0, n = round(w / 9); i < n; i++) { const t = (i + 0.5) / n, k = min(1, sin(t * PI) * 1.7), rx = 7 + r() * 6 + k * 4; l.push([8 + t * w, base - 4 - (L ? 0 : w * 0.075 * k) - r() * 3, rx, (4 + r() * 3) * (0.6 + k * 0.7)]); }
    l.sort((p, q) => p[1] - q[1]);
    const top = min(...l.map(c => c[1] - c[3]));
    l.forEach((c, i) => blob(b, [c], ramp, { rough: 0.2, seed: seed + i, gain: 0.7, bias: 0.3 - ((c[1] - top) / (base - top)) * 0.62 }));
  }],
  // montagna: nuvole a lente, lisce e impilate come quelle che si formano sopra le cime
  lens: [w => w * 0.3 + 8, (b, w, ramp, seed) => {
    const r = rng(seed * 3 + 2), n = w > 60 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const rx = (w / 2) * (1 - i * 0.24), ry = (3 + w * 0.05) * (1 - i * 0.1), cx = 8 + w / 2 + (r() - 0.3) * w * 0.07 * i, cy = b.h - 5 - ry * 0.6 - i * ry * 1.25;
      for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) {
        const e = (x / rx) ** 2, half = ry * (1 - e) ** 0.8 * (y > 0 ? 0.6 : 1); if (abs(y) > half) continue;
        const v = 0.74 - (y / ry) * 0.5 - (x / rx) * 0.12 + (noise(3, (y + e * 4) * 0.8, seed + i) - 0.5) * 0.3;
        b.set(cx + x, cy + y, tone(ramp, v, round(cx + x), round(cy + y)));
      }
    }
  }],
  // citta': strisce sottili di foschia al tramonto, accese sul bordo di sotto
  streak: [w => 24, (b, w, ramp, seed) => {
    const r = rng(seed * 13 + 7);
    for (let i = 0; i < 6; i++) {
      const len = w * (0.35 + r() * 0.6), x0 = 8 + r() * (w - len), y = 4 + i * 3 + r() * 1.5, th = 1 + r() * 2.2;
      for (let x = 0; x < len; x++) { const u = x / len, h = th * sin(u * PI) ** 0.6 * (0.55 + noise(x * 0.09, i, seed)); for (let k = -h; k <= h; k++) b.set(x0 + x, y + k + sin(u * 3 + i) * 1.2, tone(ramp, 0.3 + (k + h) / (2 * h + 0.1) * 0.6 + (1 - abs(u - 0.5) * 2) * 0.1, round(x0 + x), round(y + k))); }
    }
  }],
};
// profilo di colline riempito con tono: top(x) = altezza
function land(b, top, ramp, o = {}) {
  const { seed = 1, lit = 0.6, freq = 0.06, amp = 0.5, bottom = BH } = o;
  for (let x = 0; x < BW; x++) {
    const y0 = round(top(x)), slope = top(x + 3) - top(x - 3);
    for (let y = y0; y < bottom; y++) b.set(x, y, tone(ramp, lit + slope * 0.05 + (fbm(x * freq, y * freq * 2.4, seed) - 0.5) * amp + (y === y0 ? 0.2 : 0) - (y - y0) * (o.fade ?? 0.004), x, y));
  }
}
function mountain(b, cx, top, wd, base, ramp, snow, seed, o = {}) {
  const rid = x => top + abs(x - cx) * ((base - top) / wd) * (0.86 + 0.28 * noise(x * 0.05, 1, seed)) + (fbm(x * 0.12, 0, seed) - 0.45) * 12 * min(1, abs(x - cx) / 12);
  for (let x = floor(cx - wd * 1.2); x < cx + wd * 1.2; x++) {
    const y0 = rid(x);
    for (let y = max(0, round(y0)); y < base; y++) {
      const t = (y - top) / (base - top), spine = cx + (fbm(y * 0.09, 3, seed) - 0.5) * 34 * min(1, t * 3), side = x < spine ? 1 : -1;
      // creste oblique sui due versanti
      const rib = noise((x - spine) * 0.09 * side + y * 0.075, y * 0.035, seed + 4) - 0.5;
      const v = (side > 0 ? 0.66 : 0.26) + rib * 0.6 + (hash(x, y, seed) - 0.5) * 0.08 - t * (o.haze ? 0 : 0.1);
      const cap = (o.cap ?? 0.34) + (noise(x * 0.16, 2, seed) - 0.5) * 0.24 + rib * 0.3;
      let c = snow && t < cap ? tone(snow, (side > 0 ? 0.85 : 0.3) + rib * 0.5, x, y) : tone(ramp, v, x, y);
      if (o.haze) c = mix(c, o.haze, clamp(floor((t * 1.1 - 0.35) * 6 + bay(x, y)) / 6) * 0.75);
      b.set(x, y, c);
    }
  }
}
// terreno in prospettiva: fitto vicino all'orizzonte, largo in basso
function floorTex(b, ramp, o = {}) {
  const { y0 = HZ, seed = 1, sx = 0.05, sy = 1.5, amp = 0.9, lit = 0.55, grain = 0.12 } = o;
  for (let y = y0; y < BH; y++) {
    const p = (y - y0) / (BH - y0), z = 1 / (p + 0.16);
    for (let x = 0; x < BW; x++) {
      if (o.edge && y < y0 + o.edge(x)) continue;
      const v = lit + (fbm((x - 192) * z * sx * 0.5 + 40, z * sy * 2, seed) - 0.48) * amp + (hash(x, y, seed) - 0.5) * grain + (0.12 - p * (o.dark ?? 0.28));
      b.set(x, y, tone(ramp, v, x, y));
    }
  }
}
function tuft(b, x, y, h, cols, r) {
  for (let i = 0, n = 2 + floor(h / 2); i < n; i++) {
    const dx = (i - (n - 1) / 2) * 1.3, hh = h * (0.55 + r() * 0.45), lean = dx * 0.35 + (r() - 0.5);
    for (let k = 0; k < hh; k++) b.set(x + dx + lean * (k / hh) * (k / hh) * 2, y - k, cols[k > hh * 0.6 ? 2 : k > hh * 0.25 ? 1 : 0]);
  }
}
function scatter(r, n, y0, y1, fn) { // dal fondo verso chi guarda
  const l = []; for (let i = 0; i < n; i++) { const t = r(); l.push([floor(r() * BW), y0 + (y1 - y0) * t * t ** 0.3]); }
  l.sort((a, b2) => a[1] - b2[1]).forEach(([x, y]) => fn(x, round(y), (y - HZ) / (BH - HZ)));
}
function trunk(b, x, base, h, w, ramp, seed = 1, o = {}) {
  for (let y = 0; y <= h; y++) {
    const flare = max(0, 1 - y / (w * 1.3)) ** 2 * w * 0.8, bend = (noise(y * 0.03, 1, seed) - 0.5) * (o.bend ?? 4);
    const l = -w / 2 - flare, rr = w / 2 + flare;
    for (let i = floor(l); i <= rr; i++) {
      const u = (i - l) / (rr - l);
      b.set(x + i + bend, base - y, tone(ramp, 0.95 - abs(u - 0.3) * 1.25 + (noise(i * 0.7, y * 0.12, seed) - 0.5) * 0.7, floor(x + i), y));
    }
  }
}
function tree(b, x, base, s, ramp, bark, seed, o = {}) {
  const r = rng(seed), h = s * (o.tall ?? 1.1);
  trunk(b, x, base, h, max(2, s * 0.2), bark, seed);
  const cy = base - h - s * 0.45, l = [];
  for (let i = 0; i < 11; i++) { const a = (i / 11) * PI * 2 + r(), d = 0.35 + r() * 0.4; l.push([x + cos(a) * s * d * 1.15, cy + sin(a) * s * d * 0.75, s * (0.3 + r() * 0.14)]); }
  l.push([x, cy, s * 0.5]);
  l.sort((p, q) => q[1] - p[1]);
  // ogni ciuffo ha la sua luce: prima quelli in basso, al buio, poi quelli in alto
  blob(b, l, ramp, { rough: 0.5, seed, bias: -0.3, gain: 0.5 });
  l.forEach(([cx, cyy, rr], i) => { const u = (cy - cyy) / s; blob(b, [[cx, cyy, rr * 0.86, rr * 0.7]], ramp, { rough: 0.6, grain: 0.22, seed: seed + i, bias: u * 0.28 - (cx - x) / s * 0.12 - 0.02, gain: 0.8 }); });
}
function pine(b, x, base, h, ramp, seed, snow) {
  const tiers = max(3, round(h / 8)), bark = 0x4a3222;
  b.rect(x - 1, base - 4, max(2, round(h / 16)), 5, bark);
  for (let t = 0; t < tiers; t++) {
    const ty = base - 3 - (h - 3) * (t / tiers), th = (h / tiers) * 1.75, w = h * 0.3 * (1 - t / (tiers + 0.35));
    for (let k = 0; k < th; k++) {
      const u = 1 - k / th, ww = w * u * (0.92 + 0.3 * hash(k, t, seed)) + 0.4;
      for (let i = -round(ww); i <= round(ww); i++) {
        const q = i / (ww + 0.5), jag = k === 0 && hash(i, t, seed) < 0.45; if (jag) continue;
        const v = 0.62 - q * 0.34 - u * 0.4 + 0.1 + (hash(i, k + t * 9, seed) - 0.5) * 0.3;
        let c = tone(ramp, v, x + i, floor(ty - k));
        if (snow && u < 0.72 + hash(i, t, seed + 3) * 0.25 - abs(q) * 0.1 && u > 0.12 && hash(i, k, seed + 5) > 0.12) c = tone(snow, 0.75 - q * 0.45 - u * 0.25, x + i, floor(ty - k));
        b.set(x + i, ty - k, c);
      }
    }
  }
}
function rock(b, x, y, w, ramp, seed) {
  shadow(b, x + w * 0.15, y, w * 0.75, w * 0.18);
  const r = rng(seed);
  blob(b, [[x - w * 0.2, y - w * 0.22, w * 0.38, w * (0.32 + r() * 0.1)], [x + w * 0.2, y - w * 0.12, w * 0.32, w * 0.24]], ramp, { rough: 0.35, seed, flat: y, gain: 1.15, grain: 0.1 });
}
function shadow(b, x, y, rx, ry = rx * 0.3, a = 0.28) { for (let j = -ry; j <= ry; j++) for (let i = -rx; i <= rx; i++) if ((i / rx) ** 2 + (j / ry) ** 2 <= 1) b.tint(x + i, y + j, 0x14111e, a); }
function flower(b, x, y, s, col, mid = 0xf6d24a) {
  for (let k = 0; k < s; k++) b.set(x, y - k, 0x3f7a35);
  if (s < 3) { b.set(x, y - s, col); return; }
  const t = y - s - 1; b.set(x - 1, t, col); b.set(x + 1, t, mix(col, 0x14111e, 0.18)); b.set(x, t - 1, col); b.set(x, t + 1, mix(col, 0x14111e, 0.18)); b.set(x, t, mid);
}

// margherita: petali tutti attorno, un'ombra leggera solo in basso
function bloom(b, x, y, s, col, mid) {
  for (let k = 0; k < s; k++) b.set(x, y - k, 0x3a7a3a);
  const t = y - s - 1, lo = mix(col, 0x9a5a9a, 0.22), q = s > 4 ? 2 : 1;
  for (let j = -q; j <= q; j++) for (let i = -q; i <= q; i++) if (abs(i) + abs(j) <= (q === 2 ? 2 : 1) || (q === 2 && abs(i) === 1 && abs(j) === 1)) b.set(x + i, t + j, j === q ? lo : col);
  b.set(x, t, mid);
}

const GRASS = [0x3b6e35, 0x4b8540, 0x5f9d49, 0x78b554, 0x95cb63];
const BARK = [0x2c1d1a, 0x46302a, 0x664636, 0x8a6546];
const ROCK = [0x3a3642, 0x575260, 0x7a7480, 0xa09a9e, 0xc6c0ba];
const WHITE = [0x9fc0dc, 0xc6ddee, 0xe6f2fa, 0xffffff];

// ---------- i terreni ----------
const PAINT = {
  foresta(s, b, r) {
    sky(s, [0x3f7f6a, 0x62a07a, 0x93c48c, 0xc8e2a2, 0xf0f5c4], 132);
    s.glow(205, 84, 120, 0xfdf8d0, 0.75, 70);
    // tronchi lontani nella nebbia, sempre piu' scuri venendo avanti
    [[26, 0x9ccb95, 3, 0.9], [20, 0x74ad7f, 5, 0.75], [13, 0x4f8c68, 8, 0.6]].forEach(([n, c, w], L) => {
      for (let i = 0; i < n; i++) {
        const x = ((i + 0.5 + (r() - 0.5) * 0.8) / n) * BW, ww = w * (0.7 + r() * 0.6);
        if (L === 2 && abs(x - 200) < 52) continue;
        trunk(b, x, 122 + L, 130, ww, [mix(c, 0x1d4a40, 0.25), c, mix(c, 0xf4f8cc, 0.22)], i + L * 40, { bend: 8 });
        for (let k = 0; k < 2; k++) { const y = 26 + r() * 40, d = r() < 0.5 ? -1 : 1; for (let j = 0; j < 9 + L * 5; j++) b.set(x + d * j, y - j * 0.55, c); }
      }
      const col = [mix(c, 0x173f38, 0.3), c, mix(c, 0xe8f4b8, 0.3)];
      for (let i = 0; i < 26; i++) { const x = i * 16 + r() * 12; blob(b, [[x, 121 + L, 8 + r() * 7, 5 + r() * 6 - (abs(x - 200) < 60 ? 3 : 0)]], col, { rough: 0.7, seed: i + L * 9, flat: 124 + L }); }
    });
    floorTex(b, [0x24472f, 0x305c36, 0x3f743d, 0x538c45, 0x74a94f], { y0: 121, lit: 0.5, amp: 1.1, dark: 0.35, edge: x => noise(x * 0.4, 0, 2) * 3 });
    b.glow(205, 146, 130, 0xe6ee8a, 0.34, 30); // chiazza di sole nella radura
    // volta di foglie in alto
    const leaf = [0x143529, 0x1d4a34, 0x2c6640, 0x47874a, 0x76b055];
    for (let i = 0; i < 44; i++) { const x = (i / 43) * BW, e = abs(x - 200) / 200; blob(b, [[x + r() * 8, 10 + r() * 7 + e * 14, 13 + r() * 5, 8 + r() * 5 + e * 5]], leaf, { rough: 0.8, grain: 0.25, seed: i + 300, bias: -0.14 }); }
    // due alberi grandi ai lati
    trunk(b, 4, 150, 150, 26, [0x1d1a1c, 0x33292a, 0x4f3d36, 0x74594a], 71, { bend: 8 });
    trunk(b, 373, 152, 152, 28, [0x1d1a1c, 0x33292a, 0x4f3d36, 0x74594a], 72, { bend: 8 });
    [[10, 24], [30, 14], [366, 22], [348, 12]].forEach(([x, y], i) => blob(b, [[x, y, 24, 13], [x + 10, y + 7, 15, 9]], leaf, { rough: 0.8, grain: 0.25, seed: 400 + i }));
    for (const [x, y0] of [[14, 60], [6, 96]]) for (let k = 0; k < 7; k++) { b.set(x + (k % 2), y0 + k * 3, 0x47874a); b.set(x + 1 + (k % 2), y0 + k * 3, 0x76b055); }
    scatter(r, 90, 126, 212, (x, y, p) => tuft(b, x, y, 2 + p * 6, [0x24472f, 0x3f743d, 0x74a94f], r));
    snake(b, 373, 152, 14, 72);
    // tronco caduto, felci e funghi
    shadow(b, 194, 135, 27, 3); for (let i = -24; i <= 24; i++) for (let j = 0; j < 9; j++) b.set(194 + i, 126 + j + i * 0.04, tone(BARK, 0.95 - j * 0.11 + (noise(i * 0.15, j, 9) - 0.5) * 0.4, i + 50, j)); 
    for (let i = -20; i < 18; i++) if (noise(i * 0.2, 1, 4) > 0.4) { b.set(194 + i, 125 + i * 0.04, 0x74a94f); b.set(194 + i, 126 + i * 0.04, 0x538c45); }
    blob(b, [[219, 131, 3.4, 5]], [0x664636, 0x8a6546, 0xc09a6a, 0xdcbc88]); b.set(219, 131, 0x664636);
    for (const [x, y, q] of [[186, 125, 2], [201, 126, 1], [72, 192, 3], [80, 197, 2], [306, 196, 3], [128, 204, 2], [262, 206, 3], [20, 190, 3]]) mushroom(b, x, y, q);
    for (const [x, y] of [[36, 201], [356, 199], [168, 213], [232, 212]]) fern(b, x, y, 15, [0x24472f, 0x3f8040, 0x7cb852]);
    [[60, 212, 15], [330, 213, 17]].forEach(([x, y, w], i) => rock(b, x, y, w, [0x2c3a38, 0x4a5a50, 0x6f8068, 0x98a87e], 30 + i));
  },

  deserto(s, b, r) {
    sky(s, [0xe88f5a, 0xf2a968, 0xf8c37c, 0xfcd998, 0xffecbe], 118);
    s.glow(284, 48, 74, 0xfff6cc, 0.8); for (let y = -15; y <= 15; y++) for (let x = -15; x <= 15; x++) if (hypot(x, y) < 15.3) s.set(284 + x, 48 + y, hypot(x, y) < 13 ? 0xfffbe6 : 0xfff0b8);
    // altopiani a strati
    const mesa = (cx, top, w, base, ramp, seed) => {
      for (let y = top; y < base; y++) {
        const t = (y - top) / (base - top), step = t < 0.55 ? 0 : (t - 0.55) * w * 0.9, j = (noise(y * 0.3, 1, seed) - 0.5) * 5;
        for (let x = floor(cx - w / 2 - step - j); x <= cx + w / 2 + step + j; x++) {
          const u = (x - cx) / (w / 2 + step), band = noise(1, y * 0.42, seed) * 0.4;
          b.set(x, y, tone(ramp, 0.74 - (u > 0.2 ? 0.34 : 0) + band - 0.22 + (noise(x * 0.35, y * 0.06, seed) - 0.5) * 0.5 + (y < top + 2 ? 0.3 : 0), x, y));
        }
      }
    };
    const far = [0xcd8a5c, 0xdb9c68, 0xe8b07a, 0xf2c48c];
    mesa(210, 80, 38, 114, far, 3); mesa(248, 88, 20, 114, far, 4); mesa(18, 84, 46, 114, far, 5);
    const near = [0x8a4a3c, 0xa65e44, 0xc47a50, 0xdf9a62, 0xf0b878];
    mesa(66, 60, 62, 118, near, 6); mesa(122, 82, 18, 118, near, 7); mesa(352, 70, 56, 118, near, 8);
    // dune con il lato in ombra
    const sand = [0xb87a48, 0xcf9355, 0xe3ad66, 0xf0c47c, 0xfadb9a];
    const dune = (cx, top, w, base, seed) => { for (let x = cx - w; x <= cx + w; x++) { const u = (x - cx) / w, yy = top + (base - top) * (1 - (1 + cos(u * PI)) / 2); const cr = cx - 6; for (let y = round(yy); y < base; y++) { const edge = cr + (y - top) * 0.9 + sin(y * 0.3 + seed) * 2; b.set(x, y, tone(sand, (x < edge ? 0.82 : 0.3) + (y - top) * 0.004 + (sin(y * 1.1 + x * 0.12 + seed) > 0.75 ? -0.1 : 0), x, y)); } } };
    dune(170, 104, 90, 126, 1); dune(300, 100, 100, 126, 2); dune(20, 106, 80, 126, 3); for (let y = 117; y < 128; y++) for (let x = 0; x < BW; x++) if (b.get(x, y) == null) b.set(x, y, tone(sand, 0.62, x, y));
    floorTex(b, sand, { y0: 120, lit: 0.66, amp: 0.55, grain: 0.06, dark: 0.22, edge: x => noise(x * 0.05, 0, 2) * 5 });
    for (let y = 126; y < BH; y++) { const p = (y - 120) / 96, z = 1 / (p + 0.16); for (let x = 0; x < BW; x++) { const w = sin(z * 26 + sin((x - 192) * z * 0.02 + 2) * 2.2 + noise(x * 0.03, y * 0.05, 6) * 5); if (w > 0.82 && noise(x * 0.05, y * 0.09, 8) > 0.42) b.tint(x, y, 0xa86a40, 0.3); else if (w < -0.9 && noise(x * 0.05, y * 0.09, 8) > 0.42) b.tint(x, y, 0xfff0c0, 0.35); } }
    // oasi lontana
    for (let x = -22; x <= 22; x++) for (let y = -2; y <= 2; y++) if ((x / 22) ** 2 + (y / 2.6) ** 2 < 1) { b.set(182 + x, 123 + y, y < 0 ? 0x4fa8b0 : 0x74c8c4); if (hash(x, y, 1) > 0.8) b.an(182 + x, 123 + y, k => ((k + x + 40) % 4 ? null : 0xd8f6ea)); }
    for (const [x, y, h] of [[162, 122, 22], [171, 123, 16], [202, 122, 19]]) palm(b, x, y, h, r);
    cactus(b, 22, 136, 34, 1); cactus(b, 364, 130, 28, 2); cactus(b, 262, 126, 14, 3);
    for (const [x, y, w, k] of [[128, 128, 9, 1], [248, 200, 16, 2], [16, 206, 22, 3], [374, 204, 24, 4], [142, 210, 10, 5]]) rock(b, x, y, w, near, k);
    // teschio nella sabbia
    shadow(b, 100, 203, 9, 2); blob(b, [[100, 198, 6, 5], [106, 201, 4, 3]], [0xa88a6a, 0xd8c4a0, 0xf4ead0, 0xfffbec]); b.rect(98, 198, 2, 2, 0x4a3228); b.rect(102, 199, 1, 1, 0x4a3228);
    for (let k = 0; k < 7; k++) { b.set(95 - k * 0.7, 195 - k, 0xf4ead0); b.set(94 - k * 0.7, 195 - k, 0xd8c4a0); }
    scatter(r, 26, 128, 212, (x, y, p) => tuft(b, x, y, 2 + p * 5, [0x8a6a3a, 0xa88a46, 0xd0b45e], r));
  },

  neve(s, b, r) {
    sky(s, [0x5f8fc4, 0x84aed8, 0xaccbe6, 0xd2e4f2, 0xf4eee8], 120);
    const st = [0x5d7ea6, 0x7596ba, 0x92b0cc, 0xb0c8dc], sn = [0x9dbcdc, 0xc6dcee, 0xeef6fc, 0xffffff];
    mountain(b, 60, 34, 92, 120, st, sn, 3, { cap: 0.6, haze: 0xd2e4f2 }); mountain(b, 330, 26, 104, 120, st, sn, 9, { cap: 0.6, haze: 0xd2e4f2 }); mountain(b, 200, 46, 90, 120, st, sn, 5, { cap: 0.55, haze: 0xd2e4f2 });
    const snow = [0x86a6cc, 0xa9c4e0, 0xc9dcee, 0xe6f0f8, 0xffffff];
    land(b, x => 108 + sin(x * 0.02 + 1) * 5 + sin(x * 0.05) * 2, snow, { lit: 0.62, amp: 0.3, seed: 4 });
    const pin = [0x1f4650, 0x2c5f62, 0x42807a, 0x66a294], far = pin.map(c => mix(c, 0xb8d0e4, 0.45));
    for (let i = 0; i < 30; i++) { const x = i * 13 + r() * 9; pine(b, round(x), round(112 + sin(x * 0.02 + 1) * 4), 17 + r() * 11, far, i + 1, sn); }
    for (const x of [6, 30, 48, 72, 118, 140, 262, 282, 316, 338, 358, 378]) pine(b, x, 121 + round(r() * 3), 32 + r() * 18, pin, x, sn);
    // baita
    cabin(b, 196, 124);
    floorTex(b, snow, { y0: 122, lit: 0.8, amp: 0.55, grain: 0.03, dark: 0.12, sx: 0.035, seed: 3, edge: x => noise(x * 0.06, 0, 3) * 6 });
    // laghetto ghiacciato in mezzo
    const ice = [0x6f9cc8, 0x8db8da, 0xb0d4ea, 0xd6ecf6];
    for (let y = -15; y <= 15; y++) for (let x = -66; x <= 66; x++) {
      const q = (x / 62) ** 2 + (y / 13) ** 2 + (noise(x * 0.12, y * 0.2, 2) - 0.5) * 0.35; if (q > 1) continue;
      const v = 0.5 + (fbm(x * 0.03 + y * 0.09, y * 0.12, 3) - 0.5) * 1.2; b.set(192 + x, 190 + y, q > 0.88 ? (y < 0 ? 0x86a6cc : 0xffffff) : tone(ice, v, x + 90, y + 30));
    }
    for (const [x, y, n, d] of [[165, 188, 22, 0.35], [180, 194, 16, -0.5], [212, 184, 24, 0.2], [204, 196, 12, 0.6]]) for (let k = 0; k < n; k++) b.set(x + k, y + k * d + (hash(k, x) - 0.5) * 2, 0xf2fafe);
    for (let k = 0; k < 10; k++) if (r() < 0.9) { const x = 146 + r() * 92, y = 182 + r() * 14; b.an(x, y, t => (t === k % 4 ? 0xffffff : null)); }
    for (let i = 0; i < 9; i++) { b.tint(196 + i * 3 - 6, 126 + i * 5, 0x6f94c0, 0.5); b.tint(197 + i * 3 - 6, 126 + i * 5, 0x6f94c0, 0.5); b.tint(200 + i * 3 - 6, 128 + i * 5, 0x6f94c0, 0.5); } // impronte dalla baita
    for (const [x, y, w, k] of [[18, 208, 24, 1], [368, 206, 26, 2], [262, 212, 11, 3], [110, 206, 12, 4]]) { rock(b, x, y, w, [0x4a5e7c, 0x6a80a0, 0x8ea4c0, 0xb4c6da], k); blob(b, [[x - w * 0.16, y - w * 0.4, w * 0.4, w * 0.16]], sn, { rough: 0.3, seed: k }); }
    snowman(b, 300, 210);
  },

  vulcano(s, b, r) {
    sky(s, [0x1f1426, 0x3a1a2c, 0x64242c, 0x9a3a2a, 0xd8622e, 0xf2924a], 122, { wave: 0.35 });
    const lava = [0xb8281e, 0xe2502a, 0xff8a2e, 0xffc04a, 0xfff0a0];
    const flow = (x, y, v, sp = 1) => { b.set(x, y, tone(lava, v, x, y)); b.an(x, y, k => tone(lava, v + 0.24 * sin((k / 4) * PI * 2 - y * 0.55 * sp + noise(x * 0.3, y * 0.2, 4) * 5), round(x), round(y))); };
    const dk = [0x1e1420, 0x30202c, 0x462e38, 0x624048];
    mountain(b, 60, 74, 90, 122, dk.map(c => mix(c, 0x8a3a2c, 0.4)), null, 21); mountain(b, 338, 66, 100, 122, dk.map(c => mix(c, 0x8a3a2c, 0.4)), null, 22);
    // il vulcano, con il cratere aperto
    s.glow(196, 34, 80, 0xff8a3a, 0.75);
    for (let x = 60; x < 334; x++) {
      const d = abs(x - 196), yy = d < 18 ? 36 + (noise(x * 0.4, 1, 2)) * 5 + (18 - d) * 0.12 : 37 + ((d - 18) ** 0.92) * 0.98 + (fbm(x * 0.14, 1, 3) - 0.5) * 8;
      for (let y = round(yy); y < 122; y++) { const side = x < 196 + (fbm(y * 0.08, 1, 5) - 0.5) * 30 ? 1 : -1, rib = noise((x - 196) * 0.1 - side * y * 0.05, y * 0.03, 6) - 0.5; b.set(x, y, mix(tone([0x24161f, 0x3a242c, 0x573539, 0x7c4a42], (side > 0 ? 0.62 : 0.3) + rib * 0.8, x, y), 0xff6a2a, clamp(0.32 - (y - yy) * 0.022))); }
    }
    for (let x = 180; x < 213; x++) for (let k = 0; k < 3; k++) { const y = 38 + k + noise(x * 0.4, 1, 2) * 4; flow(x, y, 0.95 - k * 0.12); }
    const stream = (x, y, y1, w, dx, seed) => { for (; y < y1; y++) { const ww = w * (0.7 + (y - 38) / 90); for (let i = -ww; i <= ww; i++) flow(x + i, y, 0.85 - abs(i) / (ww + 1) * 0.55); b.tint(x - ww - 1, y, 0xff6a2a, 0.55); b.tint(x + ww + 1, y, 0xff6a2a, 0.55); b.tint(x - ww - 2, y, 0xff6a2a, 0.3); b.tint(x + ww + 2, y, 0xff6a2a, 0.3); x += dx + (noise(y * 0.13, 1, seed) - 0.5) * 2.6; } return x; };
    stream(196, 40, 122, 1.7, 0.02, 3); stream(206, 40, 92, 0.8, 0.75, 4); stream(188, 42, 84, 0.8, -0.8, 5);
    // guglie di basalto
    for (const [x, w, h] of [[18, 9, 52], [32, 7, 34], [44, 6, 22], [366, 10, 58], [350, 7, 38], [338, 6, 24], [4, 8, 38], [380, 7, 40]]) for (let i = 0; i < w; i++) for (let y = 0; y < h - abs(i - w * 0.4) * 1.1; y++) b.set(x - w / 2 + i, 126 - y, tone([0x1a121c, 0x2e2029, 0x4a333c, 0x735054], 0.8 - i / w * 0.8 + (y > h - 5 ? 0.15 : 0) + (noise(i, y * 0.2, x) - 0.5) * 0.3, i, y));
    // roccia spaccata: celle di Voronoi in prospettiva, con la lava nelle crepe
    const gr = [0x2c1f2a, 0x432f3a, 0x5a4048, 0x745458, 0x8e6a66];
    for (let y = 120; y < BH; y++) for (let x = 0; x < BW; x++) {
      const p = (y - 120) / 96, z = 1 / (p + 0.16), u = (x - 192) * z * 0.022 + 50, v = z * 3.1 + 9;
      if (y < 121 + noise(x * 0.3, 0, 3) * 3) { if (b.get(x, y) == null) b.set(x, y, 0x30202c); continue; }
      let d1 = 9, d2 = 9, id = 0; const ui = floor(u), vi = floor(v);
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const cx = ui + i + hash(ui + i, vi + j, 1), cy = vi + j + hash(ui + i, vi + j, 2), d = hypot(u - cx, v - cy); if (d < d1) { d2 = d1; d1 = d; id = hash(ui + i, vi + j, 3); } else if (d < d2) d2 = d; }
      const e = d2 - d1, calm = y < 146 ? 0.3 : y < 180 ? 0.16 : 0, hot = noise(u * 0.3, v * 0.3, 11) - 0.5 - calm + abs(x - 192) / 1400, wd = 0.04 + max(0, hot) * 0.24;
      if (hot > 0 && e < wd) flow(x, y, 0.95 - e / wd * 0.8, 0.3);
      else { let c = tone(gr, 0.3 + id * 0.35 + (e < 0.07 ? -0.35 : 0) + (fbm(x * 0.1, y * 0.18, 5) - 0.5) * 0.5, x, y); if (hot > 0 && e < wd + 0.16) c = mix(c, 0xe2502a, 0.5 * (1 - (e - wd) / 0.16)); b.set(x, y, c); }
    }
    for (const [x, y, w, k] of [[14, 206, 28, 1], [372, 208, 30, 2], [250, 210, 14, 3], [128, 212, 12, 4], [184, 130, 9, 5]]) rock(b, x, y, w, gr, k);
  },

  prateria(s, b, r) {
    sky(s, [0x3f8fd6, 0x62aae4, 0x8cc6ee, 0xb8def4, 0xe4f4f6], 112);
    land(b, x => 92 + sin(x * 0.016 + 0.6) * 7 + sin(x * 0.041) * 2, [0x6fae9a, 0x88c2a2, 0xa6d4aa, 0xc2e4b2], { lit: 0.55, amp: 0.4 });
    // colline a campi
    const h2 = x => 101 + sin(x * 0.02 + 3.4) * 7 + sin(x * 0.05 + 1) * 1.5;
    land(b, h2, [0x4f9a52, 0x66b058, 0x84c462, 0xa6d870], { lit: 0.6, amp: 0.35, seed: 5 });
    for (const [x0, x1, c1, c2] of [[62, 108, 0xe4c65a, 0xcfa848], [112, 146, 0x9acb52, 0x7fb548], [268, 318, 0xe8cf6a, 0xd2ae4e]]) for (let x = x0; x < x1; x++) { const t = h2(x) + 3; for (let k = 0; k < 7; k++) if (x + k > x0 + 3 && x - k < x1 - 2) b.set(x, t + k, (x + k * 2) % 5 < 2 ? c2 : c1); }
    for (let i = 0; i < 26; i++) { const x = r() * BW; if (abs(x - 296) < 14) continue; blob(b, [[x, h2(x) + 1, 3 + r() * 3, 3 + r() * 2]], [0x2f6e44, 0x44894a, 0x66a954], { rough: 0.5, seed: i }); }
    windmill(b, 296, round(h2(296)) + 2);
    land(b, x => 114 + sin(x * 0.026 + 1.2) * 4, [0x458c42, 0x5ca44a, 0x78ba54, 0x98ce62], { lit: 0.6, amp: 0.4, seed: 8 });
    // casetta e staccionata
    farm(b, 84, 119);
    floorTex(b, GRASS, { y0: 121, lit: 0.62, amp: 0.9, dark: 0.3, edge: x => 2 + sin(x * 0.026 + 1.2) * 2 + noise(x * 0.5, 0, 1) * 2 });
    // strada in prospettiva che arriva dal mulino
    const dirt = [0x9a7448, 0xb48c58, 0xcca66c, 0xe2c286];
    for (let y = 119; y < BH; y++) { const p = (y - 119) / 97, w = 2 + p * p * 46 + p * 12, cx = 214 - 24 * p + sin(p * 4.4 + 0.4) * 22 * (1 - p * 0.4); for (let x = floor(cx - w); x <= cx + w; x++) { const u = abs(x - cx) / w, e = (noise(x * 0.4, y * 0.5, 3) - 0.5) * 0.3; if (u + e > 0.95) continue; b.set(x, y, u + e > 0.85 ? 0x6f9a44 : tone(dirt, 0.72 - (abs(u - 0.5) < 0.12 ? 0.35 : 0) + (noise(x * 0.12, y * 0.4, 5) - 0.5) * 0.7, x, y)); } }
    for (let x = 0; x < 150; x += 1) { const y = 127 - x * 0.02; if (x % 13 < 2) for (let k = 0; k < 9; k++) b.set(x, y - k, x % 13 ? 0x8a6546 : 0xc09a6a); b.set(x, y - 6, 0xd0ac7a); b.set(x, y - 5, 0x8a6546); b.set(x, y - 2, 0xc09a6a); }
    tree(b, 362, 130, 27, [0x23593a, 0x2f7440, 0x4b9448, 0x74b552, 0xa4d566], BARK, 12); shadow(b, 362, 131, 20, 3);
    scatter(r, 150, 126, 214, (x, y, p) => { const c = b.get(x, y); if (c != null && dirt.includes(c)) return; tuft(b, x, y, 2 + p * 6, [0x3b6e35, 0x5f9d49, 0xa8d86c], r); });
    scatter(r, 74, 128, 214, (x, y, p) => { const c = b.get(x, y); if (c != null && dirt.includes(c)) return; flower(b, x, y, 1 + round(p * 4), [0xffffff, 0xf6d24a, 0xf08aa0, 0x9a8af0][floor(r() * 4)], r() < 0.5 ? 0xf2a23a : 0xf6d24a); });
    for (const x of [2, 9, 16, 24, 360, 368, 376, 383]) { tuft(b, x, 215, 22, [0x2c5a30, 0x4b8540, 0x95cb63], r); b.rect(x, 190, 2, 5, 0xd8b45a); }
  },

  giardino(s, b, r) {
    sky(s, [0x6cb6ea, 0x92cdf0, 0xb8e0f4, 0xdaf0f6, 0xfbeef0], 108);
    const hed = [0x1f5a3c, 0x2c7444, 0x40904c, 0x62ad58, 0x8cc868];
    // alberi del parco oltre la siepe
    for (let i = 0; i < 15; i++) { const x = i * 28 + r() * 12 - 6; tree(b, x, 106, 13 + r() * 5, hed.map(c => mix(c, 0xc4e6e4, 0.42)), [0x6a7a6a, 0x8a9a86], 60 + i, { tall: 0.5 }); }
    // serra di vetro
    greenhouse(b, 74, 106);
    // siepe potata: pannelli e palle
    for (let x = 0; x < BW; x++) { if (abs(x - 192) < 22) continue; for (let y = 98; y < 122; y++) { const pn = ((x + 6) % 44) < 3; b.set(x, y - (pn ? 2 : 0), tone(hed, (y < 101 ? 0.92 : 0.5 - (y - 100) * 0.012) + (noise(x * 0.5, y * 0.5, 3) - 0.5) * 0.6 - (((x + 6) % 44) === 3 ? 0.25 : 0), x, y)); } }
    for (let x = 14; x < BW; x += 44) if (abs(x - 192) > 26) blob(b, [[x - 19, 93, 6.5]], hed, { rough: 0.35, grain: 0.2, seed: x });
    for (let i = 0; i < 120; i++) { const x = r() * BW, y = 103 + r() * 16; if (abs(x - 192) < 26) continue; const c = [0xf28aac, 0xffffff, 0xe85a86, 0xf6d24a][floor(x / 48 + r() * 1.4) % 4]; b.set(x, y, c); b.set(x + 1, y, c); b.set(x, y + 1, mix(c, 0x5a1a40, 0.3)); }
    // arco di rose sul viale
    for (let a = 0; a <= 100; a++) { const t = (a / 100) * PI, x = 192 - cos(t) * 25, y = 100 - sin(t) * 25; for (const q of [0, 3]) b.set(x * 1 + (192 - x) * q * 0.03, y + q * 0.9, 0xf4f0e4); }
    for (const x of [166, 169, 214, 217]) b.rect(x, 100, 1, 24, 0xf4f0e4); for (let y = 103; y < 124; y += 4) { b.rect(166, y, 4, 1, 0xd4d0c8); b.rect(214, y, 4, 1, 0xd4d0c8); }
    for (let a = 0; a < 46; a++) { const t = a / 45 * 2.2 - 0.6, on = t < 0 || t > 1, x = on ? (t < 0 ? 167 : 216) : 192 - cos(t * PI) * 25, y = on ? 100 + (t < 0 ? -t : t - 1) * 36 : 100 - sin(t * PI) * 25; blob(b, [[x + r() * 3 - 1.5, y + r() * 3 - 1.5, 3 + r() * 1.5]], hed, { rough: 0.6, seed: a }); if (a % 2 === 0) { const c = a % 4 ? 0xf28aac : 0xe8486e; b.rect(x - 1, y - 1, 3, 2, c); b.set(x, y - 2, mix(c, 0xffffff, 0.4)); b.set(x, y - 1, 0xa82a50); } }
    for (let x = 171; x < 214; x++) for (let y = 104; y < 122; y++) if (b.get(x, y) == null) b.set(x, y, tone([0x62ad58, 0x8cc868, 0xb4dc80], 0.4 + (y - 104) * 0.03, x, y));
    floorTex(b, [0x35803f, 0x459448, 0x58a850, 0x70bc5a, 0x92d26c], { y0: 121, lit: 0.55, amp: 0.5, dark: 0.24, seed: 4 });
    // strisce del prato appena tagliato
    for (let y = 122; y < BH; y++) { const p = (y - 121) / 95; for (let x = 0; x < BW; x++) if (floor((x - 192) / (10 + p * 34) + 100) % 2) b.tint(x, y, 0xd8f490, 0.1); }
    // viale di lastre in prospettiva
    const slab = [0x948c94, 0xb4aaa8, 0xd0c6ba, 0xe8e0d0];
    for (let y = 120; y < BH; y++) { const p = (y - 120) / 96, z = 1 / (p + 0.16), row = z * 5.2, w = 12 + p * 50; for (let x = floor(192 - w); x <= 192 + w; x++) { const u = (x - 192) / w * 2 + (floor(row) % 2) * 0.5 + 10, gap = min(u - floor(u), 1 - u + floor(u)) * w / 2 < 0.8 || row - floor(row) < 0.05 * z; b.set(x, y, gap ? 0x7aa85a : tone(slab, 0.35 + hash(floor(u), floor(row), 5) * 0.5 + (noise(x * 0.4, y * 0.5, 2) - 0.5) * 0.25, x, y)); } b.set(192 - w - 1, y, 0x6a6470); b.set(192 + w + 1, y, 0x6a6470); }
    // prato tutto fiorito: file in prospettiva, a macchie di colore (c'e' sempre qualche fiore di un altro colore)
    const petal = [0xffffff, 0xffe066, 0xffa8c8, 0xd0b8ff, 0xffc89a, 0xfff2b0, 0xb4dcff, 0xffd0e0];
    const spots = [[148, 163], [94, 132], [46, 174], [236, 163], [290, 132], [338, 174]];
    for (let y = 124; y < BH + 6;) {
      const p = (y - 121) / 95, step = 3.1 + p * 4.3;
      for (let x = r() * step; x < BW; x += step * (0.75 + r() * 0.5)) {
        const fy = round(y + (r() - 0.5) * step * 0.8); if (abs(x - 192) < 15 + max(0, (fy - 120) / 96) * 50) continue;
        if (spots.some(([sx, sy]) => ((x - sx) / 21) ** 2 + ((fy - sy + 7) / 11) ** 2 < 1) && r() < 0.86) continue; // piu' radi dietro agli animali, che si devono vedere bene
        const z = 1 / (p + 0.16), patch = floor(noise((x - 192) * z * 0.03 + 30, z * 1.6, 21) * 13), c = petal[(r() < 0.68 ? patch : floor(r() * 8)) % 8];
        const h = round(1 + p * 4.5 + r() * 1.5);
        if (h >= 3) b.tint(x + 1, fy + 1, 0x14402a, 0.4);
        if (r() < 0.5) tuft(b, x + 2, fy, 2 + p * 4, [0x2f7a3e, 0x4f9e4a, 0x8ccc62], r);
        if (h < 3) { b.set(x, fy, 0x3f8a44); b.set(x, fy - 1, c); if (p > 0.08) b.set(x + 1, fy - 1, mix(c, 0x6a3a70, 0.2)); }
        else { bloom(b, round(x), fy, h, c, c === 0xffe066 || c === 0xfff2b0 ? 0xf2a24a : 0xffd84a); if (p > 0.55 && r() < 0.6) { b.set(x + 1, fy - 1, 0x5aa84a); b.set(x - 1, fy - 2, 0x5aa84a); } }
      }
      y += step * 0.62;
    }
    fountain(b, 192, 143);
    // ciliegi in fiore ai lati
    const pink = [0xa84a7a, 0xd0709a, 0xf09ab8, 0xfcc4d2, 0xffeaee];
    tree(b, 10, 130, 30, pink, BARK, 31); tree(b, 374, 130, 30, pink, BARK, 32); shadow(b, 10, 131, 20, 3); shadow(b, 374, 131, 20, 3);
    for (let i = 0; i < 70; i++) { const x = (r() < 0.5 ? r() * 74 : BW - r() * 74), y = 126 + r() * 50; b.set(x, y, pink[3]); if (r() < 0.4) b.set(x + 1, y, pink[2]); }
  },

  montagna(s, b, r) {
    sky(s, [0x3a78c0, 0x5c98d4, 0x88b8e4, 0xb8d8f0, 0xe8f2f6], 112);
    const far = [0x7c92b8, 0x92a8c8, 0xacc0d8, 0xc8d8e6], sn = [0x8fb0d6, 0xbcd4ea, 0xe8f2fa, 0xffffff];
    mountain(b, 130, 46, 70, 112, far, sn, 41, { cap: 0.5, haze: 0xd8e8f2 }); mountain(b, 262, 38, 80, 112, far, sn, 43, { cap: 0.5, haze: 0xd8e8f2 });
    const st = [0x3c4460, 0x56607e, 0x7a849c, 0xa0a8b4, 0xc6cac8];
    mountain(b, 44, 22, 96, 124, st, sn, 45, { cap: 0.36, haze: 0xb8d0e4 }); mountain(b, 340, 26, 92, 124, st, sn, 48, { cap: 0.36, haze: 0xb8d0e4 });
    // mare di nuvole nella valle
    const cl = [0xa8c4e0, 0xc8dcee, 0xe4f0f8, 0xffffff];
    for (let L = 0; L < 3; L++) for (let i = 0; i < 20; i++) { const x = 60 + i * 14 + r() * 10; blob(b, [[x, 106 + L * 6, 12 + r() * 9, 5 + r() * 5]], cl, { rough: 0.2, seed: i + L * 20, flat: 124 }); }
    // cascata dalla parete di sinistra
    const wt = [0x7ab4de, 0xa8d4f0, 0xdaf0fa, 0xffffff];
    const cliff = [0x343a50, 0x4a5268, 0x687084, 0x8c929c, 0xb0b2b0];
    const wall = (x0, x1, top, seed) => { for (let x = x0; x < x1; x++) { const t = top + noise(x * 0.12, 1, seed) * 12 + (abs(x - (x0 < 100 ? 0 : BW)) / 58) ** 3 * 34; for (let y = round(t); y < 130; y++) b.set(x, y, y < t + 3 + noise(x * 0.6, 4, seed) * 4 ? tone([0x4a7a48, 0x6a9c50, 0x98c462], hash(x, y, 1), x, y) : tone(cliff, 0.5 + (noise(x * 0.22, y * 0.05, seed) - 0.5) * 0.9 + (noise(1, y * 0.2, seed) - 0.5) * 0.4 - 0.12 - max(0, 14 - (y - t)) * 0.02, x, y)); } };
    wall(0, 58, 66, 3); wall(334, BW, 72, 6);
    for (let y = 76; y < 130; y++) { const w = 4 + (y - 76) * 0.05; for (let i = -w; i <= w; i++) { const x = 34 + i, v = 0.6 + (hash(floor(i + 9), 1, 3) - 0.5) * 0.7; b.set(x, y, tone(wt, v, floor(x), y)); b.an(x, y, k => tone(wt, 0.35 + noise(i * 0.9 + 20, y * 0.22 - k * 0.5 + (k ? 0 : 0), 5) * 0.8, floor(x), y)); } }
    // prato d'alta quota e roccia
    for (let y = 118; y < 128; y++) for (let x = 0; x < BW; x++) if (b.get(x, y) == null) b.set(x, y, 0x86807e);
    floorTex(b, [0x4c4a56, 0x67636a, 0x86807e, 0xa69e94, 0xc6bca8], { y0: 121, lit: 0.55, amp: 1, dark: 0.26, seed: 6, edge: x => noise(x * 0.12, 0, 7) * 5 });
    for (let y = 124; y < BH; y++) for (let x = 0; x < BW; x++) { const p = (y - 120) / 96, z = 1 / (p + 0.16), v = fbm((x - 192) * z * 0.02 + 12, z * 2.4, 17); if (v > 0.53) b.set(x, y, tone([0x46703e, 0x5e8a48, 0x7ea654, 0xa4c468], (v - 0.53) * 4 + 0.25 + (hash(x, y, 2) - 0.5) * 0.3, x, y)); else if (v > 0.515) b.tint(x, y, 0x2a2834, 0.35); }
    for (let x = -14; x <= 14; x++) for (let y = -3; y <= 3; y++) if ((x / 14) ** 2 + (y / 3.4) ** 2 < 1) { b.set(35 + x, 130 + y, 0x6aaad4); b.an(35 + x, 130 + y, k => (hash(x + 20, y + 5, k) > 0.72 ? 0xf2fafe : null)); }
    const pin = [0x1f4440, 0x2e5f50, 0x468060, 0x6ea474];
    for (const [x, y, h] of [[66, 128, 34], [80, 126, 24], [322, 128, 36], [306, 125, 26], [350, 129, 28], [372, 131, 42], [6, 131, 40]]) pine(b, x, y, h, pin, x);
    // ometto di pietre con le bandierine
    for (const [y, w] of [[134, 13], [130, 11], [126, 9], [123, 7], [120, 5]]) blob(b, [[192, y - 2, w / 2 + 1, 2.7]], ROCK, { seed: y, rough: 0.2 });
    b.rect(192, 92, 1, 26, 0x5a4636);
    // bandierine sui due fili che scendono dal palo
    const wire = t => 93 + t * 1.15 - t * t * 0.013;
    for (const d of [-1, 1]) {
      for (let t = 0; t < 27; t++) b.set(192 + d * t, wire(t), 0xe8e0d0);
      for (let i = 0; i < 4; i++) for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) {
        const c = (d > 0 ? [0x4a8ae0, 0xffffff, 0xe2443a, 0x58b060] : [0xf6d24a, 0x58b060, 0xffffff, 0x4a8ae0])[i], t = 3 + i * 6 + x;
        b.an(192 + d * t, wire(t) + 1 + y, k => (y < 3.4 + sin((x + i + k * 1.5) * 1.1) ? (y > 2 ? mix(c, 0x14111e, 0.16) : c) : null));
      }
    }
    for (const [x, y, w, k] of [[16, 208, 30, 1], [370, 210, 32, 2], [246, 206, 14, 3], [136, 208, 11, 4], [262, 129, 11, 5], [128, 128, 9, 6]]) rock(b, x, y, w, ROCK, k);
    scatter(r, 60, 128, 214, (x, y, p) => tuft(b, x, y, 2 + p * 5, [0x46703e, 0x6a9450, 0xb0cc70], r));
    scatter(r, 22, 130, 212, (x, y, p) => flower(b, x, y, 1 + round(p * 3), [0xffffff, 0x9a8af0, 0xf6d24a][floor(r() * 3)]));
  },

  citta(s, b, r) {
    sky(s, [0x1e1a44, 0x3a2a62, 0x6a3f7c, 0xa85a80, 0xe08a78, 0xf8c088], 112);
    for (let i = 0; i < 60; i++) s.set(r() * BW, 18 + r() * 34, r() < 0.3 ? 0xffffff : 0x9a8ac8);
    s.glow(92, 40, 34, 0xfff0c8, 0.5); for (let y = -10; y <= 10; y++) for (let x = -10; x <= 10; x++) if (hypot(x, y) < 10.3) s.set(92 + x, 40 + y, hypot(x + 3, y + 2) < 3 || hypot(x - 4, y - 4) < 2.2 ? 0xe8d4a8 : 0xfff4d4);
    const build = (x, w, h, ramp, base, seed, lit, o = {}) => {
      for (let i = 0; i < w; i++) for (let y = base - h; y < base; y++) b.set(x + i, y, tone(ramp, (i < w * 0.62 ? 0.7 : 0.25) + (y - base + h) / h * 0.2 + (noise(i * 0.3, y * 0.3, seed) - 0.5) * 0.2, i, y));
      b.rect(x - 1, base - h - 1, w + 2, 2, ramp[2]); b.rect(x - 1, base - h + 1, w + 2, 1, ramp[0]);
      for (let y = base - h + 5; y < base - 6; y += 6) for (let i = 3; i < w - 3; i += 5) { const on = hash(i, y, seed) < lit, c = on ? [0xffd87a, 0xf6b85a, 0xffeab0][floor(hash(y, i, seed) * 3)] : mix(ramp[0], 0x14111e, 0.35); b.rect(x + i, y, 2, 3, c); if (on && !o.far) b.set(x + i, y + 2, mix(c, 0xa85a3a, 0.5)); }
      const q = hash(seed, 3);
      if (q < 0.35) { b.rect(x + w * 0.5, base - h - 13, 1, 12, ramp[0]); b.set(x + w * 0.5, base - h - 14, 0xe2443a); } 
      else if (q < 0.65 && w > 18) { b.rect(x + 5, base - h - 9, 8, 6, BARK[2]); b.rect(x + 5, base - h - 10, 8, 1, BARK[3]); b.rect(x + 6, base - h - 11, 6, 1, BARK[2]); b.rect(x + 11, base - h - 9, 2, 6, BARK[1]); b.set(x + 5, base - h - 3, BARK[0]); b.set(x + 12, base - h - 3, BARK[0]); b.set(x + 5, base - h - 2, BARK[0]); b.set(x + 12, base - h - 2, BARK[0]); }
      else b.rect(x + w * 0.55, base - h - 5, 6, 4, ramp[1]);
    };
    for (let x = -6, i = 0; x < BW; i++) { const w = 18 + floor(r() * 14); build(x, w, 44 + floor(r() * 32), [0x6a4478, 0x7e5084, 0x945e8c, 0xaa6e90], 112, 100 + i, 0.28, { far: true }); x += w + 1; }
    for (let x = -10, i = 0; x < BW; i++) { const w = 24 + floor(r() * 18); build(x, w, 26 + floor(r() * 30), [0x2c2448, 0x3c3058, 0x4e3e6a, 0x64507e], 116, 200 + i, 0.4); x += w + 3 + floor(r() * 5); }
    // negozi al pianterreno
    let x = 0; const shop = [[0x8a3a44, 0xe2443a], [0x3a5a74, 0x4a9ad0], [0x5a4a34, 0xf6b03a], [0x3f6a52, 0x58b060], [0x6a4a7a, 0xc87ae0]];
    for (let i = 0; x < BW; i++) {
      const w = 46 + floor(r() * 10), [wal, aw] = shop[i % 5]; b.rect(x, 93, w, 32, mix(wal, 0x14111e, 0.35)); b.rect(x, 91, w, 2, mix(wal, 0xffffff, 0.15)); b.rect(x + w - 1, 91, 1, 34, 0x1c1830);
      b.rect(x + 4, 106, w - 20, 15, 0xffd890); for (let k = 0; k < (w - 20) / 5; k++) b.rect(x + 5 + k * 5, 114 + hash(k, i) * 3, 3, 6, mix(aw, 0x3a2030, hash(k, i, 2) * 0.6)); b.rect(x + 4, 106, w - 20, 1, 0xfff4cc);
      b.rect(x + w - 13, 106, 9, 19, 0x2c2034); b.rect(x + w - 12, 107, 7, 10, 0xf6b85a); b.set(x + w - 6, 116, 0xfff4cc);
      for (let k = 0; k < w - 14; k++) { const c = floor(k / 4) % 2 ? 0xf8ead8 : aw; b.rect(x + 1 + k, 100, 1, 5, c); b.set(x + 1 + k, 105, floor(k / 4) % 2 ? 0xc8b4b0 : mix(aw, 0x14111e, 0.3)); }
      if (i % 2) { b.rect(x + 8, 93, 26, 6, 0x1c1830); for (let k = 0; k < 6; k++) b.rect(x + 10 + k * 4, 94 + (k % 2), 2, 4 - (k % 2), mix(aw, 0xffffff, 0.45)); }
      x += w;
    }
    // marciapiede, cordolo e asfalto bagnato
    for (let y = 125; y < 142; y++) for (let i = 0; i < BW; i++) { const row = floor((y - 125) / 5), z = 1 + (y - 125) * 0.03, u = (i - 192) / (14 * z) + 40 + (row % 2) * 0.5; b.set(i, y, (y - 125) % 5 === 4 || u - floor(u) < 0.06 ? 0x5a5270 : tone([0x6a6280, 0x7c7490, 0x908aa2, 0xa8a0b2], 0.5 + (hash(floor(u), row, 3) - 0.5) * 0.4 + (noise(i * 0.3, y * 0.5, 1) - 0.5) * 0.3, i, y)); }
    b.rect(0, 142, BW, 1, 0xc4bccc); b.rect(0, 143, BW, 3, 0x6a6280); b.rect(0, 146, BW, 1, 0x2a2440);
    for (let y = 147; y < BH; y++) for (let i = 0; i < BW; i++) { const v = 0.5 + (fbm(i * 0.02, y * 0.07, 4) - 0.5) * 0.9 + (hash(i, y, 5) - 0.5) * 0.16 - (y - 147) * 0.002; b.set(i, y, tone([0x34304a, 0x413c58, 0x504a66, 0x625c76], v, i, y)); }
    // pozzanghere che riflettono le luci, strisce, tombino
    for (const [cx, cy, rx, ry] of [[84, 192, 34, 5], [252, 186, 30, 5], [330, 204, 36, 6]]) for (let j = -ry; j <= ry; j++) for (let i = -rx; i <= rx; i++) if ((i / rx) ** 2 + (j / ry) ** 2 + (noise(i * 0.15, j * 0.4, cx) - 0.5) * 0.5 < 0.9) { const v = noise((cx + i) * 0.1, 1, 8); b.set(cx + i, cy + j, tone([0x3a3060, 0x6a4a80, 0xb86a80, 0xf0a878], v * 0.9 + 0.05, cx + i, cy + j)); if (hash(i, j, 4) > 0.86) b.an(cx + i, cy + j, k => ((k + i + 80) % 4 === 0 ? 0xffe0b0 : null)); }
    for (let k = -4; k <= 4; k++) for (let y = 152; y < BH; y++) { const p = (y - 100) / 116, cx = 192 + k * 17 * p, w = 5 * p; for (let i = -w; i <= w; i++) if (noise((cx + i) * 0.5, y * 0.5, 6) > 0.09) b.set(cx + i, y, tone([0x9a94a8, 0xb8b2c0, 0xd6d0d4], 0.6 + (noise((cx + i) * 0.2, y * 0.2, 9) - 0.5) * 0.7, round(cx + i), y)); }
    for (const x2 of [26, 128, 256, 358]) { b.rect(x2, 74, 2, 60, 0x1c1830); b.rect(x2 + 1, 74, 1, 60, 0x4a4468); b.rect(x2 - 1, 130, 4, 5, 0x1c1830); b.rect(x2 - 5, 72, 12, 2, 0x1c1830); b.rect(x2 - 5, 74, 4, 3, 0xfff0b0); b.rect(x2 + 3, 74, 4, 3, 0xfff0b0); b.glow(x2 + 1, 76, 20, 0xffd87a, 0.5); b.glow(x2 + 1, 136, 30, 0xffd87a, 0.42, 7); }
    for (const [x2, c] of [[66, 0x3f7a5a], [308, 0x3f7a5a]]) { shadow(b, x2 + 6, 138, 10, 2); for (let i = 0; i < 12; i++) for (let y = 0; y < 15; y++) b.set(x2 + i, 123 + y, i % 4 === 3 ? mix(c, 0x14111e, 0.4) : mix(c, i < 5 ? 0xffffff : 0x14111e, i < 5 ? 0.15 : 0.12)); b.rect(x2 - 1, 121, 14, 3, 0x6aa884); b.rect(x2 + 4, 119, 4, 2, 0x2f5a44); }
    b.rect(182, 123, 7, 12, 0xc83a34); b.rect(183, 121, 5, 2, 0xe25a4a); b.rect(181, 126, 9, 3, 0xe25a4a); b.rect(187, 123, 2, 12, 0x8a2430); b.rect(181, 134, 9, 2, 0x8a2430); // idrante
  },
};

// ---------- oggetti piu' complicati ----------
function mushroom(b, x, y, q) {
  shadow(b, x, y, q + 2, 1.2); b.rect(x - (q > 1 ? 1 : 0), y - q - 1, q > 1 ? 2 : 1, q + 2, 0xf0e4cc);
  blob(b, [[x, y - q - 1, q + 1.6, q + 1]], [0x8a2430, 0xc83a34, 0xe8604a], { flat: y - q - 1 }); if (q > 1) { b.set(x - 1, y - q * 2, 0xffffff); b.set(x + 1, y - q - 2, 0xffffff); }
}
// Serpente avvinghiato al tronco che ha centro x, base, mezza larghezza hw e lo stesso seme del tronco.
// Le spire sono ferme; collo, testa, lingua e punta della coda si muovono (b.live).
const SNAKE = [0x244e2c, 0x3f8a38, 0x74b43c, 0xa8d64c, 0xe8f0a0];
const SNAKE_HEAD = ['..kkkk..', '.kLLLGk.', 'kLeLGGGk', 'kYYYGGDk', '.kkkkkk.'];
function snake(b, x, base, hw, seed) {
  const cx = y => x + (noise((base - y) * 0.03, 1, seed) - 0.5) * 8;
  // un tratto di corpo: pts(t) = [x, y, raggio]; set(x, y, colore) scrive il pixel
  const body = (set, pts, len, s0 = 0) => {
    const px = new Map(), N = len * 3;
    for (let i = 0; i <= N; i++) {
      const [X, Y, R] = pts(i / N), [X2, Y2] = pts(min(1, i / N + 0.01)), [X1, Y1] = pts(max(0, i / N - 0.01)), dx = X2 - X1, dy = Y2 - Y1, m = hypot(dx, dy) || 1;
      let nx = -dy / m, ny = dx / m; if (ny < 0 || (ny === 0 && nx < 0)) { nx = -nx; ny = -ny; } // il lato positivo e' quello in ombra
      const q = s0 + (i / N) * len;
      for (let k = -R - 1; k <= R + 1; k += 0.4) {
        const K = `${round(X + nx * k)},${round(Y + ny * k)}`, u = k / R, edge = abs(k) > R;
        const dia = abs(((q % 7) + 7) % 7 - 3.5) / 3.5 + abs(u + 0.2) * 0.9; // rombi sul dorso
        const v = edge ? -1 : dia < 0.5 ? 0.02 : dia < 0.78 ? 0.26 : u > 0.62 ? 0.95 : 0.78 - abs(u + 0.35) * 0.45;
        const old = px.get(K); if (old == null || old < v) px.set(K, v);
      }
    }
    px.forEach((v, K) => { const [X, Y] = K.split(',').map(Number); set(X, Y, v < 0 ? 0x1c2a1c : tone(SNAKE, v, X, Y)); });
  };
  const put = (X, Y, c) => b.set(X, Y, c);
  const wraps = [90, 81, 72, 63];
  wraps.forEach((y, i) => { // ogni spira sale da sinistra a destra davanti al tronco
    const R = 1.9 + min(i, 4 - i) * 0.15, L = cx(y) - hw, W = hw * 2;
    for (let t = 0; t <= 1; t += 0.02) for (let k = 0; k < 2; k++) b.tint(L + t * W, y - t * 6 + sin(t * PI) * 2.6 + R + 1.5 + k, 0x14111e, 0.28);
    body(put, t => [L + (1 - cos(t * PI)) / 2 * W, y - t * 6 + sin(t * PI) * 2.6, R * (0.86 + 0.14 * sin(t * PI))], 36, i * 5); // gira attorno al bordo
  });
  const N = FRAMES.foresta[0], draw = k => {
    const o = new Map(), set = (X, Y, c) => o.set(`${round(X)},${round(Y)}`, c), a = (k / N) * PI * 2;
    // coda che pende e si arriccia
    const ty = 94, tx = cx(ty) - hw + 1; body(set, t => [tx - 1 - sin(t * 2.6) * 4 + sin(a + t * 3) * t * 1.4, ty - 4 + t * 12, 1.7 * (1 - t) + 0.4], 13, 3);
    // collo a esse che esce dal tronco, poi la testa
    const hx = cx(60) - hw - 14 + sin(a) * 1.8, hy = 66 + cos(a) * 1.2, sx = cx(54) - hw + 5, sy = 55;
    const P = [[sx, sy], [sx - 9, sy - 6], [hx + 14, hy + 7], [hx + 6, hy + 1]];
    // il collo spunta da dietro il tronco
    body((X, Y, c) => { if (X < cx(Y) - hw + 0.5) set(X, Y, c); }, t => { const u = 1 - t, f = q => u * u * u * P[0][q] + 3 * u * u * t * P[1][q] + 3 * u * t * t * P[2][q] + t * t * t * P[3][q]; return [f(0), f(1), 1.9 - t * 0.2]; }, 18, 2);
    const HX = round(hx), HY = round(hy) - 2;
    SNAKE_HEAD.forEach((row, y) => [...row].forEach((c, xx) => { if (c === '.') return; const blink = k === 6 && c === 'e'; set(HX + xx, HY + y, blink ? SNAKE[1] : { k: 0x1c2a1c, L: SNAKE[3], G: SNAKE[2], D: SNAKE[0], Y: SNAKE[4], e: 0x1c1424 }[c]); }));
    const tg = [0, 2, 4, 2, 4, 0, 0, 0, 0, 0][k] || 0;
    for (let i = 1; i <= tg; i++) { if (i < 4) set(HX - i, HY + 3, 0xe2443a); else { set(HX - i, HY + 2, 0xff6a5a); set(HX - i, HY + 4, 0xff6a5a); } }
    return o;
  };
  b.after = () => {
    const F = Array.from({ length: N }, (_, k) => draw(k)), all = new Set(F.flatMap(m => [...m.keys()]));
    all.forEach(K => { const [X, Y] = K.split(',').map(Number); b.an(X, Y, k => F[k % N].get(K) ?? null); });
  };
}
function fern(b, x, y, h, c) { for (let a = -4; a <= 4; a++) for (let k = 0; k < h; k++) { const t = k / h, X = x + a * k * 0.32, Y = y - k * (1 - abs(a) * 0.13) + t * t * abs(a) * 1.8; b.set(X, Y, c[1]); if (k % 2) { b.set(X - 1, Y + 1, c[0]); b.set(X + 1, Y - (a < 1 ? 1 : 0), c[2]); } } }
function palm(b, x, y, h, r) {
  for (let k = 0; k < h; k++) { const X = x + sin(k / h * 1.4) * 3; b.set(X, y - k, k % 3 ? 0xa87a4a : 0x7a5234); b.set(X + 1, y - k, 0x7a5234); }
  const tx = x + 3, ty = y - h; for (let a = 0; a < 7; a++) { const an = PI * (0.02 + a * 0.16), L = h * 0.5; for (let k = 0; k < L; k++) { const X = tx - cos(an) * k, Y = ty - sin(an) * k * 0.6 + (k / L) ** 2 * h * 0.28; b.set(X, Y, a < 4 ? 0x5fa04a : 0x3a7a42); b.set(X, Y + 1, 0x2c6040); } }
}
function cactus(b, x, base, h, seed) {
  const g = [0x24583c, 0x34784a, 0x529a54, 0x82be64]; shadow(b, x + 6, base, h * 0.35, 2);
  const arm = (cx, y0, y1, w) => { for (let y = y1; y <= y0; y++) for (let i = 0; i < w; i++) { if (y === y1 && (i === 0 || i === w - 1)) continue; b.set(cx - w / 2 + i, y, i % 2 && w > 4 ? tone(g, 0.45 - i / w * 0.4, i, y) : tone(g, 0.95 - i / w * 0.8, i, y)); } };
  const w = max(3, round(h / 5)), a = max(2, round(h / 8)), d = round(h / 3.4);
  arm(x - d, base - h * 0.4, base - h * 0.76, a); arm(x + d, base - h * 0.32, base - h * 0.62, a);
  for (let i = 0; i < d; i++) for (let k = 0; k < a; k++) { b.set(x - i, base - h * 0.4 + k, g[k ? 1 : 2]); b.set(x + i, base - h * 0.32 + k, g[k ? 0 : 1]); }
  arm(x, base, base - h, w); if (h > 20) { b.rect(x - 1, base - h - 2, 3, 2, 0xf28aac); b.set(x, base - h - 3, 0xffd0dc); }
}
function cabin(b, x, y) {
  const wd = [0x4a2c24, 0x6a4030, 0x8c5a3c, 0xb07a4e];
  for (let j = 0; j < 18; j++) for (let i = -17; i <= 17; i++) b.set(x + i, y - j, j % 4 === 0 ? wd[0] : tone(wd, 0.75 - (i + 17) / 34 * 0.4 + (noise(i * 0.2, j, 3) - 0.5) * 0.4, x + i, y - j));
  b.rect(x + 9, y - 38, 5, 12, 0x6a6474); b.rect(x + 9, y - 38, 2, 12, 0x8a8494); b.rect(x + 8, y - 40, 7, 2, 0xffffff);
  for (let k = 0; k < 16; k++) { const w = 22 - k * 1.25; for (let i = -w; i <= w; i++) b.set(x + i, y - 17 - k, k < 2 ? 0x86a6cc : i < -w * 0.2 + k ? 0xffffff : 0xc6dcee); }
  b.rect(x - 4, y - 12, 8, 13, wd[0]); b.rect(x - 3, y - 11, 6, 12, 0x7a3a30); b.set(x + 1, y - 5, 0xf6d24a);
  for (const wx of [x - 14, x + 7]) { b.rect(wx, y - 12, 7, 6, 0x4a2c24); b.rect(wx + 1, y - 11, 5, 4, 0xffd87a); b.rect(wx + 3, y - 11, 1, 4, 0x8c5a3c); b.rect(wx - 1, y - 6, 9, 1, 0xffffff); b.glow(wx + 3, y - 9, 13, 0xffb84a, 0.45); }
  for (let i = -20; i <= 20; i += 4) b.rect(x + i, y - 16, 1, 1 + abs(i) % 3, 0xe6f4fc);
}
function snowman(b, x, y) {
  const w = [0x8fb0d6, 0xbcd4ea, 0xe8f2fa, 0xffffff]; shadow(b, x + 3, y, 10, 2);
  blob(b, [[x, y - 5, 7.5, 6]], w, { flat: y }); blob(b, [[x, y - 13, 5.5, 5]], w); blob(b, [[x, y - 20, 4.4, 4.2]], w);
  b.set(x - 2, y - 21, 0x1c1830); b.set(x + 1, y - 21, 0x1c1830); b.rect(x - 1, y - 19, 4, 1, 0xf2924a); b.rect(x - 4, y - 17, 9, 2, 0xe2443a); b.rect(x + 3, y - 16, 2, 5, 0xc83a34);
  b.set(x, y - 13, 0x1c1830); b.set(x, y - 10, 0x1c1830); b.rect(x - 5, y - 25, 10, 1, 0x2c2440); b.rect(x - 3, y - 30, 6, 5, 0x2c2440); b.rect(x - 3, y - 26, 6, 1, 0xe2443a);
  for (let k = 0; k < 7; k++) { b.set(x - 5 - k, y - 14 - k * 0.6, 0x6a4636); b.set(x + 5 + k, y - 14 - k * 0.5, 0x6a4636); } b.set(x - 10, y - 20, 0x6a4636); b.set(x + 11, y - 19, 0x6a4636);
}
function windmill(b, x, y) {
  for (let k = 0; k < 30; k++) { const w = 7 - k * 0.12; for (let i = -w; i <= w; i++) b.set(x + i, y - k, tone([0x9a8a8c, 0xc4b4a8, 0xe8dcc8, 0xfff8e8], 0.8 - (i + w) / (2 * w) * 0.8, floor(x + i), y - k)); }
  for (let k = 0; k < 8; k++) { const w = 6 - k * 0.75; for (let i = -w; i <= w; i++) b.set(x + i, y - 30 - k, i < 0 ? 0xd8604a : 0xa83a3a); }
  b.rect(x - 1, y - 7, 3, 8, 0x6a4636); b.rect(x - 1, y - 18, 2, 3, 0x4a3a4a);
  const N = 6, cy = y - 29, seen = new Set();
  const cell = k => { const m = new Map(); for (let q = 0; q < 4; q++) { const a = (q + k / N) * PI / 2, dx = cos(a), dy = sin(a); for (let d = 0; d < 20; d += 0.5) { m.set(`${round(x + dx * d)},${round(cy + dy * d)}`, 0x6a4636); if (d > 5) for (let w = 1; w < 4.4; w += 0.5) { const X = round(x + dx * d - dy * w), Y = round(cy + dy * d + dx * w), K = `${X},${Y}`; if (!m.has(K)) m.set(K, floor(d) % 4 === 0 ? 0xc8b8a0 : 0xfff8e8); } } } return m; };
  const F = Array.from({ length: N }, (_, k) => cell(k)); F.forEach(m => m.forEach((_, K) => seen.add(K)));
  b.after = () => seen.forEach(K => { const [X, Y] = K.split(',').map(Number); b.an(X, Y, k => F[k % N].get(K) ?? null); });
}
function farm(b, x, y) {
  for (let j = 0; j < 10; j++) for (let i = -11; i <= 11; i++) b.set(x + i, y - j, i > 4 ? 0x9a3438 : (i + 20) % 4 ? 0xc84a42 : 0xa83a3a);
  for (let k = 0; k < 8; k++) for (let i = -13 + k * 0.9; i <= 13 - k * 0.9; i++) b.set(x + i, y - 9 - k, k === 0 ? 0x3a2a3a : i > 5 ? 0x5a4454 : 0x7a5c68);
  b.rect(x - 3, y - 6, 6, 7, 0xf4e8d8); b.rect(x - 2, y - 5, 4, 6, 0x7a2c34); b.rect(x + 6, y - 6, 3, 3, 0xffe8a0); b.rect(x - 9, y - 6, 3, 3, 0xffe8a0);
}
function greenhouse(b, x, y) {
  for (let i = -24; i <= 24; i++) { const h = 14 + sqrt(max(0, 24.5 ** 2 - i * i)) * 0.62; for (let j = 0; j < h; j++) { const fr = i % 8 === 0 || j > h - 1.5 || j === 13 || j === 0; b.set(x + i, y - j, fr ? 0xf8fafa : tone([0x74b4a4, 0x98d0c0, 0xc0e8e0, 0xe8fbf8], 0.5 + ((i + j) % 17 < 4 ? 0.35 : 0) - (j < 9 ? 0.4 * noise(i * 0.4, j * 0.3, 2) : 0), x + i, y - j)); } }
}
function fountain(b, x, y) {
  const st = [0x7a7488, 0xa29aa6, 0xc8c0c0, 0xece6dc], wt = [0x3f8ac0, 0x5fb0dc, 0x92d4f0, 0xd8f4fc];
  shadow(b, x, y + 3, 27, 7, 0.22);
  const bowl = (cy, rx, ry, h) => {
    for (let i = -rx; i <= rx; i++) { const e = sqrt(1 - (i / rx) ** 2) * ry; for (let j = 0; j <= e + h; j++) b.set(x + i, cy + j, tone(st, 0.82 - (i + rx) / (2 * rx) * 0.6 - j / (h + ry) * 0.25, x + i, round(cy + j))); for (let j = -e; j <= e; j++) { const rim = (i / (rx - 2)) ** 2 + (j / max(1, ry - 1.2)) ** 2 > 1; if (rim) b.set(x + i, cy + j, 0xf8f4ea); else { const v = 0.3 + (j + ry) / ry * 0.18; b.set(x + i, cy + j, tone(wt, v, x + i, round(cy + j))); b.an(x + i, cy + j, k => tone(wt, v + 0.4 * sin(hypot(i, j * rx / ry) * 0.8 - k * PI / 2) * (0.4 + 0.6 * abs(i) / rx), x + i, round(cy + j))); } } }
  };
  bowl(y, 23, 6, 4);
  b.rect(x - 3, y - 14, 6, 15, st[2]); b.rect(x + 1, y - 14, 2, 15, st[1]); b.rect(x - 4, y - 2, 8, 3, st[1]);
  bowl(y - 15, 11, 3, 2); b.rect(x - 1, y - 24, 3, 9, st[2]); b.rect(x + 1, y - 24, 1, 9, st[1]);
  // getti: archi di gocce che scorrono
  b.after = () => {
    for (const d of [-1, 1]) {
      for (let t = 0; t < 1; t += 0.03) { const X = x + d * t * 9, Y = y - 26 - sin(t * PI) * 6 + t * t * 13; const f = k => ((floor(t * 33) - k + 40) % 4 < 2 ? 0xffffff : 0x92d4f0); b.an(X, Y, f); }
      for (let t = 0; t < 1; t += 0.03) { const X = x + d * (10 + t * 5), Y = y - 14 + t * t * 15; const f = k => ((floor(t * 33) - k + 40) % 4 < 3 ? 0xd8f4fc : null); b.an(X, Y, f); b.an(X + d, Y, f); }
    }
    for (let k = 0; k < 5; k++) b.an(x, y - 25 - k, q => ((q + k) % 4 < 3 ? 0xffffff : 0xd8f4fc));
  };
}

// ---------- texture e scena viva ----------
const FRAMES = { prateria: [6, 210], foresta: [10, 190] }; // quanti fotogrammi e ogni quanti ms; gli altri 4 da 190
const made = {};
function scene2(id) {
  if (!made[id]) { const s = new Buf(), b = new Buf(); PAINT[id](s, b, rng(17 + id.length * 97)); b.after?.(); made[id] = { s, b }; }
  return made[id];
}
export function reg(scene, key, draw) {
  if (!scene.textures.exists(key)) scene.textures.addCanvas(key, draw());
  return key;
}
// sfondo fermo, tutto in un'immagine (per la guida)
export function terrainKey(scene, id) {
  return reg(scene, `bg_${id}`, () => { const { s, b } = scene2(id), c = s.canvas(); for (const l of [b.canvas(), b.canvas(0)]) c.getContext('2d').drawImage(l, 0, 0); return c; });
}

const BUGS = {
  butterfly: [['x.x', 'xox', '.o.'], ['...', 'xo.', '.o.']],
  bird: [['x...x', '.xxx.', '..x..'], ['.....', 'xxxxx', '..x..']],
};
function critter(scene, kind, col) {
  return BUGS[kind].map((rows, i) => reg(scene, `bug_${kind}_${col}_${i}`, () => { const b = new Buf(rows[0].length, 3); rows.forEach((r, y) => [...r].forEach((c, x) => c !== '.' && b.set(x, y, c === 'o' ? 0x2c2034 : col))); return b.canvas(); }));
}

// Mette lo sfondo nella scena. live = nuvole, particelle, acqua, lava...
export function backdrop(scene, id, live = true) {
  if (!live) return scene.add.image(0, 0, terrainKey(scene, id)).setOrigin(0).setScale(BG_SCALE).setDepth(-12);
  const put = (key, d) => scene.add.image(0, 0, key).setOrigin(0).setScale(BG_SCALE).setDepth(d);
  put(reg(scene, `bs_${id}`, () => scene2(id).s.canvas()), -12);
  put(reg(scene, `bf_${id}`, () => scene2(id).b.canvas()), -10);
  if (scene2(id).b.live.size) {
    const [n, ms] = FRAMES[id] || [4, 190];
    const keys = Array.from({ length: n }, (_, k) => reg(scene, `ba_${id}_${k}`, () => scene2(id).b.canvas(k)));
    const im = put(keys[0], -9); let k = 0;
    scene.time.addEvent({ delay: ms, loop: true, callback: () => { if (im.active) im.setTexture(keys[k = (k + 1) % n]); } });
  }
  LIVE[id]?.(scene);
  return scene;
}

const R = (a, b) => a + Math.random() * (b - a);
const dust = (scene, o, d = -5) => scene.add.particles(0, 0, 'px', { x: { min: 0, max: 960 }, y: -10, advance: o.lifespan || 0, ...o }).setDepth(d);
// Con span le nuvole restano a gruppi: list = [y, larghezza, x di partenza], tutte alla stessa velocita' (px/s),
// e il giro ricomincia dopo span pixel, cosi' gli spazi tra un gruppo e l'altro non cambiano mai.
function clouds(scene, ramp, list, kind = 'puff', { span, speed } = {}) {
  const shift = span ? -Math.random() * span : 0;
  list.forEach(([y, w, ms, a = 1], i) => {
    const [h, draw] = CLOUDS[kind];
    const key = reg(scene, `cl_${kind}_${ramp[0]}_${w}`, () => { const b = new Buf(w + 16, round(h(w))); draw(b, w, ramp, w + 5); return b.canvas(); });
    const im = scene.add.image(0, y, key).setScale(BG_SCALE).setAlpha(a).setDepth(-11), hw = im.displayWidth / 2;
    if (span) {
      const run = x0 => { im.x = x0; scene.tweens.add({ targets: im, x: -hw, duration: ((x0 + hw) / speed) * 1000, onComplete: () => run(span - hw) }); };
      run(ms + shift < -hw ? ms + shift + span : ms + shift); return;
    }
    // da destra verso sinistra, poi ricomincia da destra
    const go = x0 => { im.x = x0; scene.tweens.add({ targets: im, x: -hw, duration: ms * 0.6 * (x0 + hw) / 1000, onComplete: () => go(960 + hw) }); };
    go(((i + 0.3) / list.length) * 1000 + R(-60, 60));
  });
}
function butterflies(scene, cols) {
  cols.forEach((col, i) => {
    const k = critter(scene, 'butterfly', col), im = scene.add.image(R(60, 900), R(300, 420), k[0]).setScale(BG_SCALE).setDepth(-4); let f = 0;
    scene.time.addEvent({ delay: 110 + i * 14, loop: true, callback: () => im.active && im.setTexture(k[f ^= 1]) });
    const fly = () => im.active && scene.tweens.add({ targets: im, x: clamp(im.x + R(-170, 170), 30, 930), y: clamp(im.y + R(-60, 60), 270, 470), duration: R(1600, 3000), ease: 'Sine.easeInOut', onComplete: fly });
    fly();
  });
}
function birds(scene, col, y, every, n = 1) {
  const go = () => { for (let i = 0; i < n; i++) { const k = critter(scene, 'bird', col), im = scene.add.image(-30 - i * 34, y + (i % 2) * 16 + R(-6, 6), k[0]).setScale(BG_SCALE).setDepth(-10.5); let f = 0; const ev = scene.time.addEvent({ delay: 210 + i * 20, loop: true, callback: () => im.active && im.setTexture(k[f ^= 1]) }); scene.tweens.add({ targets: im, x: 1000, duration: 15000, onComplete: () => { ev.remove(); im.destroy(); } }); scene.tweens.add({ targets: im, y: im.y - 26, duration: 2600, yoyo: true, repeat: 3, ease: 'Sine.easeInOut' }); } };
  scene.time.delayedCall(1500, go); scene.time.addEvent({ delay: every, loop: true, callback: go });
}
function smoke(scene, x, y, tint, o = {}) {
  scene.add.particles(0, 0, 'px', { x: { min: x - 6, max: x + 6 }, y, lifespan: 5200, speedY: { min: -30, max: -16 }, speedX: { min: -14, max: -3 }, scale: { start: 4, end: 11 }, alpha: { start: 0.42, end: 0 }, tint, frequency: 330, advance: 5200, ...o }).setDepth(-9.5);
}
const LIVE = {
  foresta(scene) {
    // raggi di sole che respirano
    [[92, 26, 0.13], [168, 40, 0.17], [236, 20, 0.12], [282, 32, 0.14]].forEach(([x, w, a], i) => {
      const key = reg(scene, `ray_${w}`, () => { const b = new Buf(w + 60, 140); for (let y = 0; y < 140; y++) for (let k = 0; k < w; k++) if (y < 112 || bay(k, y) > (y - 112) / 28) b.set(k + 58 - y * 0.42, y, 0xfff6c0); return b.canvas(); });
      const im = scene.add.image(x * 2.5, 40, key).setOrigin(0.5, 0).setScale(BG_SCALE).setAlpha(a * 0.35).setDepth(-8);
      scene.tweens.add({ targets: im, alpha: a, duration: 2600 + i * 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    });
    dust(scene, { lifespan: 9000, speedY: { min: 24, max: 44 }, speedX: { min: -26, max: 26 }, tint: [0x76b055, 0xd8b04a, 0xe08a3a], scale: 1.6, alpha: 0.9, frequency: 700 });
    dust(scene, { y: { min: 150, max: 430 }, lifespan: 4200, speedY: { min: -9, max: 5 }, speedX: { min: -9, max: 9 }, tint: 0xfff6b0, scale: 1, alpha: { values: [0, 0.9, 0] }, frequency: 240 });
  },
  deserto(scene) {
    dust(scene, { x: 970, y: { min: 310, max: 540 }, lifespan: 6000, speedX: { min: -260, max: -150 }, tint: [0xfadb9a, 0xfff0c0], scale: { min: 0.8, max: 1.5 }, alpha: 0.65, frequency: 110 });
    birds(scene, 0x5a3438, 120, 26000, 2);
    // ogni tanto passa un cespuglio che rotola
    const key = reg(scene, 'tumble', () => { const b = new Buf(13, 13); for (let i = 0; i < 90; i++) { const a = i * 2.4, d = 2.5 + (i % 7) * 0.62; b.set(6 + cos(a) * d, 6 + sin(a) * d, [0x7a5234, 0xa87a4a, 0xd0a868][i % 3]); } return b.canvas(); });
    const go = () => { const y = R(330, 350), im = scene.add.image(990, y, key).setScale(BG_SCALE).setDepth(-4); scene.tweens.add({ targets: im, x: -40, angle: -1500, duration: 7500, onComplete: () => im.destroy() }); scene.tweens.add({ targets: im, y: y - 24, duration: 420, yoyo: true, repeat: 8, ease: 'Quad.easeOut' }); };
    scene.time.delayedCall(2500, go); scene.time.addEvent({ delay: 14000, loop: true, callback: go });
  },
  neve(scene) {
    clouds(scene, [0x7c98bc, 0x9db6d2, 0xc2d4e6, 0xe4eef6, 0xffffff], [
      [104, 62, 80], [118, 50, 205], [100, 70, 335], // gruppo da 3
      [112, 56, 800], [98, 74, 935], [120, 48, 1070], [104, 60, 1185], // gruppo da 4
    ], 'snow', { span: 1560, speed: 13 });
    smoke(scene, 520, 208, [0xf4f8fc, 0xd8e4f0]);
    dust(scene, { lifespan: 9000, speedY: { min: 40, max: 60 }, speedX: { min: -24, max: 6 }, scale: 1, alpha: 0.75, frequency: 70 }, -8);
    dust(scene, { x: { min: 0, max: 1040 }, lifespan: 6000, speedY: { min: 80, max: 120 }, speedX: { min: -44, max: -8 }, scale: { min: 1.6, max: 2.4 }, frequency: 130 });
  },
  vulcano(scene) {
    clouds(scene, [0x1c1222, 0x34202c, 0x54282e, 0x8e3c2c, 0xe2702e], [[86, 104, 52000], [128, 70, 66000], [76, 84, 58000], [112, 120, 60000]], 'ash');
    smoke(scene, 490, 88, [0x3a2430, 0x54303a, 0x2a1a28], { x: { min: 456, max: 524 }, lifespan: 7000, scale: { start: 9, end: 30 }, alpha: { start: 0.55, end: 0 }, frequency: 190, advance: 7000 });
    dust(scene, { x: { min: 460, max: 520 }, y: 92, lifespan: 1700, speedY: { min: -190, max: -90 }, speedX: { min: -70, max: 70 }, gravityY: 190, tint: [0xffc04a, 0xff8a2e, 0xe2502a], scale: { min: 1, max: 2.2 }, alpha: { start: 1, end: 0.2 }, frequency: 120 }, -9.4);
    dust(scene, { y: 550, lifespan: 4600, speedY: { min: -100, max: -45 }, speedX: { min: -18, max: 18 }, tint: [0xff8a2e, 0xffc04a, 0xe2502a], scale: { min: 1, max: 1.8 }, alpha: { start: 1, end: 0 }, frequency: 90 });
  },
  prateria(scene) {
    clouds(scene, WHITE, [[104, 96, 70000], [88, 60, 100000], [150, 40, 130000, 0.85], [118, 74, 84000]]);
    birds(scene, 0x3a4a6a, 130, 24000, 3);
    butterflies(scene, [0xffffff, 0xf6d24a]);
    dust(scene, { x: 970, y: { min: 300, max: 520 }, lifespan: 9000, speedX: { min: -130, max: -90 }, speedY: { min: -12, max: 10 }, tint: 0xffffff, scale: 1, alpha: 0.8, frequency: 900 });
  },
  giardino(scene) {
    clouds(scene, [0xb8d4ec, 0xdceaf6, 0xfaf2f6, 0xffffff], [[92, 74, 90000], [120, 50, 120000]]);
    butterflies(scene, [0xf6d24a, 0xffffff, 0x8a9af0, 0xf28aac]);
    dust(scene, { lifespan: 9500, speedY: { min: 30, max: 48 }, speedX: { min: -34, max: 10 }, tint: [0xfcc4d2, 0xf09ab8, 0xffeaee], scale: { min: 1.2, max: 2 }, alpha: 0.95, frequency: 210 });
  },
  montagna(scene) {
    clouds(scene, [0x86a8d2, 0xb0cce8, 0xdaeaf6, 0xffffff], [[92, 92, 66000], [150, 54, 90000], [80, 70, 76000], [128, 44, 100000]], 'lens');
    birds(scene, 0x2c2a40, 150, 22000, 1);
    dust(scene, { x: 970, y: { min: 60, max: 480 }, lifespan: 5000, speedX: { min: -300, max: -190 }, speedY: { min: -6, max: 10 }, tint: 0xffffff, scale: { min: 0.8, max: 1.4 }, alpha: 0.55, frequency: 170 });
    dust(scene, { x: { min: 66, max: 108 }, y: { min: 318, max: 330 }, lifespan: 1300, speedY: { min: -26, max: -10 }, speedX: { min: -12, max: 12 }, tint: 0xffffff, scale: { start: 2, end: 5 }, alpha: { start: 0.5, end: 0 }, frequency: 120 }, -8);
  },
  citta(scene) {
    clouds(scene, [0x5a3a7a, 0x8a4c88, 0xc86c88, 0xf6a884], [[70, 110, 80000], [120, 130, 100000], [84, 84, 90000]], 'streak');
    // finestre che si accendono e insegna che sfarfalla
    for (let i = 0; i < 9; i++) { const g = scene.add.rectangle(round(R(10, 374)) * 2.5, round(R(66, 86)) * 2.5, 5, 7.5, 0xffeab0).setOrigin(0).setDepth(-8).setAlpha(0); scene.time.addEvent({ delay: R(1800, 5200), loop: true, callback: () => g.active && g.setAlpha(g.alpha ? 0 : 0.9) }); }
    [[128, 0], [256, 1]].forEach(([x, i]) => { const h = scene.add.ellipse(x * 2.5 + 3, 190, 74, 60, 0xffe08a, 0.13).setDepth(-8); scene.time.addEvent({ delay: 130 + i * 40, loop: true, callback: () => h.active && h.setAlpha(Math.random() < 0.06 ? 0.2 : 1) }); });
    dust(scene, { y: { min: 176, max: 200 }, x: [310, 330, 640, 656, 72, 900], lifespan: 1800, speedX: { min: -18, max: 18 }, speedY: { min: -14, max: 14 }, tint: 0xfff0b0, scale: 0.9, alpha: { values: [0, 1, 0] }, frequency: 420 });
  },
};
export const TERRAIN_ART = Object.keys(PAINT);
