// Crea le texture del gioco a partire dalle griglie di sprites.js
// e dipinge gli sfondi dei terreni in pixel art (320x180, ingranditi x3).
import { ANIMAL_SPRITES, CLASS_GEAR, ICONS, NODE_GLYPHS, NODE_GLYPH_PALETTE } from '../data/sprites.js';
import { FX_SPRITES } from '../data/fx.js';
import { POSES, BATTLE_POSES } from '../data/poses.js';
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

// ---------- pose (fotogrammi) ----------
const PAD = 10; // margine ai lati: code e armi escono dalla sagoma normale
const GP = 6; // margine della griglia di lavoro

function applyOps(g, ops) {
  const get = (x, y) => g[y + GP]?.[x + GP] ?? '.';
  const set = (x, y, c) => { if (g[y + GP] && x + GP >= 0 && x + GP < g[0].length) g[y + GP][x + GP] = c; };
  const move = (cells, erase) => {
    const got = cells.map(([x, y, dx, dy]) => [x + dx, y + dy, get(x, y)]);
    if (erase) for (const [x, y] of cells) set(x, y, '.');
    for (const [x, y, c] of got) if (c !== '.') set(x, y, c);
  };
  for (const [op, ...a] of ops) {
    if (op === 'px') { [...a[2]].forEach((c, i) => { if (c !== ' ') set(a[0] + i, a[1], c); }); continue; }
    const cells = [];
    if (op === 'mv' || op === 'cp') { for (let y = a[1]; y <= a[3]; y++) for (let x = a[0]; x <= a[2]; x++) cells.push([x, y, a[4], a[5]]); }
    if (op === 'rs') a[3].forEach((d, i) => { if (d) for (let x = a[0]; x <= a[1]; x++) cells.push([x, a[2] + i, d, 0]); });
    if (op === 'cs') a[3].forEach((d, i) => { if (d) for (let y = a[0]; y <= a[1]; y++) cells.push([a[2] + i, y, 0, d]); });
    move(cells, op !== 'cp');
  }
}

// disegna una griglia ruotata attorno alla sua ancora (pixel interi, niente sfumature)
function drawRotated(ctx, sprite, px, py, deg) {
  const a = sprite.anchor;
  if (!deg) { drawGrid(ctx, sprite, px - a.x, py - a.y); return; }
  const r = (deg * Math.PI) / 180, co = Math.cos(r), si = Math.sin(r);
  for (let y = -22; y <= 22; y++) for (let x = -22; x <= 22; x++) {
    const ch = sprite.rows[Math.round(-x * si + y * co) + a.y]?.[Math.round(x * co + y * si) + a.x];
    if (ch && ch !== '.') { ctx.fillStyle = sprite.palette[ch]; ctx.fillRect(px + x, py + y, 1, 1); }
  }
}

function resolvePose(animal, name) {
  const P = POSES[animal];
  if (name === 'base') return {};
  if (name === 'breath') return { squash: P.breath, hat: [0, 1], hand: [0, 1] };
  if (name === 'blink') return { eyes: true };
  if (name === 'fall') return { ...BATTLE_POSES.hurt, noHat: true };
  if (name === 'ko') return { eyes: true, ko: true };
  if (BATTLE_POSES[name]) return BATTLE_POSES[name];
  if (P.extra[name]) return P.extra[name];
  const [, act, i] = name.split(':'); // 'act:0:2' = fotogramma 2 del gesto 0
  return P.acts[act].seq[i] || {};
}

