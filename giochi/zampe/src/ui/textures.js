// Crea le texture del gioco a partire dalle griglie di sprites.js
// e dipinge gli sfondi dei terreni in pixel art (320x180, ingranditi x3).
import { ANIMAL_SPRITES, CLASS_GEAR, ICONS, NODE_GLYPHS, NODE_GLYPH_PALETTE } from '../data/sprites.js';
import { CLASS_IDS } from '../data/classes.js';
import { TERRAINS } from '../data/terrains.js';

export const COMP_W = 44, COMP_H = 48;

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

export function drawGrid(ctx, sprite, ox, oy) {
  sprite.rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.') continue;
      ctx.fillStyle = sprite.palette[ch];
      ctx.fillRect(ox + x, oy + y, 1, 1);
    }
  });
}

function register(scene, key, c) {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.addCanvas(key, c);
  tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
}

// Animale + cappello + arma della classe, piedi sul bordo inferiore.
export function composite(animal, cls) {
  const c = canvas(COMP_W, COMP_H);
  const ctx = c.getContext('2d');
  const a = ANIMAL_SPRITES[animal];
  const ax = 6, ay = COMP_H - a.rows.length;
  drawGrid(ctx, a, ax, ay);
  const gear = cls && CLASS_GEAR[cls];
  if (gear) {
    drawGrid(ctx, gear.hat, Math.round(ax + a.head.x - gear.hat.anchor.x), Math.round(ay + a.head.y - gear.hat.anchor.y));
    drawGrid(ctx, gear.weapon, Math.round(ax + a.hand.x - gear.weapon.anchor.x), Math.round(ay + a.hand.y - gear.weapon.anchor.y));
  }
  return c;
}

export const fighterKey = (animal, cls) => `f_${animal}_${cls}`;

export function buildTextures(scene) {
  for (const animal of Object.keys(ANIMAL_SPRITES)) {
    register(scene, `f_${animal}_none`, composite(animal, null));
    for (const cls of CLASS_IDS) register(scene, fighterKey(animal, cls), composite(animal, cls));
  }
  for (const [k, icon] of Object.entries(ICONS)) {
    const c = canvas(icon.rows[0].length, icon.rows.length);
    drawGrid(c.getContext('2d'), icon, 0, 0);
    register(scene, `i_${k}`, c);
  }
  // pixel bianco per le particelle
  const px = canvas(2, 2); const pc = px.getContext('2d'); pc.fillStyle = '#fff'; pc.fillRect(0, 0, 2, 2);
  register(scene, 'px', px);
  for (const id of Object.keys(TERRAINS)) register(scene, `bg_${id}`, paintTerrain(id));
  register(scene, 'bg_title', paintTerrain('prateria', 7));
  register(scene, 'bg_map', paintMap());
  for (const look of MAP_BGS) register(scene, `bg_map_${look}`, paintMapLook(look));
  for (const [type, rows] of Object.entries(NODE_GLYPHS)) {
    register(scene, `g_${type}`, glyphCanvas(rows, 0));
    register(scene, `gs_${type}`, glyphCanvas(rows, 2));
    register(scene, `shield_${type}`, shieldCanvas(NODE_COLORS[type]));
  }
}

