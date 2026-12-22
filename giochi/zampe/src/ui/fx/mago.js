// Le mosse del mago: Dardo magico, Esplosione, Barriera e l'ultimate Tempesta arcana.
// Le chiama ui/battleFx.js; ogni funzione finisce nel momento dell'impatto, il ritorno alla posa normale va avanti da solo.
import { hash, noise } from '../scenery.js';
import { wait, tweenP } from '../../state.js';
import { MID, SCALE, burst, darken, dust, facing, flash, ring, rnd, settle } from '../battleFx.js';
import { art, glow, playFrames, shock, weaponTip } from './comune.js';

const ARCANE = [0xffffff, 0xd8c4ff, 0xb08aff, 0x7b4fd1, 0x4a2c8f];
const FIRE = [0xffffff, 0xfff0a8, 0xffc845, 0xff8a2a, 0xe2443a, 0x8a2f4a, 0x4a2c55];
const pick = a => a[Math.floor(Math.random() * a.length)];
const cx = v => v.spr.x, cy = v => v.spr.y - MID;

const release = (scene, av, sp, ms = 240) => scene.time.delayedCall(ms / sp, () => { if (!av.dead && !av.away) av.idler.free(); });

// ---------- cerchio magico a terra ----------
function runeKeys(scene) {
  const rx = 30, ry = 10;
  return Array.from({ length: 6 }, (_, k) => art(scene, `fx_rune_${k}`, rx * 2 + 1, ry * 2 + 1, (x, y) => {
    const u = (x - rx) / rx, v = (y - ry) / ry, r = Math.hypot(u, v), a = Math.atan2(v, u) + (k * Math.PI) / 24;
    if (r <= 1 && r > 0.9) return 0xffffff; // bordo
    if (r <= 0.62 && r > 0.5) return 0xffffff;
    if (r <= 0.9 && r > 0.62 && Math.abs(Math.sin(a * 4)) < 0.26) return 0xffffff; // segni tra i due anelli, girano
    if (r < 0.5 && (Math.abs(Math.sin(a * 1.5)) < 0.13)) return 0xffffff; // stella
    return null;
  }));
}

export function rune(scene, x, y, tint, ms, sp = 1, size = 1) {
  const keys = runeKeys(scene), im = scene.add.image(x, y - 2, keys[0]).setTint(tint).setDepth(y - 2).setScale(0.2).setAlpha(0.95);
  let i = 0;
  const ev = scene.time.addEvent({ delay: 55, loop: true, callback: () => { if (im.active) im.setTexture(keys[++i % keys.length]); } });
  scene.tweens.add({ targets: im, scale: SCALE * size, duration: 170 / sp, ease: 'Back.easeOut' });
  scene.time.delayedCall(ms / sp, () => { if (!im.active) return; scene.tweens.add({ targets: im, alpha: 0, scale: SCALE * size * 1.2, duration: 200 / sp, onComplete: () => { ev.remove(); im.destroy(); } }); });
  return im;
}

// sfera che si carica sulla punta del bastone, con le scintille che ci finiscono dentro
function charge(scene, av, pose, tints, ms, sp, size = 3) {
  const [x, y] = weaponTip(av, pose);
  const orb = scene.add.image(x, y, 'fx_orb').setTint(tints[1]).setScale(0.3).setDepth(387);
  scene.tweens.add({ targets: orb, scale: size, duration: ms / sp, ease: 'Quad.easeIn' });
  for (let i = 0; i < 14; i++) {
    const a = rnd(0, 6.28), r = rnd(34, 70);
    const q = scene.add.image(x + Math.cos(a) * r, y + Math.sin(a) * r, 'px').setTint(pick(tints)).setScale(rnd(2, 4)).setDepth(386).setAlpha(0);
    scene.tweens.add({ targets: q, x, y, alpha: { from: 0.3, to: 1 }, duration: (ms * 0.6) / sp, delay: rnd(0, ms * 0.4) / sp, ease: 'Quad.easeIn', onComplete: () => q.destroy() });
  }
  return orb;
}

// ---------- Dardo magico ----------
// Una scheggia di cristallo che parte dritta dal bastone e lascia dietro una spirale di scintille.
function dartKey(scene) {
  return art(scene, 'fx_dart', 24, 9, (x, y) => {
    const v = Math.abs(y - 4), w = x < 16 ? 0.6 + x * 0.2 : (23 - x) * 0.55 + 0.4;
    if (v > w) return null;
    if (x < 7 && hash(x, y) > 0.3 + x * 0.1) return null;
    return ARCANE[Math.min(4, Math.floor(v * 0.9 + (x < 14 ? (14 - x) * 0.22 : 0)))];
  });
}