function posedCanvas(animal, cls, name) {
  const a = ANIMAL_SPRITES[animal], pose = resolvePose(animal, name), h = a.rows.length;
  let g = Array.from({ length: h + GP * 2 }, (_, y) => Array.from({ length: 32 + GP * 2 }, (_, x) => a.rows[y - GP]?.[x - GP] || '.'));
  if (pose.eyes) applyOps(g, POSES[animal].blink);
  if (pose.ops) applyOps(g, pose.ops);
  if (pose.squash) { g.splice(pose.squash + GP, 1); g.unshift(g[0].map(() => '.')); }
  // il corpo si piega: ogni riga scivola un po' piu' di quella sotto, le zampe restano ferme
  const leanAt = y => (pose.lean ? Math.round(pose.lean * Math.max(0, Math.min(1, (h - 5 - y) / (h - 11)))) : 0);
  if (pose.lean) g = g.map((row, y) => { const d = leanAt(y - GP); return row.map((_, x) => row[x - d] ?? '.'); });
  if (pose.ko) { // a pancia in su, appoggiato a terra
    g.reverse();
    while (g[g.length - 1].every(c => c === '.')) { g.pop(); g.unshift(g[0].map(() => '.')); }
  }
  const c = canvas(COMP_W + PAD * 2, COMP_H), ctx = c.getContext('2d');
  const ax = 6 + PAD, ay = COMP_H - h, gy = pose.ko ? COMP_H - g.length : ay - GP;
  g.forEach((row, y) => row.forEach((ch, x) => { if (ch !== '.') { ctx.fillStyle = a.palette[ch]; ctx.fillRect(ax - GP + x, gy + y, 1, 1); } }));
  const gear = cls && cls !== 'none' && !pose.ko && CLASS_GEAR[cls];
  if (gear) {
    const [hx, hy] = pose.hat || [0, 0], [wx, wy] = pose.hand || [0, 0], w = pose.weapon?.[cls] || [0, 0, 0];
    if (!pose.noHat) drawGrid(ctx, gear.hat, Math.round(ax + a.head.x - gear.hat.anchor.x) + hx + leanAt(a.head.y), Math.round(ay + a.head.y - gear.hat.anchor.y) + hy);
    drawRotated(ctx, gear.weapon, Math.round(ax + a.hand.x) + wx + w[0] + leanAt(a.hand.y), Math.round(ay + a.hand.y) + wy + w[1], w[2]);
  }
  return c;
}

// Texture di una posa, creata la prima volta che serve.
export function poseKey(scene, animal, cls, name) {
  const key = `${fighterKey(animal, cls)}@${name}`;
  if (!scene.textures.exists(key)) register(scene, key, posedCanvas(animal, cls, name));
  return key;
}
export function hatKey(scene, cls) {
  const key = `hat_${cls}`;
  if (!scene.textures.exists(key)) {
    const hat = CLASS_GEAR[cls].hat, c = canvas(hat.rows[0].length, hat.rows.length);
    drawGrid(c.getContext('2d'), hat, 0, 0);
    register(scene, key, c);
  }
  return key;
}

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
  for (const [k, fx] of Object.entries(FX_SPRITES)) {
    const c = canvas(fx.rows[0].length, fx.rows.length);
    drawGrid(c.getContext('2d'), fx, 0, 0);
    register(scene, `fx_${k}`, c);
  }
  register(scene, 'fx_slash', slashCanvas());
  // pixel bianco per le particelle
  const px = canvas(2, 2); const pc = px.getContext('2d'); pc.fillStyle = '#fff'; pc.fillRect(0, 0, 2, 2);
  register(scene, 'px', px);
  for (const id of Object.keys(TERRAINS)) register(scene, `bg_${id}`, paintTerrain(id));
  register(scene, 'bg_title', paintTerrain('prateria', 7));
  register(scene, 'bg_map', paintMap());
  register(scene, 'bg_map_prato', paintMapPrato());
  for (const [type, rows] of Object.entries(NODE_GLYPHS)) register(scene, `g_${type}`, glyphCanvas(rows));
}

// mezzaluna del fendente
function slashCanvas() {
  const c = canvas(26, 26), ctx = c.getContext('2d');
  for (let y = 0; y < 26; y++) for (let x = 0; x < 26; x++) {
    const d = Math.hypot(x - 12.5, y - 12.5), e = Math.hypot(x - 8, y - 15.5);
    if (d < 12.6 && e > 12.2) { ctx.fillStyle = e > 14 ? '#ffffff' : '#ffe9a8'; ctx.fillRect(x, y, 1, 1); }
  }
  return c;
}

