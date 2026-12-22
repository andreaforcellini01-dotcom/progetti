// Le mosse dell'arciere: Tiro, Freccia avvelenata, Mira e l'ultimate Pioggia di frecce.
// Le chiama ui/battleFx.js; ogni funzione finisce nel momento dell'impatto, il ritorno alla posa normale va avanti da solo.
import { hash, noise } from '../scenery.js';
import { wait, tweenP } from '../../state.js';
import { SCALE, burst, darken, dust, facing, flash, ring, rnd } from '../battleFx.js';
import { art, chest, glow, playFrames, shock, weaponTip } from './comune.js';

// tre tipi di freccia: normale, avvelenata, d'oro (colpo mirato)
const ARROWS = {
  base: { tex: 'fx_arrow', trail: [0xffffff, 0xdfe8ee] },
  veleno: { tex: 'fx_arrowG', trail: [0xf0ffb0, 0xd0ff5a, 0xa8f03a], dark: 0x2a5a1a },
  oro: { tex: 'fx_arrowY', trail: [0xffffff, 0xffe27a, 0xf6b23a] },
};
const ACID = [0xf0ffb0, 0xc4f53a, 0x8fd42a, 0x5fa522, 0x3a751f, 0x24501c];
const pick = a => a[Math.floor(Math.random() * a.length)];

// tiene un disegno attaccato a qualcosa, fotogramma per fotogramma
function follow(scene, im, fn) {
  const up = () => { if (im.active) fn(); };
  scene.events.on('postupdate', up);
  im.once('destroy', () => scene.events.off('postupdate', up));
  up();
  return im;
}

const fade = (scene, im, ms = 180) => { if (im.active) scene.tweens.add({ targets: im, alpha: 0, duration: ms, onComplete: () => im.destroy() }); };

// ---------- arco teso ----------
// Incocca e tende: la freccia speciale si disegna sopra quella dell'arco. Restituisce la freccia da togliere al rilascio.
function draw(scene, av, kind, sp, pose = 'draw') {
  av.idler.hold(pose);
  const deg = pose === 'drawUp' ? -45 : 0, d = facing(av);
  const im = scene.add.image(0, 0, ARROWS[kind].tex).setOrigin(1, 0.5).setScale(SCALE).setFlipX(d < 0).setVisible(kind !== 'base');
  if (d < 0) im.setOrigin(0, 0.5);
  im.setAngle(deg * d);
  return follow(scene, im, () => { const [x, y] = weaponTip(av, pose); im.setPosition(x, y).setDepth(av.spr.depth + 1); });
}

// rilascio: rinculo, corda che vibra, sbuffo d'aria
function loose(scene, av, nocked, sp, pose = 'loose') {
  const d = facing(av);
  nocked.destroy();
  av.idler.hold(pose);
  const [x, y] = weaponTip(av, pose === 'loose' ? 'draw' : 'drawUp');
  scene.tweens.add({ targets: av.spr, x: av.x - d * 7, duration: 50 / sp, yoyo: true, ease: 'Quad.easeOut' });
  flash(scene, x - d * 14, y, 'fx_glint', { scale: 1.6, life: 130 });
  return [x, y];
}

// torna alla posa normale e al suo posto
function back(scene, av, sp) {
  av.idler.free();
  scene.tweens.add({ targets: av.spr, x: av.x, duration: 90 / sp });
}
const release = (scene, av, sp, ms = 260) => scene.time.delayedCall(ms / sp, () => { if (!av.dead && !av.away) back(scene, av, sp); });

