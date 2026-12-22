// Aspetto dell'interfaccia: cornici di legno, tavolette, targhette e caselle disegnate pixel per pixel.
// Ogni pezzo e' una texture (un pixel disegnato = 2 pixel del gioco), creata la prima volta che serve.
import { Buf, tone, noise, hash, reg, mix } from './scenery.js';

export const PX = 2;
const OUT = 0x1a1018;                                             // contorno
export const WOOD = 0x8f5c34;                                     // colore base dei pulsanti neutri
export const FRAMES = {                                           // dal buio alla luce
  wood: [0x46291a, 0x6a4127, 0x8f5c34, 0xb57d48, 0xdca868],
  iron: [0x343748, 0x535870, 0x7a8098, 0xa8aec2, 0xdde1ee],
  gold: [0x6a4012, 0xa06a1c, 0xd39c30, 0xf3cc58, 0xfff2b0],
  paper: [0x8a6a48, 0xa8865c, 0xc8a878, 0xe0c898, 0xf4e4c0],
};
const INSIDE = 0x211a2a;
const scaleOf = c => [mix(c, 0x120814, 0.62), mix(c, 0x1a0c1c, 0.34), c, mix(c, 0xffe9c0, 0.26), mix(c, 0xfff8e0, 0.55)];
const art = v => Math.max(4, Math.round(v / PX));
const put = (scene, key, x, y) => scene.add.image(x, y, key).setScale(PX);

// venature del legno: lungo l'asse a, con il nodo ogni tanto
const grain = (a, b, s) => (noise(a * 0.09, b * 0.9, s) - 0.5) * 0.5 + (hash(a >> 3, b, s) > 0.86 ? -0.16 : 0);
// ombra trasparente (Buf scrive solo pixel pieni)
const shade = (b, x, y, a) => { const i = y * b.w + x; if (x >= 0 && y >= 0 && x < b.w && y < b.h && !b.d[i]) b.d[i] = (Math.round(a * 255) << 24) | 0x140a10; };

function paintFrame(w, h, ramp, fill, corners) {
  const b = new Buf(w, h), paper = ramp === FRAMES.paper;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const cx = Math.min(x, w - 1 - x), cy = Math.min(y, h - 1 - y), d = Math.min(cx, cy);
    if (cx + cy < 2) continue;
    if (d === 0 || cx + cy === 2) { b.set(x, y, OUT); continue; }
    if (d < 4 && !paper) {
      const horiz = cy <= cx, first = horiz ? y < h / 2 : x < w / 2;         // lato alto e sinistro in luce
      const v = (first ? [0.92, 0.66, 0.4] : [0.5, 0.62, 0.22])[d - 1] - (horiz ? 0 : 0.06);
      b.set(x, y, tone(ramp, v + (horiz ? grain(x, y, 3) : grain(y, x, 9)) * 0.7, x, y, 0.2)); continue;
    }
    if (d === 4 && !paper) { b.set(x, y, OUT); continue; }
    if (paper) { b.set(x, y, d === 1 ? ramp[3] : tone([mix(fill, ramp[2], 0.5), fill, fill], 0.5 + (noise(x * 0.2, y * 0.2, 4) - 0.3), x, y)); continue; }
    // interno: un po' piu' chiaro in alto, ombra della cornice sul bordo
    const t = (y - 5) / Math.max(1, h - 10);
    let c = tone([mix(fill, 0x0c0812, 0.32), fill, mix(fill, 0x6a5478, 0.13)], 0.92 - t * 0.8, x, y, 0.9);
    if (y === 5 || x === 5) c = mix(fill, 0x08040c, 0.5);
    b.set(x, y, c);
  }
  if (corners) {
    // cantonali di metallo con un chiodo
    const m = ramp === FRAMES.gold || ramp === FRAMES.iron ? ramp : FRAMES.gold, L = Math.min(8, Math.floor(Math.min(w, h) / 4));
    for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) {
      if (i + j < 2 || (i > 4 && j > 4) || (i > 3 && j > 3)) continue;
      const edge = i === 0 || j === 0 || i + j === 2 || i === L - 1 || j === L - 1;
      const nail = i === 2 && j === 2;
      for (const [fx, fy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const lit = 0.72 - (fy ? 0.22 : 0) - (fx ? 0.1 : 0) - (i === 3 || j === 3 ? 0.25 : 0);
        b.set(fx ? w - 1 - i : i, fy ? h - 1 - j : j, edge ? OUT : nail ? m[4] : tone(m, lit, i, j, 0.2));
      }
    }
  }
  return b.canvas();
}