// ---------- icone delle tappe ----------
export const NODE_COLORS = { battaglia: 0xc0463a, domatore: 0x8a3ab0, shop: 0xd09a2a, evento: 0x3a7ad0, riposo: 0x3f9a4a, boss: 0x2a1d2e };
// glifo a colori + contorno scuro; con sticker > 0 aggiunge un bordo bianco e un'ombra (stile adesivo)
function glyphCanvas(rows, sticker) {
  const pad = 1 + sticker, w = rows[0].length + pad * 2, h = rows.length + pad * 2 + (sticker ? 1 : 0);
  const solid = Array.from({ length: h }, () => new Array(w).fill(0)); // 0 vuoto, 1 glifo, 2 contorno, 3 bianco
  rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] !== '.') solid[y + pad][x + pad] = 1; });
  const grow = (from, to) => {
    const add = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (solid[y][x]) continue;
      if ([[0, 1], [1, 0], [0, -1], [-1, 0]].some(([dx, dy]) => (solid[y + dy]?.[x + dx] || 0) >= 1 && (solid[y + dy]?.[x + dx] || 0) <= from)) add.push([x, y]);
    }
    for (const [x, y] of add) solid[y][x] = to;
  };
  grow(1, 2);
  if (sticker) { grow(2, 3); grow(3, 3); }
  const c = canvas(w, h), ctx = c.getContext('2d');
  if (sticker) { // ombra
    ctx.fillStyle = 'rgba(10,8,16,0.45)';
    for (let y = 0; y < h - 1; y++) for (let x = 0; x < w; x++) if (solid[y][x]) ctx.fillRect(x, y + 1, 1, 1);
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = solid[y][x];
    if (v === 2) { ctx.fillStyle = '#14111e'; ctx.fillRect(x, y, 1, 1); }
    if (v === 3) { ctx.fillStyle = '#fff6e8'; ctx.fillRect(x, y, 1, 1); }
  }
  rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] !== '.') { ctx.fillStyle = NODE_GLYPH_PALETTE[r[x]]; ctx.fillRect(x + pad, y + pad, 1, 1); } });
  return c;
}
// stemma a forma di scudo nel colore della tappa
function shieldCanvas(color) {
  const w = 22, h = 25, c = canvas(w, h), ctx = c.getContext('2d');
  const half = y => (y < 15 ? 11 : Math.max(1, Math.round(11 - ((y - 14) ** 1.35) * 0.95)));
  for (let y = 0; y < h; y++) {
    const hw = half(y), x0 = 11 - hw, x1 = 11 + hw;
    for (let x = x0; x < x1; x++) {
      const edge = x === x0 || x === x1 - 1 || y === 0 || y === h - 1 || half(y + 1) < hw - 0 && (x <= 11 - half(y + 1) - 1 || x >= 11 + half(y + 1));
      const rim = !edge && (x === x0 + 1 || x === x1 - 2 || y === 1 || (half(y + 2) < hw && (x <= 11 - half(y + 2) || x >= 11 + half(y + 2) - 1)));
      let col = color;
      if (edge) col = 0x14111e;
      else if (rim) col = 0xd8c08a;
      else if (x < 11 && y < 12) col = mix(color, 0xffffff, 0.18);
      else if (x >= 11 && y >= 12) col = mix(color, 0x000000, 0.18);
      ctx.fillStyle = hex(col); ctx.fillRect(x, y, 1, 1);
    }
  }
  return c;
}

// ---------- pittore di sfondi ----------
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
const hex = n => '#' + n.toString(16).padStart(6, '0');
function mix(a, b, t) {
  const ar = a >> 16, ag = (a >> 8) & 255, ab = a & 255, br = b >> 16, bg = (b >> 8) & 255, bb = b & 255;
  return (Math.round(ar + (br - ar) * t) << 16) | (Math.round(ag + (bg - ag) * t) << 8) | Math.round(ab + (bb - ab) * t);
}

const W = 320, H = 180, HORIZON = 104;