// ---------- icone delle tappe ----------
export const NODE_COLORS = { battaglia: 0xc0463a, domatore: 0x8a3ab0, shop: 0xd09a2a, evento: 0x3a7ad0, riposo: 0x3f9a4a, boss: 0x2a1d2e };
// glifo a colori con il contorno scuro attorno
function glyphCanvas(rows) {
  const w = rows[0].length + 2, h = rows.length + 2;
  const on = (x, y) => rows[y - 1]?.[x - 1] && rows[y - 1][x - 1] !== '.';
  const c = canvas(w, h), ctx = c.getContext('2d');
  ctx.fillStyle = '#14111e';
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!on(x, y) && (on(x + 1, y) || on(x - 1, y) || on(x, y + 1) || on(x, y - 1))) ctx.fillRect(x, y, 1, 1);
  }
  rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] !== '.') { ctx.fillStyle = NODE_GLYPH_PALETTE[r[x]]; ctx.fillRect(x + 1, y + 1, 1, 1); } });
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
    case 'giardino': {
      sky(ctx, 0x8fd0f0, 0xe8f6fb);
      cloud(ctx, 40, 18, 2); cloud(ctx, 230, 28, 1);
      hills(ctx, 0x9fd27a, 90, 6, 0.03, 1);
      // siepe potata con fiori
      ctx.fillStyle = '#2f7a3a'; ctx.fillRect(0, 86, W, 20);
      ctx.fillStyle = '#3f9a4a'; for (let x = 0; x < W; x += 10) ctx.fillRect(x, 84, 8, 4);
      dots(ctx, r, 90, ['#f09aa8', '#ffffff', '#f6d24a', '#e07aa8'], 86, 104, 2);
      ground(ctx, 0x6cb85a, 106);
      dots(ctx, r, 220, ['#5aa04a', '#86cc6a'], 106, H);
      // vialetto di pietre
      for (let y = 112, k = 0; y < H; y += 8, k++) { const x = 148 + Math.round(Math.sin(k * 0.8) * 10) - k * 3; ctx.fillStyle = '#b8b0a0'; ctx.fillRect(x, y, 14 + k * 2, 4); ctx.fillStyle = '#d8d0c0'; ctx.fillRect(x + 1, y, 10 + k, 1); }
      // aiuole
      for (const [x0, y0] of [[20, 130], [250, 124], [60, 162], [262, 160]]) {
        ctx.fillStyle = '#7a4f2a'; ctx.fillRect(x0, y0, 40, 8);
        for (let k = 0; k < 9; k++) { const fx = x0 + 2 + k * 4, fy = y0 - 2 - (k % 2) * 2; ctx.fillStyle = '#3f8a3a'; ctx.fillRect(fx + 1, fy + 2, 1, 4); ctx.fillStyle = ['#f09aa8', '#f6d24a', '#ffffff', '#e2443a'][k % 4]; ctx.fillRect(fx, fy, 3, 2); }
      }
      roundTree(ctx, 10, 104, 2, '#2f7a3a', '#4f9a4a'); roundTree(ctx, 306, 104, 2, '#2f7a3a', '#4f9a4a');
      break;
    }
    case 'montagna': {
      sky(ctx, 0x6fa8dc, 0xdcecf8);
      cloud(ctx, 20, 30, 1); cloud(ctx, 260, 22, 2);
      const peak = (cx, top, wd, col, snow) => {
        for (let x = cx - wd; x <= cx + wd; x++) {
          const d = Math.abs(x - cx), y = Math.round(top + d * (80 / wd) + Math.sin(x * 0.7) * 1.5);
          ctx.fillStyle = col; ctx.fillRect(x, y, 1, H - y);
          if (d < wd * 0.28) { ctx.fillStyle = snow; ctx.fillRect(x, y, 1, Math.round(6 + (wd * 0.28 - d) * 0.5)); }
        }
      };
      peak(70, 18, 80, '#7a8496', '#f2f6fa'); peak(250, 10, 90, '#6a7488', '#ffffff'); peak(170, 34, 60, '#8a94a6', '#f2f6fa');
      hills(ctx, 0x6f7a5a, 100, 6, 0.04, 2);
      ground(ctx, 0x8a7f6e, 106);
      dots(ctx, r, 200, ['#7a6f5e', '#a0957f', '#6a604f'], 106, H);
      for (let i = 0; i < 9; i++) { const x = Math.floor(r() * W), y = 116 + Math.floor(r() * 56), w = 6 + Math.floor(r() * 10); ctx.fillStyle = '#5e5648'; ctx.fillRect(x, y, w, 5); ctx.fillStyle = '#9a917e'; ctx.fillRect(x + 1, y, w - 3, 2); }
      for (let x = 2; x < W; x += 40) pine(ctx, x + Math.floor(r() * 10), 108, 16 + Math.floor(r() * 8), '#2f5a4a', '#3f6f5a');
      break;
    }
    case 'citta': {
      sky(ctx, 0x3a2f5a, 0xe89a6a);
      ctx.fillStyle = '#fff2c0'; ctx.fillRect(40, 20, 8, 8); ctx.fillRect(38, 22, 12, 4);
      // palazzi lontani e vicini con finestre accese
      const block = (x, w, h, col, lit) => {
        ctx.fillStyle = col; ctx.fillRect(x, 104 - h, w, h);
        for (let y = 104 - h + 4; y < 100; y += 7) for (let wx = x + 3; wx < x + w - 3; wx += 6) { ctx.fillStyle = r() < 0.45 ? lit : '#2a2440'; ctx.fillRect(wx, y, 3, 4); }
      };
      for (let x = 0; x < W; x += 26) block(x, 24, 40 + Math.floor(r() * 30), '#4a4266', '#d8b45a');
      for (let x = -10; x < W; x += 38) block(x + Math.floor(r() * 8), 30, 24 + Math.floor(r() * 26), '#2e2a40', '#f6d24a');
      // marciapiede e strada
      ground(ctx, 0x8a8494, 104); ctx.fillStyle = '#a8a2b0'; ctx.fillRect(0, 104, W, 2);
      ctx.fillStyle = '#5a5664'; ctx.fillRect(0, 118, W, H - 118);
      ctx.fillStyle = '#e8e2d0'; for (let x = 4; x < W; x += 30) ctx.fillRect(x, 148, 16, 2);
      dots(ctx, r, 160, ['#4e4a58', '#66626f'], 118, H);
      // bidoni e lampioni
      for (const x of [30, 214]) { ctx.fillStyle = '#3f7a5a'; ctx.fillRect(x, 106, 10, 12); ctx.fillStyle = '#5a9a74'; ctx.fillRect(x - 1, 104, 12, 3); ctx.fillStyle = '#2f5a44'; ctx.fillRect(x + 2, 109, 1, 8); ctx.fillRect(x + 6, 109, 1, 8); }
      for (const x of [110, 290]) { ctx.fillStyle = '#2a2440'; ctx.fillRect(x, 80, 2, 38); ctx.fillRect(x - 3, 78, 8, 3); ctx.fillStyle = '#ffe08a'; ctx.fillRect(x - 2, 81, 6, 2); }
      break;
    }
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