// Riquadro con cornice. o: frame 'wood' | 'iron' | 'gold' | 'paper', fill, corners
export function frame(scene, x, y, w, h, o = {}) {
  const f = FRAMES[o.frame] ? o.frame : 'wood', out = f === 'paper' ? 0 : 2; // la cornice sporge di 2 pixel per lato
  const W = art(w) + out * 2, H = art(h) + out * 2, fill = o.fill ?? (f === 'paper' ? 0xfff6e0 : INSIDE), corners = o.corners ?? (f !== 'paper' && H > 26);
  return put(scene, reg(scene, `ui_f_${f}_${W}_${H}_${fill}_${corners}`, () => paintFrame(W, H, FRAMES[f], fill, corners)), x - out * PX, y - out * PX).setOrigin(0);
}

// Casella incassata (squadra, ritratti, scelta degli animali). sel = bordo d'oro
export function slotKey(scene, w, h, o = {}) {
  const W = art(w), H = art(h), fill = o.fill ?? 0x2e2438, line = o.line ?? 0x5a4358;
  return reg(scene, `ui_s_${W}_${H}_${fill}_${line}_${!!o.sel}`, () => {
    const b = new Buf(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const cx = Math.min(x, W - 1 - x), cy = Math.min(y, H - 1 - y), d = Math.min(cx, cy);
      if (cx + cy < 1) continue;
      if (d === 0) { b.set(x, y, o.sel ? FRAMES.gold[y < H / 2 ? 3 : 2] : OUT); continue; }
      if (d === 1) { b.set(x, y, o.sel ? OUT : line); continue; }
      const t = y / H; let c = tone([mix(fill, 0x0c0812, 0.3), fill, mix(fill, 0xffffff, 0.08)], o.sel ? 1 - t * 0.6 : 0.8 - t * 0.6, x, y, 0.9);
      if (y === 2) c = mix(fill, 0x08040c, 0.4);
      b.set(x, y, c);
    }
    return b.canvas();
  });
}
export const slot = (scene, x, y, w, h, o) => put(scene, slotKey(scene, w, h, o), x, y).setOrigin(0);