function sky(ctx, top, bottom, h = HORIZON) {
  const bands = 8;
  for (let i = 0; i < bands; i++) {
    ctx.fillStyle = hex(mix(top, bottom, i / (bands - 1)));
    const y0 = Math.floor((h * i) / bands), y1 = Math.floor((h * (i + 1)) / bands);
    ctx.fillRect(0, y0, W, y1 - y0);
    if (i < bands - 1) { // dithering tra due bande
      ctx.fillStyle = hex(mix(top, bottom, (i + 1) / (bands - 1)));
      for (let x = (i % 2); x < W; x += 2) ctx.fillRect(x, y1 - 1, 1, 1);
    }
  }
}
function hills(ctx, color, base, amp, freq, phase) {
  ctx.fillStyle = hex(color);
  for (let x = 0; x < W; x++) {
    const y = Math.round(base - amp * (0.6 * Math.sin(x * freq + phase) + 0.4 * Math.sin(x * freq * 2.3 + phase * 1.7)));
    ctx.fillRect(x, y, 1, H - y);
  }
}
function ground(ctx, color, y0 = HORIZON) { ctx.fillStyle = hex(color); ctx.fillRect(0, y0, W, H - y0); }
function dots(ctx, r, n, colors, y0, y1, size = 1) {
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = colors[Math.floor(r() * colors.length)];
    ctx.fillRect(Math.floor(r() * W), Math.floor(y0 + r() * (y1 - y0)), size, size);
  }
}
function cloud(ctx, x, y, s) {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x, y, 14 * s, 3 * s); ctx.fillRect(x + 3 * s, y - 2 * s, 7 * s, 2 * s); ctx.fillRect(x + 2 * s, y + 3 * s, 11 * s, 1 * s);
}
function pine(ctx, x, base, h, dark, light, snow) {
  ctx.fillStyle = '#4a3222'; ctx.fillRect(x - 1, base - 3, 2, 3);
  for (let i = 0; i < h; i++) {
    const w = Math.floor((i % 6) * 0.9 + i * 0.35) + 1;
    const y = base - 3 - h + i;
    ctx.fillStyle = dark; ctx.fillRect(x - w, y, w * 2, 1);
    ctx.fillStyle = light; ctx.fillRect(x - w, y, Math.max(1, Math.floor(w * 0.7)), 1);
    if (snow && i % 6 === 0) { ctx.fillStyle = snow; ctx.fillRect(x - w, y, w * 2, 1); }
  }
}
function roundTree(ctx, x, base, s, dark, light) {
  ctx.fillStyle = '#4a3222'; ctx.fillRect(x - 1, base - 6 * s, 3, 6 * s);
  ctx.fillStyle = dark; ctx.fillRect(x - 6 * s, base - 14 * s, 13 * s, 8 * s); ctx.fillRect(x - 4 * s, base - 17 * s, 9 * s, 3 * s);
  ctx.fillStyle = light; ctx.fillRect(x - 5 * s, base - 15 * s, 6 * s, 3 * s);
}
function cactus(ctx, x, base, h) {
  ctx.fillStyle = '#3f8a3a'; ctx.fillRect(x, base - h, 4, h);
  ctx.fillRect(x - 4, base - h + 6, 4, 2); ctx.fillRect(x - 4, base - h + 2, 2, 5);
  ctx.fillRect(x + 4, base - h + 9, 4, 2); ctx.fillRect(x + 6, base - h + 4, 2, 6);
  ctx.fillStyle = '#6cc04a'; ctx.fillRect(x + 1, base - h, 1, h);
}