export async function dardo(scene, av, tv, sp) {
  const d = facing(av);
  av.idler.hold('aloft');
  rune(scene, av.x, av.y, 0xb08aff, 520, sp, 0.8);
  const orb = charge(scene, av, 'aloft', ARCANE, 230, sp);
  await wait(scene, 240 / sp);
  orb.destroy();
  av.idler.hold('point');
  scene.tweens.add({ targets: av.spr, x: av.x - d * 9, duration: 60 / sp, yoyo: true, ease: 'Quad.easeOut' }); // rinculo
  const [x0, y0] = weaponTip(av, 'point');
  flash(scene, x0, y0, 'fx_hit', { scale: 3, tint: 0xd8c4ff, life: 150 });
  await Promise.all(tv.map((t, k) => fly(scene, x0, y0, t, sp, k ? 0.75 : 1)));
  release(scene, av, sp);
}

function fly(scene, x0, y0, t, sp, size) {
  const x1 = cx(t), y1 = cy(t), a = Math.atan2(y1 - y0, x1 - x0), nx = -Math.sin(a), ny = Math.cos(a);
  return new Promise(res => {
    const im = scene.add.image(x0, y0, dartKey(scene)).setScale(SCALE * size).setRotation(a).setOrigin(0.8, 0.5).setDepth(384);
    const o = { k: 0 }; let last = 0;
    scene.tweens.add({ targets: o, k: 1, duration: 250 / sp, ease: 'Quad.easeIn', onUpdate: () => {
      im.setPosition(x0 + (x1 - x0) * o.k, y0 + (y1 - y0) * o.k);
      for (let s = last + 0.035; s <= o.k; s += 0.035) { // due fili di scintille intrecciati
        last = s;
        for (const m of [1, -1]) {
          const w = Math.sin(s * 22) * 13 * m, q = scene.add.image(x0 + (x1 - x0) * s + nx * w, y0 + (y1 - y0) * s + ny * w, 'px').setTint(m > 0 ? 0x7fe3f0 : 0xb08aff).setScale(3).setDepth(383);
          scene.tweens.add({ targets: q, alpha: 0, scale: 0.6, duration: 330 / sp, delay: 40, onComplete: () => q.destroy() });
        }
      }
    }, onComplete: () => {
      im.destroy();
      ring(scene, x1, y1, 0x7fe3f0, sp, 14);
      for (let i = 0; i < 7; i++) { // schegge di cristallo
        const b = a + Math.PI + rnd(-1.2, 1.2), g = scene.add.image(x1, y1, 'fx_shard').setScale(rnd(1.5, 2.5)).setTint(pick([0xb08aff, 0x7fe3f0, 0xd8c4ff])).setDepth(386);
        scene.tweens.add({ targets: g, x: x1 + Math.cos(b) * rnd(40, 90), y: y1 + Math.sin(b) * rnd(40, 90), angle: rnd(-360, 360), alpha: 0, duration: 420 / sp, ease: 'Quad.easeOut', onComplete: () => g.destroy() });
      }
      res();
    } });
  });
}

// ---------- Esplosione ----------
// Palla di fuoco disegnata in pixel: si gonfia, si svuota al centro e si sfalda in fumo.
const BOOM = 10;
function boomKeys(scene, R) {
  const S = R * 2 + 1;
  return Array.from({ length: BOOM }, (_, k) => {
    const p = (k + 0.6) / BOOM, out = 1 - (1 - p) ** 3, hole = Math.max(0, (p - 0.38) / 0.62) ** 0.8;
    return art(scene, `fx_boom_${R}_${k}`, S, S, (x, y) => {
      const u = (x - R) / R, v = (y - R) / R, r = Math.hypot(u, v);
      if (r > 1) return null;
      const n = noise(x * 0.13, y * 0.13, 5) * 0.65 + noise(x * 0.33, y * 0.33, 9) * 0.35; // sbuffi
      const edge = out * (0.72 + n * 0.42);
      if (r > edge || r < hole * (0.5 + n * 0.75)) return null;
      if (p > 0.55 && hash(x, y) < (p - 0.55) * 1.5) return null;
      const heat = p * 5.2 + (r / edge) * 2.6 - n * 2.4;
      return FIRE[Math.max(0, Math.min(6, Math.floor(heat)))];
    });
  });
}