// Tavoletta dei pulsanti. state: 'up' | 'over' | 'down' | 'off'; fillTo 0-1 = quanto e' piena (ultimate)
export const lipOf = h => (h >= 30 ? 3 : 2);
export function plankKey(scene, w, h, color, state = 'up', o = {}) {
  const W = art(w), H = art(h), part = o.fillTo == null ? -1 : Math.round((W - 4) * Math.max(0, Math.min(1, o.fillTo)));
  return reg(scene, `ui_b_${W}_${H}_${color}_${state}_${!!o.sel}_${!!o.dull}_${part}`, () => {
    const b = new Buf(W, H), lip = lipOf(h), dy = state === 'down' ? lip - 1 : 0, bottom = H - 1, face = H - 1 - lip + dy; // face = prima riga dello spessore
    const off = state === 'off', base = off ? 0x565064 : state === 'over' ? mix(color, 0xffe8b8, 0.2) : o.dull ? mix(color, 0x231a2c, 0.5) : color;
    const rampA = scaleOf(base), rampB = scaleOf(mix(0xb8892a, 0x565064, 0.3)), wood = !off && color === WOOD;
    for (let y = dy; y < H; y++) for (let x = 0; x < W; x++) {
      const cx = Math.min(x, W - 1 - x), top = y - dy, cy = Math.min(top, bottom - y);
      if (cx + cy < 2) continue;
      if (cx === 0 || cy === 0 || cx + cy === 2) { b.set(x, y, o.sel ? FRAMES.gold[3] : OUT); continue; }
      const ramp = part >= 0 && x - 2 < part ? rampB : rampA;
      if (y >= face) { b.set(x, y, y === face ? ramp[1] : ramp[0]); continue; }
      if (top === 1) { b.set(x, y, off ? ramp[3] : ramp[4]); continue; }
      let v = 0.58 - (top / (face - dy)) * 0.14 + (cx === 1 ? (x < W / 2 ? 0.2 : -0.18) : 0);
      v += off ? (hash(x >> 1, y, 5) - 0.5) * 0.16 : grain(x, y, W) * (wood ? 0.75 : 0.34);
      b.set(x, y, tone(ramp, v, x, y, 0.3));
      if (o.sel && cx === 1) b.set(x, y, OUT);
    }
    // chiodini ai lati, se c'e' posto
    if (!off && W > 60 && H > 14) for (const nx of [3, W - 4]) { const ny = Math.round((dy + face) / 2); b.set(nx, ny, rampA[4]); b.set(nx, ny + 1, rampA[0]); }
    return b.canvas();
  });
}

// Targhetta per i titoli: tavola con le punte tagliate e due borchie. Ritorna un container centrato in x, y.
export function plaque(scene, x, y, w, h = 40) {
  const W = art(w), H = art(h);
  return put(scene, reg(scene, `ui_p_${W}_${H}`, () => {
    const b = new Buf(W, H + 2), cut = Math.floor(H / 2);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const cx = Math.min(x, W - 1 - x), cy = Math.min(y, H - 1 - y), k = cx - Math.abs(Math.min(cy, cut) - Math.floor(cut / 2)) * 0.6; // estremita' a coda di rondine
      if (k < 0) continue;
      if (k < 1.2 || cy === 0) { b.set(x, y, OUT); continue; }
      const v = y === 1 ? 0.95 : y === H - 2 ? 0.14 : y === H - 3 ? 0.3 : 0.56 - (y / H) * 0.12 + grain(x, y, 21) * 0.8;
      b.set(x, y, tone(FRAMES.wood, v, x, y, 0.3));
    }
    for (const nx of [7, W - 9]) { b.rect(nx, Math.floor(H / 2) - 1, 2, 2, FRAMES.gold[3]); b.set(nx, Math.floor(H / 2) - 1, FRAMES.gold[4]); b.rect(nx, Math.floor(H / 2) + 1, 2, 1, OUT); }
    for (let x = 4; x < W - 4; x++) for (let j = 0; j < 2; j++) shade(b, x, H + j, 0.35);
    return b.canvas();
  }), x, y);
}

// Cerchio dell'albero dei talenti
export function disc(scene, r, fill, stroke, o = {}) {
  const R = Math.round(r / PX), G = o.gold ? 3 : 0, S = (R + G) * 2 + 1, c = R + G, th = o.thick ? 2 : 1;
  return put(scene, reg(scene, `ui_d_${R}_${fill}_${stroke}_${!!o.gold}_${!!o.dim}_${th}`, () => {
    const b = new Buf(S, S + 1), line = o.dim ? mix(stroke, 0x211a2a, 0.35) : stroke;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const d = Math.hypot(x - c, y - c);
      if (G && Math.abs(d - (R + 2)) < 0.6) b.set(x, y, o.dim ? 0x7a5c26 : FRAMES.gold[3]);
      if (d > R + 0.4) continue;
      if (d > R - 0.6) b.set(x, y, OUT);
      else if (d > R - 0.6 - th) b.set(x, y, line);
      else { const v = 0.62 - ((x - c) + (y - c) * 1.6) / R * 0.17; b.set(x, y, tone(scaleOf(fill), o.dim ? 0.45 : v, x, y, 0.3)); }
    }
    return b.canvas();
  }), 0, 0);
}