export function paintTerrain(id, seed = 3) {
  const c = canvas(W, H), ctx = c.getContext('2d');
  const r = rng(seed + id.length * 97);
  switch (id) {
    case 'prateria':
      sky(ctx, 0x6fb8e8, 0xd6f0fb);
      cloud(ctx, 30, 22, 2); cloud(ctx, 190, 34, 1); cloud(ctx, 250, 16, 2);
      hills(ctx, 0x9fd27a, 92, 10, 0.02, 1); hills(ctx, 0x7fbe55, 104, 7, 0.035, 3);
      ground(ctx, 0x76b04f, 112);
      dots(ctx, r, 260, ['#5c9a3c', '#8cc66a'], 112, H);
      dots(ctx, r, 70, ['#f2e27a', '#ffffff', '#f09aa8'], 116, H);
      ctx.fillStyle = '#c9b27a'; for (let y = 150; y < H; y++) ctx.fillRect(130 + (y - 150) * 0.6, y, 60 + (y - 150) * 2, 1);
      break;
    case 'foresta':
      sky(ctx, 0x8fc49a, 0xdcefc4);
      for (let x = 0; x < W; x += 14) pine(ctx, x + Math.floor(r() * 8), 100, 22 + Math.floor(r() * 14), '#3f7a45', '#4f8f52');
      ground(ctx, 0x3d6b33, 104);
      for (let x = 6; x < W; x += 22) pine(ctx, x + Math.floor(r() * 10), 112, 34 + Math.floor(r() * 16), '#24502a', '#2f6633');
      ground(ctx, 0x4a7a3a, 112);
      dots(ctx, r, 300, ['#3d6b33', '#5c8f45'], 112, H);
      for (let i = 0; i < 6; i++) { const x = Math.floor(r() * W), y = 130 + Math.floor(r() * 45); ctx.fillStyle = '#e8e2d0'; ctx.fillRect(x, y, 2, 3); ctx.fillStyle = '#d8443a'; ctx.fillRect(x - 1, y - 2, 4, 2); }
      roundTree(ctx, 12, 180, 2, '#24502a', '#2f6633'); roundTree(ctx, 304, 180, 2, '#24502a', '#2f6633');
      break;
    case 'lago':
      sky(ctx, 0x7cc4ec, 0xe2f4fb);
      cloud(ctx, 60, 20, 2); cloud(ctx, 220, 30, 1);
      hills(ctx, 0x6fa8c8, 80, 12, 0.025, 2);
      ctx.fillStyle = '#3f7fb0'; ctx.fillRect(0, 84, W, 34);
      ctx.fillStyle = '#6fb0dc'; for (let i = 0; i < 40; i++) ctx.fillRect(Math.floor(r() * W), 86 + Math.floor(r() * 30), 4 + Math.floor(r() * 8), 1);
      ctx.fillStyle = '#d8f0ff'; for (let i = 0; i < 14; i++) ctx.fillRect(Math.floor(r() * W), 88 + Math.floor(r() * 26), 3, 1);
      ground(ctx, 0x8fbf6a, 118);
      dots(ctx, r, 200, ['#6fa64f', '#a8d07a'], 118, H);
      for (let i = 0; i < 18; i++) { const x = Math.floor(r() * W); ctx.fillStyle = '#4f8a3a'; ctx.fillRect(x, 108 + Math.floor(r() * 8), 1, 12); ctx.fillStyle = '#7a4f2a'; ctx.fillRect(x, 106 + Math.floor(r() * 6), 1, 3); }
      break;
    case 'deserto':
      sky(ctx, 0xf0b25f, 0xfbe8b8);
      ctx.fillStyle = '#fff2c0'; ctx.fillRect(240, 20, 18, 18); ctx.fillRect(237, 23, 24, 12); ctx.fillRect(243, 17, 12, 24);
      hills(ctx, 0xe0a95f, 96, 12, 0.018, 0.5); hills(ctx, 0xd9a35a, 108, 8, 0.03, 2);
      ground(ctx, 0xe3b46a, 114);
      ctx.fillStyle = '#c9944f'; for (let y = 120; y < H; y += 7) for (let x = (y % 14); x < W; x += 28) ctx.fillRect(x, y, 10, 1);
      cactus(ctx, 40, 116, 22); cactus(ctx, 280, 112, 18); cactus(ctx, 200, 104, 10);
      dots(ctx, r, 60, ['#f2cf8a', '#b98448'], 114, H);
      break;
    case 'neve':
      sky(ctx, 0xa9c4dc, 0xeef4fa);
      ctx.fillStyle = '#aabfd4';
      for (let x = 0; x < W; x++) { const y = Math.round(70 - 26 * Math.abs(Math.sin(x * 0.018 + 0.7))); ctx.fillRect(x, y, 1, H - y); }
      ctx.fillStyle = '#f2f6fa';
      for (let x = 0; x < W; x++) { const y = Math.round(70 - 26 * Math.abs(Math.sin(x * 0.018 + 0.7))); ctx.fillRect(x, y, 1, 6); }
      for (let x = 4; x < W; x += 18) pine(ctx, x + Math.floor(r() * 8), 108, 20 + Math.floor(r() * 10), '#2f5a4a', '#3f6f5a', '#ffffff');
      ground(ctx, 0xf2f6fa, 108);
      ctx.fillStyle = '#d4e0ec'; for (let i = 0; i < 26; i++) ctx.fillRect(Math.floor(r() * W), 112 + Math.floor(r() * 66), 8 + Math.floor(r() * 16), 1);
      break;
    case 'vulcano':
      sky(ctx, 0x2b1420, 0x8a3a2a);
      ctx.fillStyle = '#3a1c22';
      for (let x = 60; x < 260; x++) { const d = Math.abs(x - 160); const y = d < 16 ? 30 : 30 + (d - 16) * 0.75; ctx.fillRect(x, Math.round(y), 1, H); }
      ctx.fillStyle = '#ff7a2a'; ctx.fillRect(146, 28, 28, 3);
      for (let y = 31; y < 100; y++) { ctx.fillStyle = y % 3 ? '#ff7a2a' : '#ffb84a'; ctx.fillRect(158 + Math.round(Math.sin(y * 0.2) * 3), y, 3, 1); }
      ctx.fillStyle = '#5a2a2e'; for (let i = 0; i < 6; i++) { ctx.fillRect(140 + i * 6, 14 - i * 2, 8, 4); }
      ground(ctx, 0x2b1a1c, 106);
      ctx.fillStyle = '#3d2426'; for (let i = 0; i < 40; i++) ctx.fillRect(Math.floor(r() * W), 108 + Math.floor(r() * 70), 6 + Math.floor(r() * 10), 2);
      ctx.fillStyle = '#ff7a2a'; for (let i = 0; i < 10; i++) { let x = Math.floor(r() * W), y = 112 + Math.floor(r() * 64); for (let j = 0; j < 8; j++) { ctx.fillRect(x, y, 2, 1); x += 2; y += r() < 0.5 ? 1 : -1; } }
      break;
    default:
      sky(ctx, 0x6fb8e8, 0xd6f0fb); ground(ctx, 0x76b04f, 112);
  }
  return c;
}