// ---------- freccia in volo e piantata ----------
// arc = quanto sale; drip = lascia gocce. Finisce quando arriva a (x1, y1); restituisce l'angolo di arrivo.
function fly(scene, x0, y0, x1, y1, kind, ms, { arc = 0, drip = false, keep = null } = {}) {
  const A = ARROWS[kind], rot = k => Math.atan2(y1 - y0 - Math.cos(k * Math.PI) * Math.PI * arc, x1 - x0);
  return new Promise(res => {
    const im = scene.add.image(x0, y0, A.tex).setOrigin(1, 0.5).setScale(SCALE).setRotation(rot(0)).setDepth(384), o = { k: 0 };
    let px = x0, py = y0, last = 0;
    scene.tweens.add({ targets: o, k: 1, duration: ms, ease: 'Linear', onUpdate: () => {
      const x = x0 + (x1 - x0) * o.k, y = y0 + (y1 - y0) * o.k - Math.sin(o.k * Math.PI) * arc, r = rot(o.k);
      im.setPosition(x, y).setRotation(r);
      const len = Math.hypot(x - px, y - py);
      if (len > 1) { // scia: un segmento sottile per ogni passo
        const s = scene.add.rectangle(px - Math.cos(r) * 30, py - Math.sin(r) * 30, len + 2, kind === 'base' ? 3 : 5, pick(A.trail), 0.75).setOrigin(0, 0.5).setRotation(r).setDepth(383);
        scene.tweens.add({ targets: s, alpha: 0, scaleY: 0.2, duration: A.dark ? 320 : 190, onComplete: () => s.destroy() });
        if (A.dark) { // bordo scuro: il verde si deve vedere anche sull'erba
          const b = scene.add.rectangle(s.x, s.y, len + 3, 12, A.dark, 0.6).setOrigin(0, 0.5).setRotation(r).setDepth(382);
          scene.tweens.add({ targets: b, alpha: 0, scaleY: 0.3, duration: 320, onComplete: () => b.destroy() });
        }
      }
      if (drip && o.k - last > 0.09) {
        last = o.k;
        const q = scene.add.image(x - 20, y + 4, 'px').setTint(pick(A.trail)).setScale(rnd(3, 5)).setDepth(383);
        scene.tweens.add({ targets: q, y: q.y + rnd(40, 75), alpha: 0, duration: 420, ease: 'Quad.easeIn', onComplete: () => q.destroy() });
      }
      px = x; py = y;
    }, onComplete: () => { if (keep) keep(im); else im.destroy(); res(rot(1)); } });
  });
}

// La freccia resta piantata nel bersaglio e lo segue quando si muove; la punta e' dentro, quindi non si vede.
function stick(scene, v, x, y, rot, kind, ms) {
  const ox = x - v.spr.x, oy = y - v.spr.y;
  const im = scene.add.image(x, y, ARROWS[kind].tex).setCrop(0, 0, 13, 3).setOrigin(13 / 16, 0.5).setScale(SCALE).setRotation(rot);
  follow(scene, im, () => { if (v.dead) im.destroy(); else im.setPosition(v.spr.x + ox, v.spr.y + oy).setDepth(v.spr.depth + 1); });
  scene.tweens.add({ targets: im, rotation: { from: rot - 0.16, to: rot + 0.12 }, duration: 45, yoyo: true, repeat: 2, onComplete: () => im.setRotation(rot) });
  if (ms) scene.time.delayedCall(ms, () => fade(scene, im));
  return im;
}

// Un tiro completo contro un bersaglio, secondo com'e' andata: preso, schivato, fermato dallo scudo.
async function shot(scene, from, t, d, kind, sp, out, opt = {}) {
  const [hx, hy] = chest(t), ms = (opt.ms || 160) / sp;
  if (out?.t === 'miss') { // lo scarto lo fa l'animale: la freccia tira dritto e si perde
    const k = 1.9;
    fly(scene, ...from, from[0] + (hx - from[0]) * k, from[1] + (hy - from[1]) * k, kind, ms * k, opt);
    await wait(scene, ms * 0.8);
    return false;
  }
  if (out && !out.amount && out.absorbed) { // rimbalza sulla cupola
    const x = t.x + facing(t) * 58;
    await fly(scene, ...from, x, hy, kind, ms * 0.9, opt);
    const im = scene.add.image(x, hy, ARROWS[kind].tex).setScale(SCALE).setDepth(384).setFlipX(d < 0);
    scene.tweens.add({ targets: im, x: x - d * 60, angle: -d * 500, duration: 460 / sp });
    scene.tweens.add({ targets: im, y: hy - 50, duration: 180 / sp, ease: 'Quad.easeOut', onComplete: () => scene.tweens.add({ targets: im, y: t.y, alpha: 0.2, duration: 280 / sp, ease: 'Quad.easeIn', onComplete: () => im.destroy() }) });
    return false;
  }
  const rot = await fly(scene, ...from, hx, hy, kind, ms, opt);
  stick(scene, t, hx, hy, rot, kind, 900 / sp);
  if (kind === 'oro') { // colpo mirato
    ring(scene, hx, hy, 0xffe27a, sp, 18);
    burst(scene, hx, hy, { n: 20, tint: ARROWS.oro.trail, speed: 330, life: 420 });
    glow(scene, 0xffe9a0, 0.28, 160, sp);
  } else burst(scene, hx, hy, { n: 6, tint: ARROWS[kind].trail, speed: 130, life: 300, scale: 2.6 });
  return true;
}

