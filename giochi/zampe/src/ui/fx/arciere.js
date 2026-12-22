// Le mosse dell'arciere: Tiro, Freccia avvelenata, Mira e l'ultimate Pioggia di frecce.
// Le chiama ui/battleFx.js; ogni funzione finisce nel momento dell'impatto, il ritorno alla posa normale va avanti da solo.
import { hash, noise } from '../scenery.js';
import { wait, tweenP } from '../../state.js';
import { SCALE, burst, darken, dust, facing, flash, ring, rnd } from '../battleFx.js';
import { art, chest, glow, playFrames, shock, weaponTip } from './comune.js';

// tre tipi di freccia: normale, avvelenata, d'oro (colpo mirato)
const ARROWS = {
  base: { tex: 'fx_arrow', trail: [0xffffff, 0xdfe8ee], streak: [0xffffff, 0xdcebff, 0x9fc0e4] },
  veleno: { tex: 'fx_arrowG', trail: [0xf0ffb0, 0xd0ff5a, 0xa8f03a], streak: [0xf4ffc0, 0xb8f03a, 0x2a5a1a] },
  oro: { tex: 'fx_arrowY', trail: [0xffffff, 0xffe27a, 0xf6b23a], streak: [0xffffff, 0xffe27a, 0xff9a2a] },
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
  scene.tweens.add({ targets: av.spr, x: av.x - d * 13, duration: 45 / sp, yoyo: true, ease: 'Quad.easeOut' });
  flash(scene, x - d * 14, y, 'fx_glint', { scale: 1.6, life: 130 });
  const puff = scene.add.ellipse(x, y, 10, 34).setStrokeStyle(3, 0xffffff).setDepth(386).setAngle(pose === 'loose' ? 0 : -45 * d).setScale(0.3);
  scene.tweens.add({ targets: puff, scaleX: 1.6, scaleY: 1.5, alpha: 0, x: x + d * 16, duration: 190 / sp, ease: 'Quad.easeOut', onComplete: () => puff.destroy() });
  return [x, y];
}

// torna alla posa normale e al suo posto
function back(scene, av, sp) {
  av.idler.free();
  scene.tweens.add({ targets: av.spr, x: av.x, duration: 90 / sp });
}
const release = (scene, av, sp, ms = 260) => scene.time.delayedCall(ms / sp, () => { if (!av.dead && !av.away) back(scene, av, sp); });

// ---------- freccia in volo e piantata ----------
// Scia a cometa: piena vicino alla freccia, si assottiglia e si sgrana verso la coda.
const SW = 64, SH = 5;
function streakKey(scene, kind) {
  const c = ARROWS[kind].streak;
  return art(scene, `fx_streak_${kind}`, SW, SH, (x, y) => {
    const u = (x + 1) / SW, v = Math.abs(y - 2), w = 2.3 * u ** 1.1 * Math.min(1, (1 - u) * 9 + 0.35);
    if (v > w || hash(x, y) > u * 1.7 + 0.12) return null;
    return c[Math.min(2, Math.floor((v / w) * 2.2 + (1 - u) * 1.3))];
  });
}