function boom(scene, x, y, R, sp, ms = 46) {
  const keys = boomKeys(scene, R);
  playFrames(scene, scene.add.image(x, y, keys[0]).setScale(SCALE).setDepth(388), keys, ms / sp);
}

export async function esplosione(scene, av, tv, sp) {
  const d = facing(av), n = tv.length || 1;
  const mx = tv.length ? tv.reduce((s, t) => s + t.x, 0) / n : av.x + d * 400, my = tv.length ? tv.reduce((s, t) => s + t.y, 0) / n : av.y;
  boomKeys(scene, 44); boomKeys(scene, 22);
  av.idler.hold('aloft');
  rune(scene, av.x, av.y, 0xff9a4a, 760, sp, 0.9);
  const orb = charge(scene, av, 'aloft', [0xffe27a, 0xff9a4a, 0xff6a3a], 260, sp, 3.4);
  await wait(scene, 280 / sp);
  // la sfera vola in arco fino in mezzo ai nemici
  av.idler.hold('point');
  const x0 = orb.x, y0 = orb.y, y1 = my - 70, o = { k: 0 }; let last = 0;
  scene.tweens.add({ targets: o, k: 1, duration: 330 / sp, ease: 'Sine.easeIn', onUpdate: () => {
    orb.setPosition(x0 + (mx - x0) * o.k, y0 + (y1 - y0) * o.k - Math.sin(o.k * Math.PI) * 80);
    if (scene.time.now - last > 18) {
      last = scene.time.now;
      const q = scene.add.image(orb.x + rnd(-5, 5), orb.y + rnd(-5, 5), 'fx_flame').setScale(rnd(1.2, 2.2)).setDepth(386);
      scene.tweens.add({ targets: q, alpha: 0, y: q.y - 14, scale: 0.6, duration: 320 / sp, onComplete: () => q.destroy() });
    }
  } });
  await wait(scene, 340 / sp);
  // un istante di risucchio prima dello scoppio
  orb.setPosition(mx, y1);
  darken(scene, sp, 160);
  const hole = scene.add.circle(mx, y1, 30).setStrokeStyle(4, 0xffe27a).setDepth(386).setScale(4.5).setAlpha(0.2);
  scene.tweens.add({ targets: hole, scale: 0.2, alpha: 1, duration: 170 / sp, ease: 'Quad.easeIn', onComplete: () => hole.destroy() });
  scene.tweens.add({ targets: orb, scale: 1.4, duration: 170 / sp, ease: 'Quad.easeIn' });
  await wait(scene, 180 / sp);
  orb.destroy();
  boom(scene, mx, y1, 44, sp);
  shock(scene, mx, my, 0xffc845, sp, 40);
  for (const t of tv) { boom(scene, cx(t), cy(t), 22, sp, 40); dust(scene, t.x, t.y, 6); }
  burst(scene, mx, y1, { n: 34, tint: FIRE.slice(1, 5), speed: 420, gravity: 500, life: 700, scale: 4 });
  const cam = scene.cameras.main;
  cam.shake(230 / sp, 0.013); glow(scene, 0xffe2a0, 0.45, 160, sp);
  await wait(scene, 50 / sp);
  release(scene, av, sp, 320);
}

// ---------- Barriera ----------
// Batte il bastone a terra; un cerchio magico si apre sotto l'alleato. La cupola nasce con l'evento dello scudo e resta finche' lo scudo tiene.
export async function barriera(scene, av, tv, sp) {
  const d = facing(av);
  av.idler.hold('aloft');
  scene.tweens.add({ targets: av.spr, y: av.y - 16, duration: 130 / sp, ease: 'Quad.easeOut' });
  await wait(scene, 160 / sp);
  await tweenP(scene, { targets: av.spr, y: av.y, duration: 70 / sp, ease: 'Quad.easeIn' });
  av.idler.hold('tap');
  shock(scene, av.x + d * 26, av.y, 0x7fe3f0, sp, 12);
  dust(scene, av.x + d * 26, av.y, 3);
  for (const t of tv) {
    if (t !== av) stream(scene, av.x + d * 26, av.y - 6, t.x, t.y - 4, sp);
  }
  await wait(scene, (tv.some(t => t !== av) ? 230 : 60) / sp);
  for (const t of tv) {
    rune(scene, t.x, t.y, 0x7fe3f0, 640, sp);
    for (let i = 0; i < 12; i++) { // scintille che salgono dal bordo del cerchio
      const a = (i / 12) * 6.28, q = scene.add.image(t.x + Math.cos(a) * 66, t.y + Math.sin(a) * 20, 'px').setTint(pick([0x7fe3f0, 0xffffff])).setScale(3).setDepth(t.y + (Math.sin(a) > 0 ? 3 : -3));
      scene.tweens.add({ targets: q, y: q.y - rnd(60, 110), alpha: 0, duration: 520 / sp, delay: (i % 4) * 40, onComplete: () => q.destroy() });
    }
  }
  await wait(scene, 130 / sp);
  release(scene, av, sp, 300);
}