// ---------- Tiro ----------
export async function tiro(scene, av, tv, e, sp) {
  const d = facing(av), kind = e.aimed ? 'oro' : 'base';
  const nocked = draw(scene, av, kind, sp);
  await tweenP(scene, { targets: av.spr, x: av.x - d * 6, duration: 150 / sp, ease: 'Quad.easeOut' });
  scene.tweens.add({ targets: av.spr, x: av.x - d * 7.5, duration: 28 / sp, yoyo: true, repeat: 1 }); // la tensione fa tremare
  const [gx, gy] = weaponTip(av, 'draw');
  flash(scene, gx, gy, 'fx_glint', { scale: 1.8, tint: e.aimed ? 0xffe27a : 0xffffff, angle: 20, life: 190 });
  await wait(scene, 130 / sp);
  const from = loose(scene, av, nocked, sp);
  await Promise.all(tv.map(t => shot(scene, from, t, d, kind, sp, e.out?.[t.id])));
  release(scene, av, sp);
}

// ---------- Freccia avvelenata ----------
function cloudKeys(scene) {
  const R = 22, S = R * 2 + 1, N = 9;
  return Array.from({ length: N }, (_, k) => {
    const p = (k + 1) / N, out = 0.35 + 0.65 * (1 - (1 - p) ** 2);
    return art(scene, `fx_acid_${k}`, S, S, (x, y) => {
      const u = (x - R) / R, v = (y - R) / (R * 0.8), r = Math.hypot(u, v);
      const n = noise(x * 0.17 + k * 0.12, y * 0.17 - k * 0.2, 31) * 0.7 + noise(x * 0.4, y * 0.4, 12) * 0.3;
      if (r > out * (0.62 + n * 0.5)) return null;
      if (hash(x, y) < (p - 0.3) * 1.35) return null; // si dirada
      return ACID[Math.max(0, Math.min(5, Math.floor(p * 2 + 0.7 + (v + 0.7) * 1.7 + (0.5 - n) * 3)))];
    });
  });
}

export async function velenosa(scene, av, tv, e, sp) {
  const d = facing(av);
  cloudKeys(scene);
  const nocked = draw(scene, av, 'veleno', sp);
  scene.tweens.add({ targets: av.spr, x: av.x - d * 6, duration: 160 / sp, ease: 'Quad.easeOut' });
  // il veleno si raccoglie in una goccia sulla punta e cola
  const blob = scene.add.image(0, 0, 'fx_bubble').setScale(0.4);
  follow(scene, blob, () => { const [x, y] = weaponTip(av, 'draw'); blob.setPosition(x - d * 3, y).setDepth(av.spr.depth + 2); });
  scene.tweens.add({ targets: blob, scale: 2.6, duration: 260 / sp, ease: 'Back.easeOut' });
  for (let i = 0; i < 7; i++) scene.time.delayedCall((60 + i * 42) / sp, () => {
    if (!blob.active) return;
    const up = i % 2, q = scene.add.image(blob.x + rnd(-8, 8), blob.y, up ? 'fx_bubble' : 'px').setScale(up ? rnd(0.8, 1.4) : 4).setDepth(386);
    if (!up) q.setTint(0x9be05a);
    scene.tweens.add({ targets: q, y: up ? q.y - rnd(24, 44) : av.y - 2, alpha: { from: 1, to: up ? 0 : 0.5 }, duration: 300 / sp, ease: up ? 'Quad.easeOut' : 'Quad.easeIn', onComplete: () => q.destroy() });
  });
  await wait(scene, 360 / sp);
  blob.destroy();
  const from = loose(scene, av, nocked, sp);
  await Promise.all(tv.map(async t => {
    const hit = await shot(scene, from, t, d, 'veleno', sp, e.out?.[t.id], { arc: 46, drip: true, ms: 270 });
    if (!hit) return;
    const [x, y] = chest(t), keys = cloudKeys(scene);
    playFrames(scene, scene.add.image(x - facing(t) * 14, y - 2, keys[0]).setScale(SCALE * 1.15).setAlpha(0.88).setDepth(387), keys, 78 / sp);
    burst(scene, x, y, { n: 16, tint: ACID.slice(0, 4), speed: 230, gravity: 620, life: 560, angle: { min: 200, max: 340 } });
    const pool = scene.add.ellipse(t.x, t.y - 1, 88, 18, 0x6cb83a, 0.6).setDepth(t.y - 2).setScale(0.2); // chiazza a terra
    scene.tweens.add({ targets: pool, scale: 1, duration: 260 / sp, ease: 'Quad.easeOut' });
    scene.time.delayedCall(900 / sp, () => fade(scene, pool, 400));
    if (e.aimed) glow(scene, 0xffe9a0, 0.25, 160, sp);
  }));
  release(scene, av, sp);
}