// Carta di un personaggio: cornice del colore della classe, finestra col ritratto e riquadro delle statistiche.
export function cardKey(scene, w, h, color) {
  const W = art(w) + 1, H = art(h) + 2;
  return reg(scene, `ui_c_${color}`, () => {
    const b = new Buf(W, H), ramp = scaleOf(color), w0 = W - 1, h0 = H - 2, sky = [mix(color, 0xfff6e0, 0.62), mix(color, 0xfff6e0, 0.8), 0xfff6e0];
    for (let y = 0; y < h0; y++) for (let x = 0; x < w0; x++) {
      const cx = Math.min(x, w0 - 1 - x), cy = Math.min(y, h0 - 1 - y);
      if (cx + cy < 2) continue;
      if (cx === 0 || cy === 0 || cx + cy === 2) { b.set(x, y, OUT); continue; }
      const v = cx === 1 || cy === 1 ? (y < h0 / 2 && (cy === 1 || x < w0 / 2) ? 0.95 : 0.24) : 0.56 - (y / h0) * 0.14 + grain(x, y, 31) * 0.3;
      b.set(x, y, tone(ramp, v, x, y, 0.3));
    }
    const win = (x0, y0, x1, y1, paint) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) b.set(x, y, x === x0 || x === x1 || y === y0 || y === y1 ? OUT : paint(x, y)); };
    win(3, 11, w0 - 4, 46, (x, y) => (y > 39 ? tone([mix(color, 0x1a1018, 0.55), mix(color, 0x1a1018, 0.25), color], 0.7 - (y - 40) / 12 + (noise(x * 0.4, y, 2) - 0.5) * 0.4, x, y) : tone(sky, (y - 11) / 30 + (Math.hypot(x - w0 / 2, y - 28) < 13 ? 0.35 : 0), x, y)));
    win(3, 48, w0 - 4, h0 - 4, (x, y) => (y === 49 ? 0x120c16 : 0x261e30));
    for (let x = 3; x < W; x++) for (let y = h0; y < H; y++) shade(b, x, y, 0.4);
    for (let y = 3; y < h0; y++) shade(b, w0, y, 0.4);
    return b.canvas();
  });
}

export function cardBackKey(scene, w, h) {
  const W = art(w) + 1, H = art(h) + 2;
  return reg(scene, 'ui_c_back', () => {
    const b = new Buf(W, H), w0 = W - 1, h0 = H - 2, ramp = scaleOf(0x4a3790), g = FRAMES.gold, mx = (w0 - 1) / 2, my = (h0 - 1) / 2;
    for (let y = 0; y < h0; y++) for (let x = 0; x < w0; x++) {
      const cx = Math.min(x, w0 - 1 - x), cy = Math.min(y, h0 - 1 - y), d = Math.min(cx, cy), m = Math.hypot(x - mx, y - my);
      if (cx + cy < 2) continue;
      if (d === 0 || cx + cy === 2) { b.set(x, y, OUT); continue; }
      if (d === 3) { b.set(x, y, y < h0 / 2 ? g[3] : g[2]); continue; }
      if (m < 14.5) { b.set(x, y, m > 13.4 ? OUT : m > 12 ? g[y < my ? 3 : 2] : ramp[0]); continue; }
      const k = (Math.abs(x - mx) + Math.abs(y - my)) % 10; // losanghe attorno al centro
      b.set(x, y, tone(ramp, d < 3 ? 0.62 : k < 1.5 ? 0.72 : 0.4 - (y / h0) * 0.1, x, y, 0.3));
    }
    for (let x = 3; x < W; x++) for (let y = h0; y < H; y++) shade(b, x, y, 0.4);
    for (let y = 3; y < h0; y++) shade(b, w0, y, 0.4);
    return b.canvas();
  });
}