// ---------- mappa "prato" (stile Pokelike): prato chiaro, alberi sui bordi, fiori ----------
// alberi della cornice: chioma a piu' toni con contorno, tronco visibile
const TREE_PAL = { k: '#1f4a2e', l: '#b4e88a', L: '#7cc85a', G: '#4fa64a', D: '#2f7a3e', T: '#8a5a32', t: '#5e3a20' };
const TREE_ROUND = [
  '.....kkkkk.....',
  '...kkLLLLLkk...',
  '..kLLlLLLLGGk..',
  '.kLllLLLLGGGGk.',
  '.kLlLLLLLLGGGk.',
  'kLLLLLLLLGGGGGk',
  'kLlLLLLLLLGGGDk',
  'kLLLLLLLGGGGGDk',
  '.kLLLLGGGGGGDk.',
  '.kGLLGGGGGDDDk.',
  '..kGGGGDDDDDk..',
  '...kkDDDDDkk...',
  '.....kkTkk.....',
  '......kTtk.....',
  '.....kTTtk.....',
  '....kkkkkkk....',
];
const TREE_PINE = [
  '......k......',
  '.....kLk.....',
  '....kLLGk....',
  '....kLGGk....',
  '...kLlGGDk...',
  '..kLlLGGGDk..',
  '...kLLGGDk...',
  '..kLlLGGGDk..',
  '.kLlLLGGGGDk.',
  '..kLLGGGDDk..',
  '.kLlLLGGGGDk.',
  'kLLlLGGGGGDDk',
  '.kkkkkkkkkkk.',
  '.....kTk.....',
  '....kkkkk....',
];
const BUSH = [
  '..kkkkk..',
  '.kLlLGGk.',
  'kLlLGGGDk',
  'kLLGGGDDk',
  '.kkkkkkk.',
];
function stamp(ctx, rows, cx, bottom) {
  const x0 = Math.round(cx - rows[0].length / 2), y0 = bottom - rows.length;
  ctx.fillStyle = 'rgba(30,70,50,0.3)';
  ctx.fillRect(x0 + 2, bottom - 1, rows[0].length - 2, 2);
  drawGrid(ctx, { rows, palette: TREE_PAL }, x0, y0);
}
function flowers(ctx, x, y) {
  // cespuglio di foglie con tre fiori rossi
  ctx.fillStyle = 'rgba(30,70,50,0.3)'; ctx.fillRect(x - 3, y + 3, 9, 2);
  ctx.fillStyle = '#2f8a46'; ctx.fillRect(x - 3, y, 9, 3); ctx.fillRect(x - 2, y - 1, 7, 1); ctx.fillRect(x - 2, y + 3, 7, 1);
  ctx.fillStyle = '#4fb05a'; ctx.fillRect(x - 2, y, 3, 1); ctx.fillRect(x + 3, y + 1, 2, 1);
  for (const [dx, dy] of [[-2, -1], [2, -2], [5, 0]]) {
    ctx.fillStyle = '#e8443a';
    ctx.fillRect(x + dx - 1, y + dy, 1, 1); ctx.fillRect(x + dx + 1, y + dy, 1, 1);
    ctx.fillRect(x + dx, y + dy - 1, 1, 1); ctx.fillRect(x + dx, y + dy + 1, 1, 1);
    ctx.fillStyle = '#ffe08a'; ctx.fillRect(x + dx, y + dy, 1, 1);
  }
}
export function paintMapPrato() {
  const c = canvas(W, H), ctx = c.getContext('2d');
  const r = rng(29);
  ctx.fillStyle = '#6cc890'; ctx.fillRect(0, 0, W, H);
  // ciuffi d'erba a "v"
  for (let i = 0; i < 260; i++) {
    const x = Math.floor(r() * W), y = Math.floor(r() * H);
    ctx.fillStyle = r() < 0.6 ? '#58b47c' : '#86d8a2';
    ctx.fillRect(x, y, 1, 1); ctx.fillRect(x + 2, y, 1, 1); ctx.fillRect(x + 1, y + 1, 1, 1);
  }
  dots(ctx, r, 500, ['#64c088', '#74cf98'], 0, H);
  // sabbia sotto il boss
  const sx = 207, sy = 22;
  for (let y = 0; y < 40; y++) for (let x = sx - 26; x <= sx + 26; x++) {
    const d = ((x - sx) / 24) ** 2 + ((y - sy) / 16) ** 2;
    if (d < 1) { ctx.fillStyle = d > 0.8 && (x + y) % 2 ? '#e0c070' : '#f0d890'; ctx.fillRect(x, y, 1, 1); }
  }
  // fiori sparsi (lontano dal centro della mappa)
  // (le tappe stanno su un reticolo: 4 colonne, piani ogni 62px dello schermo)
  const nearNode = (x, y) => {
    for (let f = 0; f < 7; f++) for (let k = 0; k < 4 - (f % 2); k++) {
      const nx = (330 + ((k + (f % 2) * 0.5 + 0.5) / 4) * 580) / 3, ny = (500 - f * 62) / 3;
      if (Math.abs(nx - x) < 13 && Math.abs(ny - y) < 12) return true;
    }
    return false;
  };
  for (let i = 0, placed = 0; i < 400 && placed < 10; i++) {
    const x = 120 + Math.floor(r() * 180), y = 14 + Math.floor(r() * 150);
    if (nearNode(x, y) || Math.abs(x - sx) < 32 && y < 42) continue;
    flowers(ctx, x, y); placed++;
  }
  // cespugli bassi tra le tappe
  for (let i = 0, placed = 0; i < 400 && placed < 5; i++) {
    const x = 124 + Math.floor(r() * 170), y = 20 + Math.floor(r() * 140);
    if (nearNode(x, y) || Math.abs(x - sx) < 32 && y < 42) continue;
    stamp(ctx, BUSH, x, y); placed++;
  }
  // cornice di alberi (tondi e a punta, alternati), disegnati dall'alto in basso per sovrapporsi bene
  const trees = [];
  for (let y = -2, i = 0; y < H + 18; y += 9, i++) {
    trees.push([i % 3 === 1 ? TREE_PINE : TREE_ROUND, 109 + (i % 2) * 3, y + 14]);
    trees.push([i % 3 === 2 ? TREE_PINE : TREE_ROUND, 313 - (i % 2) * 3, y + 18]);
  }
  for (let x = 124, i = 0; x < 304; x += 13, i++) {
    if (Math.abs(x - sx) > 30) trees.push([i % 3 === 0 ? TREE_PINE : TREE_ROUND, x, 15 + (i % 2) * 2]);
    trees.push([i % 3 === 1 ? TREE_PINE : TREE_ROUND, x + 6, H + 8 - (i % 2) * 2]);
  }
  for (let y = 0, i = 0; y < H + 16; y += 12, i++) for (let x = 0; x < 100; x += 13) trees.push([TREE_ROUND, x + (i % 2) * 6, y]);
  trees.sort((p, q) => p[2] - q[2]);
  for (const [rows, x, y] of trees) stamp(ctx, rows, x, y);
  return c;
}