// ---------- Mira ----------
// Un mirino passa sui nemici uno per uno, poi si stringe sulla punta della freccia, che diventa d'oro.
function scopeKey(scene) {
  const R = 17;
  return art(scene, 'fx_scope', R * 2 + 1, R * 2 + 1, (x, y) => {
    const u = Math.abs(x - R), v = Math.abs(y - R), r = Math.hypot(u, v);
    if (r <= 14.6 && r > 12.6) return 0xffffff;
    if ((u === 0 && v > 6) || (v === 0 && u > 6)) return 0xffffff;
    if (u + v === 0) return 0xffffff;
    return r <= 15.8 && r > 11.6 ? 0x3a2030 : null; // contorno scuro
  });
}

export async function mira(scene, av, foes, sp) {
  const d = facing(av);
  darken(scene, sp, 640);
  const nocked = draw(scene, av, 'base', sp);
  scene.tweens.add({ targets: av.spr, x: av.x - d * 5, duration: 160 / sp, ease: 'Quad.easeOut' });
  const near = [...foes].sort((a, b) => Math.abs(a.x - av.x) - Math.abs(b.x - av.x));
  const spots = near.map(chest), [x0, y0] = spots[0] || [av.x + d * 220, av.y - 60];
  const sc = scene.add.image(x0, y0, scopeKey(scene)).setScale(SCALE * 1.7).setAlpha(0).setTint(0xff6a5a).setDepth(391);
  await tweenP(scene, { targets: sc, alpha: 1, scale: SCALE, duration: 130 / sp, ease: 'Quad.easeOut' });
  for (const [x, y] of spots.slice(1)) { await wait(scene, 60 / sp); await tweenP(scene, { targets: sc, x, y, duration: 110 / sp, ease: 'Cubic.easeInOut' }); }
  await wait(scene, 80 / sp);
  const [tx, ty] = weaponTip(av, 'draw');
  await tweenP(scene, { targets: sc, x: tx, y: ty, scale: SCALE * 0.55, angle: 90, duration: 190 / sp, ease: 'Cubic.easeIn' });
  sc.setTint(0xffe27a);
  scene.tweens.add({ targets: sc, scale: SCALE * 0.9, alpha: 0, duration: 260 / sp, onComplete: () => sc.destroy() });
  nocked.setTexture(ARROWS.oro.tex).setVisible(true);
  flash(scene, tx, ty, 'fx_glint', { scale: 4, tint: 0xffe27a, life: 300, angle: 45 });
  ring(scene, tx, ty, 0xffe27a, sp, 10);
  burst(scene, tx, ty, { n: 12, tint: ARROWS.oro.trail, speed: 150, life: 420 });
  scene.time.delayedCall(420 / sp, () => { nocked.destroy(); if (!av.dead && !av.away) back(scene, av, sp); });
}

// ---------- Pioggia di frecce ----------
// Tre frecce verso il cielo; poi ogni colpo e' una raffica che cade tutta su un solo nemico, uno alla volta.
function skyShot(scene, av, kind, sp) {
  const d = facing(av), n = scene.add.image(0, 0, 'px').setVisible(false);
  const [x, y] = loose(scene, av, n, sp, 'looseUp');
  fly(scene, x, y, x + d * 360, y - 360, kind, 230 / sp);
}

export async function pioggia(scene, av, tv, e, sp) {
  const d = facing(av), kind = e.aimed ? 'oro' : 'base';
  const sky = scene.add.rectangle(480, 270, 960, 540, 0x101828, 0.5).setDepth(-3).setAlpha(0);
  scene.tweens.add({ targets: sky, alpha: 1, duration: 260 / sp });
  scene.rain = { sky, kind, stuck: [], ground: [] };
  for (let i = 0; i < 3; i++) {
    const nocked = draw(scene, av, kind, sp, 'drawUp');
    await tweenP(scene, { targets: av.spr, x: av.x - d * 4, duration: (i ? 90 : 190) / sp, ease: 'Quad.easeOut' });
    nocked.destroy();
    skyShot(scene, av, kind, sp);
    await wait(scene, 80 / sp);
  }
  av.idler.hold('drawUp');
  await wait(scene, 130 / sp);
}