// filo di luce che corre a terra verso l'alleato
function stream(scene, x0, y0, x1, y1, sp) {
  for (let i = 0; i < 16; i++) {
    const q = scene.add.image(x0, y0, 'px').setTint(i % 3 ? 0x7fe3f0 : 0xffffff).setScale(4 - i * 0.12).setDepth(382), o = { k: 0 };
    scene.tweens.add({ targets: o, k: 1, duration: 210 / sp, delay: (i * 9) / sp, ease: 'Sine.easeInOut', onUpdate: () => q.setPosition(x0 + (x1 - x0) * o.k, y0 + (y1 - y0) * o.k - Math.sin(o.k * Math.PI) * 26 + Math.sin(o.k * 12 + i) * 4), onComplete: () => q.destroy() });
  }
}

// cupola di esagoni; il lato in luce e' in alto a sinistra
const DR = 27, DH = 48;
function domeKeys(scene) {
  return [0, 1, 2, 3].map(k => art(scene, `fx_dome_${k}`, DR * 2 + 1, DH, (x, y) => {
    const u = (x - DR) / DR, v = y < DR ? (y - DR) / DR : 0, low = y > DH - 7 ? (y - (DH - 7)) / 7 : 0;
    const r = Math.hypot(u, v), lim = Math.sqrt(1 - low * low * 0.55);
    if (r > 1 || Math.abs(u) > lim) return null;
    const side = Math.max(r, Math.abs(u) / lim);
    if (side > 0.93 || y === DH - 1) return u < -0.1 && v < -0.2 ? 0xffffff : 0x7fe3f0;
    const row = Math.floor(y / 6), hx = (x + (row % 2) * 5) % 10, seam = y % 6 === 0 || hx === 0;
    const shine = Math.abs(x + y * 0.8 - (k * 26 - 6)) < 4; // riflesso che attraversa la cupola
    if (shine && k) return (x + y) % 2 ? 0xe8fbff : null;
    if (seam) return (x + y) % 2 ? 0x5ab8e0 : null;
    return side > 0.8 && (x + y) % 2 ? 0x5ab8e0 : null;
  }));
}

export function domeUp(scene, v, sp = 1) {
  const keys = domeKeys(scene), im = scene.add.image(v.x, v.y + 6, keys[0]).setOrigin(0.5, 1).setScale(SCALE).setAlpha(0.8);
  v.dome = im;
  // si costruisce dal basso verso l'alto
  const o = { h: 0 };
  im.setCrop(0, DH, DR * 2 + 1, 0);
  scene.tweens.add({ targets: o, h: DH, duration: 260 / sp, ease: 'Quad.easeOut', onUpdate: () => { if (im.active) im.setCrop(0, DH - Math.ceil(o.h), DR * 2 + 1, Math.ceil(o.h)); }, onComplete: () => { if (im.active) im.setCrop(); } });
  im.shineEv = scene.time.addEvent({ delay: 2600, startAt: 2200, loop: true, callback: () => [1, 2, 3, 0].forEach((k, i) => scene.time.delayedCall(i * 70, () => { if (im.active) im.setTexture(keys[k]); })) });
}

export function domeHit(scene, v, sp = 1) {
  const im = v.dome; if (!im) return;
  scene.tweens.add({ targets: im, alpha: { from: 1, to: 0.8 }, scaleX: { from: SCALE * 1.08, to: SCALE }, duration: 200 / sp });
}

// si rompe in tante schegge
export function domeDown(scene, v, sp = 1) {
  const im = v.dome; if (!im) return;
  v.dome = null; im.shineEv.remove(); im.destroy();
  for (let i = 0; i < 16; i++) {
    const a = -Math.PI * rnd(0, 1), x = v.x + Math.cos(a) * 60, y = v.y - 45 + Math.sin(a) * 58;
    const g = scene.add.image(x, y, 'fx_shard').setTint(pick([0x7fe3f0, 0xffffff, 0x5ab8e0])).setScale(rnd(1.5, 3)).setAngle(rnd(0, 360)).setDepth(v.y + 4);
    scene.tweens.add({ targets: g, x: x + Math.cos(a) * rnd(15, 50), angle: g.angle + rnd(-200, 200), duration: 520 / sp });
    scene.tweens.add({ targets: g, y: v.y - rnd(-4, 10), alpha: { from: 1, to: 0.2 }, duration: 520 / sp, ease: 'Quad.easeIn', onComplete: () => g.destroy() });
  }
}