// arc = quanto sale; drip = lascia gocce; size = grandezza. Finisce quando arriva a (x1, y1); restituisce l'angolo di arrivo.
function fly(scene, x0, y0, x1, y1, kind, ms, { arc = 0, drip = false, keep = null, size = 1, ease = 'Linear' } = {}) {
  const A = ARROWS[kind], S = SCALE * size, rot = k => Math.atan2(y1 - y0 - Math.cos(k * Math.PI) * Math.PI * arc, x1 - x0);
  return new Promise(res => {
    const tail = scene.add.image(x0, y0, streakKey(scene, kind)).setOrigin(1, 0.5).setScale(0, S * 0.8).setAlpha(0.85).setDepth(383);
    const im = scene.add.image(x0, y0, A.tex).setOrigin(1, 0.5).setScale(S * 1.15, S).setRotation(rot(0)).setDepth(384), o = { k: 0 };
    let last = 0;
    scene.tweens.add({ targets: o, k: 1, duration: ms, ease, onUpdate: () => {
      const x = x0 + (x1 - x0) * o.k, y = y0 + (y1 - y0) * o.k - Math.sin(o.k * Math.PI) * arc, r = rot(o.k);
      im.setPosition(x, y).setRotation(r);
      const gone = Math.hypot(x - x0, y - y0);
      tail.setPosition(x - Math.cos(r) * 16 * S, y - Math.sin(r) * 16 * S).setRotation(r).setScale(Math.min(S * (arc ? 0.8 : 1.25), Math.max(0, gone - 16 * S) / SW), S * 0.8);
      if (drip && o.k - last > 0.09) {
        last = o.k;
        const q = scene.add.image(x - 20, y + 4, 'px').setTint(pick(A.trail)).setScale(rnd(3, 5)).setDepth(383);
        scene.tweens.add({ targets: q, y: q.y + rnd(40, 75), alpha: 0, duration: 420, ease: 'Quad.easeIn', onComplete: () => q.destroy() });
      }
    }, onComplete: () => {
      scene.tweens.add({ targets: tail, scaleX: 0, scaleY: S * 0.3, x: x1, y: y1, duration: 130, ease: 'Quad.easeOut', onComplete: () => tail.destroy() }); // la scia rientra nella punta
      if (keep) keep(im.setScale(S)); else im.destroy();
      res(rot(1));
    } });
  });
}

// la freccia piantata vibra come una molla
const spring = (scene, im, rot, amp = 0.32) => scene.tweens.add({ targets: im, rotation: { from: rot + amp, to: rot }, duration: 520, ease: 'Elastic.easeOut', easeParams: [1.4, 0.22] });

// un attimo di fermo immagine sul colpo: fa sentire il peso
function hitStop(scene, ms) {
  scene.tweens.timeScale = 0.08;
  scene.time.delayedCall(ms, () => { scene.tweens.timeScale = 1; });
}

// La freccia resta piantata nel bersaglio e lo segue quando si muove; la punta e' dentro, quindi non si vede.
function stick(scene, v, x, y, rot, kind, ms, size = 1) {
  const ox = x - v.spr.x, oy = y - v.spr.y;
  const im = scene.add.image(x, y, ARROWS[kind].tex).setCrop(0, 0, 13, 3).setOrigin(13 / 16, 0.5).setScale(SCALE * size).setRotation(rot);
  follow(scene, im, () => { if (v.dead) im.destroy(); else im.setPosition(v.spr.x + ox, v.spr.y + oy).setDepth(v.spr.depth + 1); });
  spring(scene, im, rot);
  if (ms) scene.time.delayedCall(ms, () => fade(scene, im));
  return im;
}

// zolle che saltano dove la freccia entra nel terreno
function dirt(scene, x, y, n = 5) {
  burst(scene, x, y - 2, { n, tint: [0x8a6a4a, 0x5a4632, 0xc4a878], speed: 60 + n * 14, gravity: 700, life: 420, scale: 3, angle: { min: 235, max: 305 } });
  dust(scene, x, y, 1);
}

// le frecce rimaste si sciolgono in scintille, una dopo l'altra
function dissolve(scene, list, kind, sp, step = 22) {
  list.filter(im => im.active).sort((a, b) => a.x - b.x).forEach((im, i) => scene.time.delayedCall((i * step) / sp, () => {
    if (!im.active) return;
    burst(scene, im.x, im.y - 14, { n: 4, tint: ARROWS[kind].trail, speed: 70, gravity: -120, life: 420, scale: 2.6 });
    scene.tweens.add({ targets: im, alpha: 0, scaleY: 0.4, duration: 110, onComplete: () => im.destroy() });
  }));
}