// Area a terra sotto il nemico che sta per essere colpito: si stringe e resta finche' la raffica non e' finita.
function zone(scene, t, color, sp) {
  const fill = scene.add.ellipse(t.x, t.y - 2, 138, 40, color, 0.28).setDepth(t.y - 3);
  const edge = scene.add.ellipse(t.x, t.y - 2, 138, 40).setStrokeStyle(4, color).setDepth(t.y - 2);
  scene.tweens.add({ targets: [fill, edge], scale: { from: 1.7, to: 1 }, alpha: { from: 0, to: 1 }, duration: 130 / sp, ease: 'Quad.easeOut' });
  return () => [fill, edge].forEach(im => fade(scene, im, 200 / sp));
}

// Una raffica = un bersaglio: tutte le frecce cadono sulla sua area, quella al centro fa il danno.
export async function raffica(scene, av, tv, last, evs, sp) {
  const R = scene.rain, d = facing(av), kind = R?.kind || 'base', add = im => (scene.rain && scene.rain === R ? R.stuck.push(im) : fade(scene, im));
  if (last) await wait(scene, 90 / sp); else if (!av.dead) skyShot(scene, av, kind, sp);
  scene.time.delayedCall(130 / sp, () => { if (scene.rain && !av.dead && !last) av.idler.hold('drawUp'); });
  // le frecce a terra della raffica prima spariscono: si guarda un'area alla volta
  R?.ground?.forEach(im => fade(scene, im, 160 / sp));
  if (R) R.ground = [];
  const up = 430, side = 70, n = last ? 8 : 5; // scendono quasi dritte, senza passare sopra agli altri nemici
  await Promise.all(tv.map(async t => {
    const clear = zone(scene, t, last ? 0xffc84a : 0xff6a5a, sp);
    await wait(scene, 150 / sp);
    for (let k = 0; k < n; k++) scene.time.delayedCall((k * 20) / sp, () => {
      const m = k % 2 ? 1 : -1, x = t.x + m * rnd(30, 62), y = t.y + rnd(-14, 12);
      fly(scene, x - d * side, y - up, x, y, kind, 160 / sp, { keep: im => {
        const r = im.rotation;
        im.setCrop(0, 0, 14, 3).setDepth(y);
        scene.tweens.add({ targets: im, rotation: { from: r - 0.14, to: r + 0.1 }, duration: 45, yoyo: true, repeat: 1 });
        dust(scene, x, y, 1);
        if (scene.rain && scene.rain === R) { R.ground.push(im); R.stuck.push(im); } else fade(scene, im);
      } });
    });
    const [hx, hy0] = chest(t), hy = hy0 - 8, x = t.x + (hx - t.x) * 0.45, out = evs?.find(o => o.target === t.id);
    scene.time.delayedCall(420 / sp, clear);
    if (out?.t === 'miss') { fly(scene, x - d * side, hy - up, t.x + d * 14, t.y, kind, 185 / sp, { keep: im => { im.setCrop(0, 0, 14, 3).setDepth(t.y - 1); add(im); } }); await wait(scene, 130 / sp); return; }
    const rot = await fly(scene, x - d * side, hy - up, x, hy, kind, 180 / sp);
    if (out && !out.amount && out.absorbed) return;
    add(stick(scene, t, x + rnd(-6, 6), hy, rot, kind));
    burst(scene, x, hy, { n: last ? 18 : 8, tint: ARROWS[kind].trail, speed: last ? 280 : 160, life: 360 });
    if (last) { shock(scene, t.x, t.y, 0xffe27a, sp, 18); ring(scene, x, hy, 0xffe27a, sp, 16); scene.cameras.main.shake(190 / sp, 0.01); }
    else scene.cameras.main.shake(60 / sp, 0.003);
  }));
}

export function pioggiaFine(scene, av, sp) {
  const R = scene.rain; scene.rain = null;
  if (R) {
    scene.tweens.add({ targets: R.sky, alpha: 0, delay: 250 / sp, duration: 320 / sp, onComplete: () => R.sky.destroy() });
    scene.time.delayedCall(750 / sp, () => R.stuck.forEach(im => fade(scene, im, 300)));
  }
  release(scene, av, sp, 240);
}