// ---------- Tempesta arcana ----------
// Il mago si alza in volo, le nubi coprono i nemici e scendono tre scariche.
export async function tempesta(scene, av, tv, sp) {
  const d = facing(av), n = tv.length || 1, mx = tv.length ? tv.reduce((s, t) => s + t.x, 0) / n : av.x + d * 400;
  scene.banner?.setDepth(395); // il nome della mossa resta davanti alle nubi
  const st = { dark: scene.add.rectangle(480, 270, 960, 540, 0x120a24, 0.62).setDepth(-3).setAlpha(0), clouds: [], evs: [] };
  scene.storm = st;
  scene.tweens.add({ targets: st.dark, alpha: 1, duration: 260 / sp });
  av.idler.hold('aloft');
  rune(scene, av.x, av.y, 0xb08aff, 1900, sp, 1.1);
  av.away = true; av.gy = av.y; // in volo: l'ombra resta a terra
  scene.tweens.add({ targets: av.spr, y: av.y - 34, duration: 380 / sp, ease: 'Sine.easeOut' });
  for (let i = 0; i < 5; i++) {
    const side = i % 2 ? 1 : -1, x = mx + (i - 2) * 88 + rnd(-10, 10), y = 28 + (i % 2) * 24;
    const c = scene.add.image(x + side * 420, y, stormKey(scene, i % 3)).setScale(SCALE).setDepth(i % 2 ? 381 : 380).setAlpha(0);
    st.clouds.push(c);
    scene.tweens.add({ targets: c, x, alpha: 1, duration: 420 / sp, delay: (i * 35) / sp, ease: 'Cubic.easeOut' });
  }
  // scariche piccole dentro le nubi mentre il bastone si carica
  st.evs.push(scene.time.addEvent({ delay: 130, loop: true, callback: () => { const c = pick(st.clouds); if (c.active) { c.setTint(0xe8dcff); scene.time.delayedCall(60, () => c.active && c.clearTint()); } } }));
  charge(scene, av, 'aloft', ARCANE, 420, sp, 3.4).setName('orb');
  st.orb = scene.children.getByName('orb'); st.orb.setName('');
  st.orbEv = scene.time.addEvent({ delay: 16, loop: true, callback: () => { if (st.orb.active) st.orb.setPosition(...weaponTip(av, 'aloft')); } });
  st.evs.push(st.orbEv);
  await wait(scene, 520 / sp);
}

function stormKey(scene, k) {
  const w = 84, h = 30, ramp = [0x8f7ac0, 0x6a55a0, 0x4a3a7a, 0x33285a, 0x241b42];
  return art(scene, `fx_storm_${k}`, w, h, (x, y) => {
    let best = -1; // sbuffi tondi uno accanto all'altro
    for (let i = 0; i < 6; i++) {
      const px = 10 + i * 13, r = 9 + hash(i, k) * 7, py = 17 - hash(k, i + 3) * 5, q = 1 - Math.hypot((x - px) / (r * 1.15), (y - py) / r);
      if (q > best) best = q > 0 ? q : best;
    }
    if (best <= 0 || y > h - 4 - Math.floor(hash(x >> 2, k) * 3)) return null;
    const l = 0.15 + (y / h) * 0.95 - best * 0.35 + (((x + y) % 2) - 0.5) * 0.12;
    return ramp[Math.max(0, Math.min(4, Math.floor(l * 5)))];
  });
}