// Un tiro completo contro un bersaglio, secondo com'e' andata: preso, schivato, fermato dallo scudo.
async function shot(scene, from, t, d, kind, sp, out, opt = {}) {
  const [hx, hy] = chest(t), ms = (opt.ms || 150) / sp;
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
  hitStop(scene, (kind === 'oro' ? 85 : 45) / sp);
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
function skyShot(scene, av, kind, sp) { // un ventaglio di tre frecce verso il cielo
  const d = facing(av), n = scene.add.image(0, 0, 'px').setVisible(false);
  const [x, y] = loose(scene, av, n, sp, 'looseUp');
  for (const a of [-1, 0, 1]) fly(scene, x, y, x + d * (330 + a * 90), y - 380 + Math.abs(a) * 10, kind, (210 + Math.abs(a) * 25) / sp, { ease: 'Sine.easeOut' });
}

export async function pioggia(scene, av, tv, e, sp) {
  const d = facing(av), kind = e.aimed ? 'oro' : 'base';
  const sky = scene.add.rectangle(480, 270, 960, 540, 0x101828, 0.5).setDepth(-3).setAlpha(0);
  scene.tweens.add({ targets: sky, alpha: 1, duration: 260 / sp });
  scene.rain = { sky, kind, stuck: [], ground: [] };
  for (const [pull, rest] of [[210, 110], [110, 70], [70, 60]]) { // sempre piu' in fretta
    const nocked = draw(scene, av, kind, sp, 'drawUp');
    await tweenP(scene, { targets: av.spr, x: av.x - d * 6, duration: pull / sp, ease: 'Quad.easeOut' });
    nocked.destroy();
    skyShot(scene, av, kind, sp);
    await wait(scene, rest / sp);
  }
  av.idler.hold('drawUp');
  await wait(scene, 110 / sp);
}

// Area a terra sotto il nemico che sta per essere colpito: si stringe e resta finche' la raffica non e' finita.
function zone(scene, t, color, sp) {
  const fill = scene.add.ellipse(t.x, t.y - 2, 138, 40, color, 0.28).setDepth(t.y - 3);
  const edge = scene.add.ellipse(t.x, t.y - 2, 138, 40).setStrokeStyle(4, color).setDepth(t.y - 2);
  scene.tweens.add({ targets: [fill, edge], scale: { from: 1.7, to: 1 }, alpha: { from: 0, to: 1 }, duration: 130 / sp, ease: 'Quad.easeOut' });
  return () => [fill, edge].forEach(im => fade(scene, im, 200 / sp));
}

// una freccia che si pianta nel terreno
function ground(scene, x, y, d, kind, ms, R, opt = {}) {
  return fly(scene, x - d * 70, y - 430, x, y, kind, ms, { ease: 'Quad.easeIn', ...opt, keep: im => {
    im.setCrop(0, 0, 14, 3).setDepth(y);
    spring(scene, im, im.rotation, 0.26);
    dirt(scene, x, y);
    if (scene.rain && scene.rain === R) { R.ground.push(im); R.stuck.push(im); } else fade(scene, im);
  } });
}

// Una raffica = un bersaglio. Luccicano in cielo, cadono attorno al nemico una dopo l'altra (ta-ta-ta)
// e per ultima arriva quella grossa che lo prende e fa il danno (TAM). Ogni raffica e' un po' piu' svelta.
export async function raffica(scene, av, tv, i, last, evs, sp) {
  const R = scene.rain, d = facing(av), kind = R?.kind || 'base', big = last ? 'oro' : kind;
  const q = sp * (last ? 0.9 : Math.min(1.6, 1.1 + i * 0.14)); // velocita' di questa raffica
  if (last) await wait(scene, 90 / sp); else if (!av.dead) skyShot(scene, av, kind, sp);
  scene.time.delayedCall(130 / sp, () => { if (scene.rain && !av.dead && !last) av.idler.hold('drawUp'); });
  // le frecce a terra della raffica prima spariscono: si guarda un'area alla volta
  if (R) { dissolve(scene, R.ground, kind, sp, 14); R.ground = []; }
  const n = last ? 9 : 5, step = last ? 28 : 34, fall = 200;
  await Promise.all(tv.map(async t => {
    const clear = zone(scene, t, last ? 0xffc84a : 0xff6a5a, q);
    const [hx, hy0] = chest(t), hy = hy0 - 8, x = t.x + (hx - t.x) * 0.45, out = evs?.find(o => o.target === t.id);
    for (let k = 0; k < n; k++) scene.time.delayedCall((40 + k * step) / q, () => {
      const gx = t.x + (k % 2 ? 1 : -1) * rnd(32, 64), gy = t.y + rnd(-14, 12);
      flash(scene, gx - d * 62, 22 + rnd(0, 26), 'fx_glint', { scale: 1.8, tint: kind === 'oro' ? 0xffe27a : 0xffffff, life: 170, angle: rnd(0, 45) });
      ground(scene, gx, gy, d, kind, fall / q, R);
    });
    await wait(scene, (40 + n * step + 30) / q);
    flash(scene, x - d * 62, 34, 'fx_glint', { scale: last ? 5 : 3, tint: 0xffe27a, life: 240, angle: 45 });
    await wait(scene, (last ? 130 : 30) / q); // prima della freccia grossa, un respiro
    scene.time.delayedCall(560 / q, clear);
    const size = last ? 2.1 : 1.35, opt = { size, ease: 'Quad.easeIn' };
    if (out?.t === 'miss') { ground(scene, t.x + d * 14, t.y - 1, d, big, fall / q, R, { size }); await wait(scene, (fall * 0.75) / q); return; }
    const rot = await fly(scene, x - d * 70, hy - 430, x, hy, big, fall / q, opt);
    const s = !(out && !out.amount && out.absorbed) && stick(scene, t, x, hy, rot, big, 0, size);
    if (s) { if (scene.rain && scene.rain === R) R.stuck.push(s); else fade(scene, s); }
    burst(scene, x, hy, { n: last ? 26 : 10, tint: ARROWS[big].trail, speed: last ? 380 : 210, gravity: 300, life: 460 });
    shock(scene, t.x, t.y, last ? 0xffe27a : 0xffffff, sp, last ? 24 : 11);
    scene.cameras.main.shake((last ? 240 : 70) / sp, last ? 0.013 : 0.004);
    hitStop(scene, (last ? 110 : 45) / sp);
    if (last) { // l'onda d'urto fa saltare le frecce piantate
      glow(scene, 0xffe9a0, 0.35, 220, sp);
      scene.time.delayedCall(110 / sp, () => shock(scene, t.x, t.y, 0xffffff, sp, 16));
      const crack = scene.add.image(t.x, t.y + 1, 'fx_crack').setScale(SCALE * 1.4).setDepth(t.y - 2);
      scene.time.delayedCall(700 / sp, () => fade(scene, crack, 400));
      for (const g of R?.ground || []) if (g.active) scene.tweens.add({ targets: g, y: g.y - rnd(16, 34), duration: 120 / sp, yoyo: true, ease: 'Quad.easeOut' });
      for (let k = 0; k < 6; k++) dirt(scene, t.x + rnd(-60, 60), t.y + rnd(-8, 8), 7);
    }
  }));
}

export function pioggiaFine(scene, av, sp) {
  const R = scene.rain; scene.rain = null;
  if (R) {
    scene.tweens.add({ targets: R.sky, alpha: 0, delay: 250 / sp, duration: 320 / sp, onComplete: () => R.sky.destroy() });
    scene.time.delayedCall(700 / sp, () => dissolve(scene, R.stuck, R.kind, sp));
  }
  release(scene, av, sp, 240);
}