function paintMap() {
  const c = canvas(W, H), ctx = c.getContext('2d');
  const r = rng(11);
  ctx.fillStyle = '#2f5a35'; ctx.fillRect(0, 0, W, H);
  dots(ctx, r, 900, ['#3a6a3f', '#28502e', '#34603a'], 0, H, 2);
  for (let i = 0; i < 40; i++) pine(ctx, Math.floor(r() * W), Math.floor(r() * H) + 20, 12 + Math.floor(r() * 8), '#1f4226', '#2a5530');
  return c;
}

// ---------- sfondi della mappa (in prova: pergamena, giorno, notte) ----------
export const MAP_BGS = ['pergamena', 'giorno', 'notte'];
function blob(ctx, r, cx, cy, rad, color) {
  ctx.fillStyle = color;
  for (let y = -rad; y <= rad; y++) for (let x = -rad; x <= rad; x++) {
    if (x * x + y * y <= rad * rad * (0.75 + r() * 0.5)) ctx.fillRect(cx + x, cy + y, 1, 1);
  }
}
function riverPath(x0, phase, amp) {
  return y => Math.round(x0 + amp * Math.sin(y * 0.045 + phase) + amp * 0.4 * Math.sin(y * 0.11 + phase * 2));
}
function paintMapLook(look) {
  const c = canvas(W, H), ctx = c.getContext('2d');
  const r = rng(look.length * 31 + 5);
  if (look === 'pergamena') {
    ctx.fillStyle = '#e6cf9c'; ctx.fillRect(0, 0, W, H);
    dots(ctx, r, 2600, ['#dcc28a', '#efdcae', '#e0c690', '#d6ba80'], 0, H);
    for (let i = 0; i < 14; i++) blob(ctx, r, Math.floor(r() * W), Math.floor(r() * H), 4 + Math.floor(r() * 8), '#dbbf86');
    // fiume a inchiostro
    const rx = riverPath(272, 1.3, 9);
    for (let y = 0; y < H; y++) { const x = rx(y); ctx.fillStyle = '#7f9aa0'; ctx.fillRect(x, y, 4, 1); ctx.fillStyle = '#a9bcb6'; ctx.fillRect(x + 1, y, 2, 1); }
    // montagne in alto a sinistra della zona mappa
    const mount = (mx, my, s) => {
      ctx.fillStyle = '#6b4a2e';
      for (let i = 0; i < s; i++) { ctx.fillRect(mx - i, my + i, 1, 1); ctx.fillRect(mx + i, my + i, 1, 1); }
      ctx.fillStyle = '#b89a68'; for (let i = 1; i < s; i++) ctx.fillRect(mx + 1, my + i, Math.max(0, i - 1), 1);
    };
    mount(122, 16, 9); mount(134, 20, 7); mount(300, 150, 8); mount(310, 155, 6);
    // alberelli a inchiostro
    for (let i = 0; i < 70; i++) {
      const x = 104 + Math.floor(r() * 214), y = 6 + Math.floor(r() * 168);
      ctx.fillStyle = '#7a5838';
      ctx.fillRect(x, y + 3, 1, 2); ctx.fillRect(x - 1, y + 1, 3, 2); ctx.fillRect(x, y, 1, 1);
    }
    // rosa dei venti
    const cx = 300, cy = 22;
    ctx.fillStyle = '#7a5838';
    for (let i = -8; i <= 8; i++) { ctx.fillRect(cx + i, cy, 1, 1); ctx.fillRect(cx, cy + i, 1, 1); }
    for (let i = -3; i <= 3; i++) { ctx.fillRect(cx + i, cy + i, 1, 1); ctx.fillRect(cx + i, cy - i, 1, 1); }
    ctx.fillStyle = '#a8321e'; ctx.fillRect(cx - 1, cy - 8, 3, 3);
    // bordi bruciati
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const d = Math.min(x, y, W - 1 - x, H - 1 - y) + r() * 3;
      if (d < 2) { ctx.fillStyle = '#5a3a22'; ctx.fillRect(x, y, 1, 1); }
      else if (d < 5) { ctx.fillStyle = '#a8804e'; ctx.fillRect(x, y, 1, 1); }
      else if (d < 8 && (x + y) % 2) { ctx.fillStyle = '#c9a874'; ctx.fillRect(x, y, 1, 1); }
    }
  } else if (look === 'giorno') {
    ctx.fillStyle = '#6fae52'; ctx.fillRect(0, 0, W, H);
    dots(ctx, r, 1400, ['#7cbc5c', '#64a049', '#83c463'], 0, H);
    for (let i = 0; i < 10; i++) blob(ctx, r, Math.floor(r() * W), Math.floor(r() * H), 6 + Math.floor(r() * 10), '#78b85a');
    // ruscello
    const rx = riverPath(280, 0.6, 10);
    for (let y = 0; y < H; y++) {
      const x = rx(y);
      ctx.fillStyle = '#4f8a3e'; ctx.fillRect(x - 1, y, 8, 1);
      ctx.fillStyle = '#4a9ad8'; ctx.fillRect(x, y, 6, 1);
      ctx.fillStyle = '#8fd0f4'; if ((y >> 2) % 3 === 0) ctx.fillRect(x + 2, y, 2, 1);
    }
    // fiori e sassi
    dots(ctx, r, 120, ['#f6e27a', '#ffffff', '#f49ac0'], 0, H);
    for (let i = 0; i < 14; i++) { const x = Math.floor(r() * W), y = Math.floor(r() * H); ctx.fillStyle = '#8f9aa0'; ctx.fillRect(x, y, 3, 2); ctx.fillStyle = '#c4ccd0'; ctx.fillRect(x, y, 2, 1); }
    // alberi con ombra, piu fitti ai lati della zona mappa
    for (let i = 0; i < 46; i++) {
      const side = r() < 0.5;
      const x = side ? 104 + Math.floor(r() * 26) : 296 + Math.floor(r() * 24);
      const y = 8 + Math.floor(r() * 172);
      ctx.fillStyle = 'rgba(30,60,30,0.35)'; ctx.fillRect(x - 4, y + 1, 11, 3);
      roundTree(ctx, x, y, 1, '#2f7a3a', '#4f9e48');
    }
    for (let i = 0; i < 10; i++) { const x = 140 + Math.floor(r() * 150), y = 10 + Math.floor(r() * 165); ctx.fillStyle = 'rgba(30,60,30,0.35)'; ctx.fillRect(x - 4, y + 1, 11, 3); roundTree(ctx, x, y, 1, '#2f7a3a', '#4f9e48'); }
  } else {
    sky(ctx, 0x0e1626, 0x1c3040, H);
    for (let i = 0; i < 12; i++) blob(ctx, r, Math.floor(r() * W), Math.floor(r() * H), 6 + Math.floor(r() * 10), '#18283a');
    // luna
    blob(ctx, () => 0.6, 302, 18, 8, '#e8e4c8'); blob(ctx, () => 0.6, 305, 16, 6, '#14202f');
    dots(ctx, r, 60, ['#cfd8ff', '#8a9ac0'], 0, 60);
    // pini scuri
    for (let i = 0; i < 60; i++) {
      const side = r() < 0.6;
      const x = side ? (r() < 0.5 ? 104 + Math.floor(r() * 28) : 292 + Math.floor(r() * 28)) : 130 + Math.floor(r() * 165);
      pine(ctx, x, 14 + Math.floor(r() * 170), 10 + Math.floor(r() * 9), '#0c1520', '#1d3346');
    }
    // nebbia
    for (let b = 0; b < 4; b++) {
      const y0 = 30 + b * 40;
      ctx.fillStyle = 'rgba(160,190,220,0.08)';
      for (let x = 0; x < W; x++) { const hh = 5 + Math.round(3 * Math.sin(x * 0.05 + b)); ctx.fillRect(x, y0, 1, hh); }
    }
    // lucciole
    dots(ctx, r, 70, ['#f6e27a', '#d8f07a'], 0, H);
  }
  return c;
}