// fulmine in pixel: spezzata spessa con i rami, piu' scura ai bordi
const BW = 56, BH = 170;
function boltKey(scene, k) {
  const m = new Map(), put = (x, y, lv) => { const i = y * BW + x; if (x >= 0 && x < BW && y >= 0 && y < BH && (m.get(i) ?? 9) > lv) m.set(i, lv); };
  const seg = (x0, y0, x1, y1, w) => { const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))); for (let i = 0; i <= n; i++) { const x = Math.round(x0 + ((x1 - x0) * i) / n), y = Math.round(y0 + ((y1 - y0) * i) / n); for (let j = -w; j <= w; j++) put(x + j, y, Math.abs(j)); } };
  let s = 17 * (k + 1); const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  if (!scene.textures.exists(`fx_bolt_${k}`)) {
    let x = BW / 2 + (r() - 0.5) * 26, y = 0;
    while (y < BH - 1) {
      const y1 = Math.min(BH - 1, y + 9 + r() * 12), p = y1 / BH, x1 = y1 >= BH - 1 ? BW / 2 : x + (r() - 0.5) * 26 * (1 - p * 0.8) + (BW / 2 - x) * (0.2 + p * 0.6); // in fondo torna al centro
      seg(x, y, x1, y1, 2);
      if (r() < 0.4 && y > 20) { let bx = x1, by = y1; const dir = r() < 0.5 ? -1 : 1; for (let i = 0; i < 3; i++) { const nx = bx + dir * (4 + r() * 6), ny = by + 5 + r() * 8; seg(bx, by, nx, ny, i ? 0 : 1); bx = nx; by = ny; } }
      x = x1; y = y1;
    }
  }
  const col = [0xffffff, 0xc8b0ff, 0x7a5ae0];
  return art(scene, `fx_bolt_${k}`, BW, BH, (x, y) => { const v = m.get(y * BW + x); return v == null ? null : col[v]; });
}

export async function scarica(scene, av, tv, i, last, sp) {
  const st = scene.storm;
  av.idler.hold('aloft');
  if (last) await wait(scene, 130 / sp); // un respiro prima della scarica piu' forte
  av.idler.hold('point');
  st?.clouds.forEach(c => { c.setTint(0xf4ecff); scene.time.delayedCall(110 / sp, () => c.active && c.clearTint()); scene.tweens.add({ targets: c, y: c.y + 8, duration: 60 / sp, yoyo: true }); });
  const cam = scene.cameras.main;
  tv.forEach((t, k) => {
    for (let b = 0; b < (last ? 2 : 1); b++) {
      const im = scene.add.image(t.x + b * 14 - (last ? 7 : 0), t.y - 26, boltKey(scene, (i * 3 + k + b * 4) % 8)).setOrigin(0.5, 1).setScale(SCALE).setFlipX((i + b) % 2 === 1).setDepth(389);
      scene.tweens.add({ targets: im, alpha: { from: 1, to: 0.35 }, duration: 45 / sp, yoyo: true, repeat: 1, onComplete: () => scene.tweens.add({ targets: im, alpha: 0, duration: 110 / sp, onComplete: () => im.destroy() }) });
    }
    burst(scene, t.x, t.y - 30, { n: last ? 22 : 12, tint: [0xb08aff, 0xffffff, 0x7fe3f0], speed: last ? 320 : 220, gravity: 420 });
    shock(scene, t.x, t.y, 0xb08aff, sp, last ? 20 : 13);
    const burn = scene.add.ellipse(t.x, t.y - 1, 74, 16, 0x1a1026, 0.55).setDepth(t.y - 2); // segno a terra
    scene.tweens.add({ targets: burn, alpha: 0, delay: 500 / sp, duration: 700 / sp, onComplete: () => burn.destroy() });
  });
  cam.shake((last ? 260 : 120) / sp, last ? 0.015 : 0.007);
  glow(scene, 0xcdb9ff, last ? 0.42 : 0.2, last ? 220 : 130, sp);
  await wait(scene, 55 / sp);
}

export async function tempestaFine(scene, av, sp) {
  const st = scene.storm; scene.storm = null;
  if (st) {
    st.evs.forEach(e => e.remove());
    scene.tweens.add({ targets: st.dark, alpha: 0, delay: 250 / sp, duration: 350 / sp, onComplete: () => st.dark.destroy() });
    st.clouds.forEach((c, i) => scene.tweens.add({ targets: c, x: c.x + (i % 2 ? 260 : -260), alpha: 0, delay: 250 / sp, duration: 480 / sp, ease: 'Quad.easeIn', onComplete: () => c.destroy() }));
    scene.tweens.add({ targets: st.orb, scale: 0, duration: 150 / sp, onComplete: () => st.orb.destroy() });
  }
  if (av.dead) return;
  await wait(scene, 260 / sp);
  if (av.dead || !av.away) return;
  await tweenP(scene, { targets: av.spr, y: av.y, duration: 240 / sp, ease: 'Sine.easeIn' });
  if (av.dead || !av.away) return;
  dust(scene, av.x, av.y, 3);
  settle(scene, av); av.idler.free();
}
