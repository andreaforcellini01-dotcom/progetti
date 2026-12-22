// Animazioni di battaglia: attacchi, colpi subiti, KO, ultimate.
// Qui non si decide niente: si riceve la "view" di un animale (sprite, posizione, Idler) e la si muove.
import { T, C } from './widgets.js';
import { poseKey, hatKey } from './textures.js';
import { CLASSES } from '../data/classes.js';
import { wait, tweenP } from '../state.js';

export const SCALE = 2.5;
const MID = 55; // altezza del centro del corpo rispetto ai piedi
const CLASS_TINT = { guerriero: [0xffffff, 0xffe27a], mago: [0xb08aff, 0x7fe3f0], arciere: [0xffffff, 0xb6f09a], guaritore: [0xffe08a, 0xffffff], bardo: [0xff8ad0, 0xf6d24a], guardiano: [0x9cc4ff, 0xffffff] };
const facing = v => (v.side === 'p' ? 1 : -1);
const pick = a => a[Math.floor(Math.random() * a.length)];
const rnd = (a, b) => a + Math.random() * (b - a);

// ---------- mattoncini ----------
export function burst(scene, x, y, { tex = 'px', n = 12, tint, speed = 160, gravity = 0, life = 480, scale = 3.5, angle = { min: 0, max: 360 }, depth = 380 } = {}) {
  const em = scene.add.particles(x, y, tex, {
    speed: { min: speed * 0.35, max: speed }, angle, gravityY: gravity, lifespan: { min: life * 0.6, max: life },
    scale: { start: scale, end: 0 }, ...(tint ? { tint } : {}), emitting: false,
  }).setDepth(depth);
  em.explode(n);
  scene.time.delayedCall(life + 80, () => em.destroy());
}

function flash(scene, x, y, tex, { scale = 4, tint, angle = 0, life = 180, depth = 385, grow = 1.35, flip = false } = {}) {
  const im = scene.add.image(x, y, tex).setScale(scale).setAngle(angle).setDepth(depth).setFlipX(flip);
  if (tint) im.setTint(tint);
  scene.tweens.add({ targets: im, scale: scale * grow, alpha: 0, duration: life, ease: 'Quad.easeIn', onComplete: () => im.destroy() });
  return im;
}

// oggetti che salgono attorno a un animale (cure, potenziamenti, bolle di veleno...)
export function rise(scene, v, tex, { n = 7, tint, scale = 2, life = 700, down = false } = {}) {
  for (let i = 0; i < n; i++) {
    const y0 = v.y - (down ? 105 : 15) - rnd(0, 25);
    const im = scene.add.image(v.x + rnd(-38, 38), y0, tex).setScale(scale).setDepth(v.y + 2).setAlpha(0);
    if (tint) im.setTint(Array.isArray(tint) ? pick(tint) : tint);
    scene.tweens.add({ targets: im, y: y0 + (down ? 70 : -80), alpha: { from: 1, to: 0 }, delay: i * 45, duration: life, ease: 'Sine.easeOut', onComplete: () => im.destroy() });
  }
}

function dust(scene, x, y, n = 5) {
  for (let i = 0; i < n; i++) {
    const im = scene.add.image(x + rnd(-14, 14), y - 4, 'fx_dust').setScale(rnd(1.5, 2.6)).setDepth(y + 1).setAlpha(0.9);
    scene.tweens.add({ targets: im, x: im.x + rnd(-34, 34), y: y - rnd(8, 26), alpha: 0, scale: 0.6, duration: 380, ease: 'Quad.easeOut', onComplete: () => im.destroy() });
  }
}

// copia sbiadita dell'animale lasciata lungo la corsa
function ghost(scene, v, tint, alpha = 0.45) {
  const s = v.spr;
  const im = scene.add.image(s.x, s.y, s.texture.key).setOrigin(0.5, 1).setScale(s.scaleX, s.scaleY).setAngle(s.angle).setFlipX(s.flipX).setDepth(s.depth - 1).setAlpha(alpha).setTintFill(tint);
  scene.tweens.add({ targets: im, alpha: 0, duration: 260, onComplete: () => im.destroy() });
}

function trail(scene, v, tint, ms, every = 32) {
  const ev = scene.time.addEvent({ delay: every, loop: true, callback: () => ghost(scene, v, tint) });
  scene.time.delayedCall(ms, () => ev.remove());
}

// rimette l'animale al suo posto, fermando i movimenti in corso
export function settle(scene, v) {
  scene.tweens.killTweensOf(v.spr);
  v.away = false;
  v.spr.setOrigin(0.5, 1).setPosition(v.x, v.y).setScale(SCALE).setAngle(0).setDepth(v.y);
  if (!v.dead) v.spr.setAlpha(1).setFlipX(v.side === 'e');
}

// saltello di inizio turno
export function turnHop(scene, v) {
  if (v.dead) return;
  settle(scene, v);
  scene.tweens.add({ targets: v.spr, y: v.y - 10, duration: 110, yoyo: true, ease: 'Quad.easeOut' });
}

// ---------- colpo subito ----------
export function hurt(scene, v, { sp = 1, crit = false, cls = null, absorbed = false } = {}) {
  const d = facing(v);
  const tint = CLASS_TINT[cls] || [0xffffff, 0xffe27a];
  const x = v.spr.x, y = v.spr.y - MID;
  if (absorbed) { // il colpo si ferma sullo scudo
    flash(scene, x + d * 26, y, 'fx_hit', { scale: 3, tint: 0x7fe3f0 });
    burst(scene, x + d * 26, y, { n: 10, tint: [0x7fe3f0, 0xffffff], speed: 150 });
    return;
  }
  flash(scene, x + d * 10, y, 'fx_hit', { scale: crit ? 6 : 4, angle: rnd(0, 90), life: crit ? 260 : 170 });
  burst(scene, x, y, { n: crit ? 22 : 11, tint, speed: crit ? 260 : 170, gravity: 260 });
  v.spr.setTintFill(0xffffff);
  scene.time.delayedCall(90 / sp, () => { if (!v.dead) v.spr.clearTint(); });
  if (crit) scene.cameras.main.shake(160, 0.009);
  v.idler.hold('hurt');
  v.hurtT?.remove();
  v.hurtT = scene.time.delayedCall(330 / sp, () => { if (!v.dead && !v.away) v.idler.free(); });
  if (v.away) return; // sta tornando da un attacco (spine del nemico): niente rinculo
  settle(scene, v);
  scene.tweens.add({ targets: v.spr, x: v.x - d * (crit ? 26 : 15), duration: 70 / sp, ease: 'Quad.easeOut', yoyo: true, hold: 60 / sp });
}

// danno che arriva da veleno, bruciature o spine del terreno: trema sul posto
export function shiver(scene, v, tex, sp = 1) {
  rise(scene, v, tex, { n: 6, life: 600 });
  if (v.away) return;
  settle(scene, v);
  v.idler.hold('hurt');
  scene.tweens.add({ targets: v.spr, x: v.x + 4, duration: 45 / sp, yoyo: true, repeat: 2, onComplete: () => { if (!v.dead) v.idler.free(); } });
}

export function dodge(scene, v, sp = 1) {
  settle(scene, v);
  trail(scene, v, 0xffffff, 160 / sp);
  dust(scene, v.x, v.y, 3);
  scene.tweens.add({ targets: v.spr, x: v.x - facing(v) * 38, y: v.y - 14, duration: 120 / sp, yoyo: true, hold: 70 / sp, ease: 'Quad.easeOut' });
}

// ---------- KO ----------
export async function knockOut(scene, v, sp = 1) {
  const d = facing(v);
  v.hurtT?.remove();
  settle(scene, v);
  v.dead = true;
  v.idler.hold('fall');
  v.spr.clearTint();
  scene.cameras.main.shake(140, 0.006);
  // il cappello vola via
  const hat = scene.add.image(v.x + d * 14, v.y - 90, hatKey(scene, v.ch.cls)).setScale(SCALE).setDepth(390).setFlipX(v.side === 'e');
  scene.tweens.add({ targets: hat, x: hat.x - d * 70, angle: -d * 400, duration: 800 / sp });
  scene.tweens.add({ targets: hat, y: v.y - 160, duration: 300 / sp, ease: 'Quad.easeOut', yoyo: true, hold: 0, onComplete: () => scene.tweens.add({ targets: hat, y: v.y - 6, alpha: 0, duration: 200 / sp, onComplete: () => hat.destroy() }) });
  // capriola all'indietro e giu' a pancia in su
  // ruota attorno al centro del corpo (circa 13 pixel sopra le zampe), cosi' non affonda nel terreno
  const mid = 13 * SCALE;
  v.spr.setOrigin(0.5, 1 - 13 / 48).setY(v.y - mid);
  scene.tweens.add({ targets: v.spr, x: v.x - d * 14, duration: 390 / sp });
  await tweenP(scene, { targets: v.spr, y: v.y - mid - 44, angle: -d * 90, duration: 210 / sp, ease: 'Quad.easeOut' });
  await tweenP(scene, { targets: v.spr, y: v.y - mid, angle: -d * 180, duration: 190 / sp, ease: 'Quad.easeIn' });
  v.spr.setOrigin(0.5, 1).setAngle(0).setPosition(v.x - d * 14, v.y).setFlipX(v.side === 'p');
  v.idler.hold('ko');
  dust(scene, v.spr.x, v.y, 8);
  await tweenP(scene, { targets: v.spr, y: v.y - 9, duration: 70 / sp, yoyo: true });
  v.spr.setTint(0x8f89a6);
  scene.tweens.add({ targets: v.spr, alpha: 0.6, duration: 300 / sp });
  // l'anima sale in cielo
  const soul = scene.add.image(v.spr.x, v.y - 10, poseKey(scene, v.ch.animal, 'none', 'blink')).setOrigin(0.5, 1).setScale(SCALE * 0.8).setFlipX(v.side === 'e').setDepth(395).setAlpha(0.75).setTintFill(0xe8f4ff);
  const halo = scene.add.ellipse(v.spr.x + d * 14, v.y - 78, 34, 10).setStrokeStyle(3, 0xf6d24a).setDepth(395);
  scene.tweens.add({ targets: [soul, halo], y: '-=110', alpha: 0, duration: 1100 / sp, ease: 'Sine.easeIn', onComplete: () => { soul.destroy(); halo.destroy(); } });
  scene.tweens.add({ targets: [soul, halo], x: '+=10', duration: 270 / sp, yoyo: true, repeat: 1, ease: 'Sine.easeInOut' });
  await wait(scene, 260 / sp);
}

export async function standUp(scene, v, sp = 1) {
  v.dead = false;
  scene.tweens.killTweensOf(v.spr);
  v.spr.clearTint().setAlpha(1).setFlipX(v.side === 'e');
  pillar(scene, v, 0xffe9a0, sp);
  await tweenP(scene, { targets: v.spr, x: v.x, y: v.y - 40, duration: 220 / sp, ease: 'Quad.easeOut' });
  v.idler.hold('cast');
  await tweenP(scene, { targets: v.spr, y: v.y, duration: 160 / sp, ease: 'Quad.easeIn' });
  dust(scene, v.x, v.y, 4);
  settle(scene, v); v.idler.free();
}

export function cheer(scene, v) {
  if (v.dead) return;
  settle(scene, v); v.idler.hold('cast');
  scene.tweens.add({ targets: v.spr, y: v.y - 26, duration: 150, yoyo: true, repeat: 2, ease: 'Quad.easeOut', onComplete: () => v.idler.free() });
}

// ---------- stati ----------
export function statusFx(scene, v, e) {
  const s = e.status;
  if (/Bruci/.test(e.text)) rise(scene, v, 'fx_flame', { n: 7 });
  else if (/Congel/.test(e.text)) { for (let i = 0; i < 6; i++) flash(scene, v.x + rnd(-34, 34), v.y - rnd(10, 95), 'fx_ice', { scale: 3, life: 650, grow: 1.1 }); }
  else if (s === 'poison') rise(scene, v, 'fx_bubble', { n: 7 });
  else if (s === 'stun') orbit(scene, v);
  else if (s === 'buff' || s === 'crit') rise(scene, v, 'fx_up', { tint: s === 'crit' ? 0xf6d24a : 0xff9ad0, n: 6 });
  else if (s === 'weak') { rise(scene, v, 'fx_dust', { tint: 0x9a86e0, n: 6, down: true }); }
  else if (s === 'cleanse') rise(scene, v, 'fx_star', { tint: 0xc8ffb0, n: 6 });
  else if (s === 'harden' || s === 'guard') flash(scene, v.x, v.y - MID, 'fx_orb', { scale: 13, tint: 0x9cc4ff, life: 420, grow: 1.1 }).setAlpha(0.5);
  else if (s === 'taunt') flash(scene, v.x + facing(v) * 24, v.y - 105, 'fx_hit', { scale: 3, tint: 0xff6a4a, life: 420 });
}

// stelline che girano sopra la testa
function orbit(scene, v) {
  for (let i = 0; i < 3; i++) {
    const st = scene.add.image(v.x, v.y - 100, 'fx_star').setScale(2).setTint(0xf6d24a).setDepth(v.y + 3);
    scene.tweens.addCounter({ from: 0, to: Math.PI * 4, duration: 1000,
      onUpdate: tw => { if (!st.active) return; const a = tw.getValue() + (i * Math.PI * 2) / 3; st.setPosition(v.x + facing(v) * 16 + Math.cos(a) * 32, v.y - 100 + Math.sin(a) * 8); },
      onComplete: () => st.destroy() });
  }
}

function pillar(scene, v, color, sp = 1) {
  const r = scene.add.rectangle(v.x, v.y + 4, 84, 460, color, 0.55).setOrigin(0.5, 1).setDepth(v.y - 1).setScale(0.1, 1);
  scene.tweens.add({ targets: r, scaleX: 1, duration: 160 / sp, ease: 'Back.easeOut' });
  scene.tweens.add({ targets: r, alpha: 0, scaleX: 0.3, delay: 380 / sp, duration: 320 / sp, onComplete: () => r.destroy() });
  rise(scene, v, 'fx_plus', { tint: [0x9cf07a, 0xffe9a0], n: 9, life: 800 });
}

function ring(scene, x, y, color, sp = 1, r = 26) {
  const c = scene.add.circle(x, y, r).setStrokeStyle(4, color).setDepth(375);
  scene.tweens.add({ targets: c, scale: 3.4, alpha: 0, duration: 420 / sp, ease: 'Quad.easeOut', onComplete: () => c.destroy() });
}

function bolt(scene, v, sp = 1) {
  const g = scene.add.graphics().setDepth(390);
  const pts = []; let x = v.x + rnd(-50, 50);
  const yEnd = v.y - 30;
  for (let y = 0; y < yEnd; y += 34) { pts.push([x, y]); x += rnd(-26, 26) + (v.x - x) * 0.3; }
  pts.push([v.x, yEnd]);
  for (const [w, col] of [[12, 0x7a5ae0], [6, 0xc8b0ff], [2, 0xffffff]]) {
    g.lineStyle(w, col, 1); g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.strokePath();
  }
  scene.tweens.add({ targets: g, alpha: 0, duration: 260 / sp, onComplete: () => g.destroy() });
  burst(scene, v.x, yEnd, { n: 16, tint: [0xb08aff, 0xffffff], speed: 240 });
}

function slash(scene, v, d, { angle = 0, scale = 4, tint } = {}) {
  flash(scene, v.x, v.y - MID, 'fx_slash', { scale, angle: d * angle, flip: d < 0, tint, life: 210, grow: 1.2 });
}

// proiettile dall'arma al bersaglio
function shoot(scene, av, t, { tex, tint, scale = 3, delay = 0, sp = 1, arc = 0, spin = 0, dur = 260, colors }) {
  const x0 = av.x + facing(av) * 44, y0 = av.y - 62, x1 = t.x, y1 = t.y - MID;
  return new Promise(res => scene.time.delayedCall(delay / sp, () => {
    const im = scene.add.image(x0, y0, tex).setScale(scale).setDepth(370);
    if (tint) im.setTint(tint);
    const o = { k: 0 }; let last = 0;
    scene.tweens.add({ targets: o, k: 1, duration: dur / sp, ease: 'Quad.easeIn',
      onUpdate: () => {
        const px = im.x, py = im.y;
        im.setPosition(x0 + (x1 - x0) * o.k, y0 + (y1 - y0) * o.k - Math.sin(o.k * Math.PI) * arc);
        if (spin) im.angle += spin; else if (px !== im.x) im.setRotation(Math.atan2(im.y - py, im.x - px));
        if (colors && scene.time.now - last > 22) {
          last = scene.time.now;
          const q = scene.add.image(im.x + rnd(-4, 4), im.y + rnd(-4, 4), 'px').setTint(pick(colors)).setScale(rnd(2, 4)).setDepth(369);
          scene.tweens.add({ targets: q, alpha: 0, scale: 0.5, duration: 280, onComplete: () => q.destroy() });
        }
      },
      onComplete: () => { im.destroy(); res(); } });
  }));
}

// particelle che si raccolgono sull'arma prima di un incantesimo
function gather(scene, av, colors, sp = 1, n = 10) {
  const x = av.x + facing(av) * 38, y = av.y - 88;
  for (let i = 0; i < n; i++) {
    const a = rnd(0, 6.28), r = rnd(36, 64);
    const q = scene.add.image(x + Math.cos(a) * r, y + Math.sin(a) * r, 'px').setTint(pick(colors)).setScale(3).setDepth(av.y + 2).setAlpha(0);
    scene.tweens.add({ targets: q, x, y, alpha: { from: 0.2, to: 1 }, duration: 200 / sp, delay: rnd(0, 80) / sp, ease: 'Quad.easeIn', onComplete: () => q.destroy() });
  }
}

// ---------- ultimate: la fascia che attraversa lo schermo ----------
async function cutIn(scene, av, name, sp) {
  const d = facing(av), col = CLASSES[av.ch.cls].color, midX = 480;
  const ct = scene.add.container(0, 0).setDepth(600);
  const dark = scene.add.rectangle(480, 270, 960, 540, 0x0c0a14, 0.62).setAlpha(0);
  const band = scene.add.graphics();
  band.fillStyle(0x14111e, 1); band.fillPoints([{ x: -60, y: 178 }, { x: 1020, y: 148 }, { x: 1020, y: 352 }, { x: -60, y: 382 }], true);
  band.fillStyle(col, 1); band.fillPoints([{ x: -60, y: 188 }, { x: 1020, y: 158 }, { x: 1020, y: 342 }, { x: -60, y: 372 }], true);
  ct.add([dark, band]);
  for (let i = 0; i < 16; i++) { // linee di velocita'
    const ln = scene.add.rectangle(rnd(0, 960), rnd(196, 336), rnd(60, 200), 3, 0xffffff, rnd(0.15, 0.45));
    ct.add(ln);
    scene.tweens.add({ targets: ln, x: ln.x - d * 700, duration: 900 / sp });
  }
  const hero = scene.add.image(midX - d * 760, 366, poseKey(scene, av.ch.animal, av.ch.cls, 'cast')).setOrigin(0.5, 1).setScale(5.5).setFlipX(d < 0);
  const txt = T(scene, midX + d * 700, 262, `${name}!`, { size: 50, bold: true, ox: 0.5, oy: 0.5, color: C.yellow, stroke: '#14111e', strokeW: 10 });
  if (txt.width > 520) txt.setScale(520 / txt.width);
  ct.add([hero, txt]);
  band.setScale(1, 0).setY(265);
  scene.tweens.add({ targets: dark, alpha: 1, duration: 120 / sp });
  scene.tweens.add({ targets: band, scaleY: 1, y: 0, duration: 140 / sp, ease: 'Quad.easeOut' });
  scene.tweens.add({ targets: hero, x: midX - d * 235, duration: 240 / sp, ease: 'Cubic.easeOut' });
  await tweenP(scene, { targets: txt, x: midX + d * 150, duration: 260 / sp, ease: 'Cubic.easeOut' });
  hero.setTexture(poseKey(scene, av.ch.animal, av.ch.cls, 'strike'));
  scene.tweens.add({ targets: [hero, txt], x: `+=${d * 22}`, duration: 460 / sp });
  await wait(scene, 460 / sp);
  await tweenP(scene, { targets: ct, alpha: 0, duration: 140 / sp });
  ct.destroy();
}

function darken(scene, sp, ms) {
  const r = scene.add.rectangle(480, 270, 960, 540, 0x0c0a14, 0.55).setDepth(-3).setAlpha(0);
  scene.tweens.add({ targets: r, alpha: 1, duration: 120 / sp, hold: ms / sp, yoyo: true, onComplete: () => r.destroy() });
}

// ---------- attacchi ----------
// corsa fino al bersaglio e posa di attacco; il ritorno parte da solo dopo l'impatto
async function charge(scene, av, t, sp, ult) {
  const d = Math.sign(t.x - av.x) || facing(av), tint = CLASS_TINT[av.ch.cls][1];
  av.idler.hold('wind');
  await tweenP(scene, { targets: av.spr, x: av.x - d * (ult ? 34 : 16), duration: (ult ? 260 : 130) / sp, ease: 'Quad.easeOut' });
  if (ult) { for (let i = 0; i < 3; i++) { dust(scene, av.spr.x - d * 20, av.y, 4); await wait(scene, 70 / sp); } }
  av.away = true;
  dust(scene, av.spr.x, av.y, 4);
  const ms = (ult ? 150 : 170) / sp;
  trail(scene, av, tint, ms, ult ? 16 : 30);
  av.spr.setDepth(t.y + 1);
  await tweenP(scene, { targets: av.spr, x: t.x - d * 74, y: t.y, duration: ms, ease: 'Cubic.easeIn' });
  av.idler.hold('strike');
  if (av.ch.cls === 'guardiano') flash(scene, t.x - d * 24, t.y - MID, 'fx_hit', { scale: 5, tint: 0x9cc4ff });
  else if (!ult) slash(scene, t, d);
  scene.tweens.add({ targets: av.spr, x: t.x - d * 82, duration: 90 / sp });
  if (!ult) goHome(scene, av, sp); // nell'ultimate i colpi (e il ritorno) li gestisce playWave
}

function goHome(scene, av, sp) {
  const y0 = av.spr.y;
  scene.time.delayedCall(230 / sp, () => {
    if (av.dead) return;
    av.idler.free();
    scene.tweens.add({ targets: av.spr, x: av.x, duration: 260 / sp });
    scene.tweens.add({ targets: av.spr, y: { from: y0, to: av.y }, duration: 260 / sp, onComplete: () => { if (!av.dead) settle(scene, av); } });
  });
}

async function shootAll(scene, av, tv, sp, opt) {
  await Promise.all(tv.map((t, k) => shoot(scene, av, t, { ...opt, delay: k * 80, sp })));
}

// Un colpo di un'ultimate a piu' colpi: si risolve quando colpisce, subito prima dei numeri del danno.
export async function playWave(scene, av, tv, { cls, i, last }, sp = 1) {
  const d = facing(av);
  av.freeT?.remove();
  if (cls === 'guerriero') {
    const t = tv[0]; if (!t) return;
    if (i) { // si ritrae un attimo e riparte
      av.idler.hold('wind');
      await tweenP(scene, { targets: av.spr, x: t.x - d * (last ? 112 : 98), duration: (last ? 150 : 80) / sp, ease: 'Quad.easeOut' });
      await tweenP(scene, { targets: av.spr, x: t.x - d * 74, duration: 60 / sp, ease: 'Quad.easeIn' });
    }
    av.idler.hold('strike');
    slash(scene, t, d, { angle: [0, 70, -40][i % 3], scale: last ? 6 : 4.5, tint: last ? 0xffe27a : undefined });
    if (last) { scene.cameras.main.shake(260, 0.014); scene.cameras.main.flash(120, 255, 240, 200); ring(scene, t.x, t.y - MID, 0xffe27a, sp); dust(scene, t.x, t.y, 10); }
  } else if (cls === 'mago') {
    darken(scene, sp, last ? 260 : 420);
    av.idler.hold('cast'); gather(scene, av, CLASS_TINT.mago, sp, 6);
    await wait(scene, 150 / sp);
    av.idler.hold('strike');
    for (const t of tv) bolt(scene, t, sp);
    scene.cameras.main.shake(last ? 220 : 110, last ? 0.013 : 0.007);
    if (last) { scene.cameras.main.flash(120, 200, 180, 255); for (const t of tv) ring(scene, t.x, t.y - MID, 0xb08aff, sp); }
    await wait(scene, 50 / sp);
  } else if (cls === 'arciere') { // un ventaglio di frecce sul bersaglio: quella al centro fa il danno
    await Promise.all(tv.map(t => tweenArrows(scene, t, d, sp)));
  }
}

function tweenArrows(scene, t, d, sp) {
  return new Promise(res => {
    for (let k = 0; k < 4; k++) {
      const x = t.x + (k ? rnd(-52, 52) : 0), y = k ? t.y - rnd(0, 20) : t.y - MID + 8;
      const a = scene.add.image(x - d * 120, -40, 'fx_arrow').setScale(k ? 2.5 : 3.2).setAngle(d > 0 ? 72 : 108).setDepth(372);
      scene.tweens.add({ targets: a, x, y, duration: 170 / sp, delay: (k * 25) / sp, ease: 'Quad.easeIn', onComplete: () => {
        if (!k) res(); else dust(scene, x, y, 1);
        scene.tweens.add({ targets: a, alpha: 0, delay: k ? 250 : 0, duration: k ? 200 : 60, onComplete: () => a.destroy() });
      } });
    }
  });
}

// Fine dell'ultimate: chi ha attaccato torna a posto.
export function endWaves(scene, av, sp = 1) {
  if (av.dead) return;
  if (av.away) goHome(scene, av, sp);
  else av.freeT = scene.time.delayedCall(260 / sp, () => { if (!av.dead) av.idler.free(); });
}

// Animazione di una mossa. tv = view dei bersagli. Si risolve al momento dell'impatto.
export async function playMove(scene, av, tv, e, sp = 1) {
  const cls = e.cls, d = facing(av), colors = CLASS_TINT[cls];
  settle(scene, av);
  if (e.ult) {
    await cutIn(scene, av, e.move, sp);
    ring(scene, av.x, av.y - MID, 0xf6d24a, sp);
    rise(scene, av, 'px', { tint: [0xf6d24a, 0xffffff], n: 12, scale: 3 });
  }

  if (e.kind === 'support') {
    av.idler.hold('cast');
    scene.tweens.add({ targets: av.spr, y: av.y - 12, duration: 120 / sp, yoyo: true, ease: 'Quad.easeOut' });
    gather(scene, av, colors, sp);
    await wait(scene, 230 / sp);
    const on = tv.length ? tv : [av];
    if (cls === 'bardo') {
      ring(scene, av.x, av.y - 70, 0xff8ad0, sp);
      for (const t of on) { rise(scene, t, 'fx_note', { tint: colors, n: 4 }); rise(scene, t, 'fx_note2', { tint: colors, n: 3 }); }
    }
    if (e.ult && cls === 'guaritore') { darken(scene, sp, 500); for (const t of on) pillar(scene, t, 0xffe9a0, sp); scene.cameras.main.flash(180, 255, 246, 200); }
    if (e.ult && cls === 'bardo') { for (let i = 0; i < 3; i++) { ring(scene, av.x, av.y - 70, colors[i % 2], sp, 40); await wait(scene, 120 / sp); } }
    if (cls === 'guardiano') { // pianta lo scudo a terra
      await tweenP(scene, { targets: av.spr, y: av.y, duration: 60 / sp });
      dust(scene, av.x + d * 20, av.y, 6);
      if (e.ult) {
        scene.cameras.main.shake(220, 0.012);
        for (const t of on) { const dome = scene.add.circle(t.x, t.y - MID, 66, 0x9cc4ff, 0.35).setStrokeStyle(4, 0xffffff).setDepth(t.y + 1).setScale(0.2); scene.tweens.add({ targets: dome, scale: 1.1, duration: 200 / sp, ease: 'Back.easeOut' }); scene.tweens.add({ targets: dome, alpha: 0, delay: 460 / sp, duration: 300 / sp, onComplete: () => dome.destroy() }); }
      }
    }
    if (cls === 'mago') for (const t of on) burst(scene, t.x, t.y - MID, { n: 12, tint: colors, speed: 120 });
    await wait(scene, (e.ult ? 260 : 60) / sp);
    scene.time.delayedCall(220 / sp, () => { if (!av.dead && !av.away) av.idler.free(); });
    return;
  }

  const free = () => scene.time.delayedCall(260 / sp, () => { if (!av.dead && !av.away) av.idler.free(); });

  if ((cls === 'guerriero' || cls === 'guardiano') && e.target !== 'allEnemies' && tv[0]) return charge(scene, av, tv[0], sp, e.ult);

  if (cls === 'guerriero' || cls === 'guardiano') { // Fendente: salto e onda verso tutti
    av.idler.hold('wind');
    await tweenP(scene, { targets: av.spr, x: av.x + d * 40, y: av.y - 50, duration: 190 / sp, ease: 'Quad.easeOut' });
    av.idler.hold('strike');
    await tweenP(scene, { targets: av.spr, x: av.x + d * 60, y: av.y, duration: 90 / sp, ease: 'Quad.easeIn' });
    dust(scene, av.spr.x, av.y, 7); scene.cameras.main.shake(100, 0.005);
    const wave = scene.add.image(av.x + d * 90, av.y - 60, 'fx_slash').setScale(6).setFlipX(d < 0).setDepth(380);
    const far = tv.length ? Math.max(...tv.map(t => Math.abs(t.x - av.x))) : 300;
    scene.tweens.add({ targets: wave, x: av.x + d * (far + 40), alpha: 0.2, duration: 230 / sp, onComplete: () => wave.destroy() });
    await wait(scene, 170 / sp);
    for (const t of tv) slash(scene, t, d, { angle: rnd(-30, 30) });
    scene.tweens.add({ targets: av.spr, x: av.x, duration: 240 / sp, delay: 120 / sp });
    free(); return;
  }

  if (cls === 'arciere') {
    av.idler.hold('wind');
    await tweenP(scene, { targets: av.spr, x: av.x - d * 9, duration: 190 / sp, ease: 'Quad.easeOut' });
    av.idler.hold('strike');
    scene.tweens.add({ targets: av.spr, x: av.x, duration: 90 / sp });
    if (!e.ult) {
      const poison = /velen/i.test(e.move);
      await shootAll(scene, av, tv, sp, { tex: 'fx_arrow', scale: 2.5, arc: 16, dur: 210, tint: poison ? 0xb6f07a : undefined, colors: poison ? [0x9be05a, 0x5a9a2a] : [0xffffff] });
      free(); return;
    }
    // Pioggia di frecce: partono verso l'alto e ricadono sul campo nemico
    for (let i = 0; i < 6; i++) {
      const a = scene.add.image(av.x + d * 30, av.y - 70, 'fx_arrow').setScale(2.5).setAngle(d > 0 ? -70 : -110).setDepth(370);
      scene.tweens.add({ targets: a, x: av.x + d * 200, y: -40, duration: 230 / sp, delay: (i * 45) / sp, onComplete: () => a.destroy() });
    }
    await wait(scene, 480 / sp);
    return; // le frecce che ricadono arrivano una per volta con playWave
  }

  // mago, guaritore, bardo: raccolgono energia e lanciano
  av.idler.hold('cast');
  gather(scene, av, colors, sp, e.ult ? 24 : 10);
  await wait(scene, (e.ult ? 320 : 210) / sp);
  av.idler.hold('strike');
  if (e.ult && cls === 'mago') return; // Tempesta arcana: i fulmini arrivano con playWave
  if (cls === 'bardo') {
    if (e.target === 'allEnemies') for (let i = 0; i < 2; i++) { ring(scene, av.x + d * 40, av.y - 60, colors[i], sp, 30); }
    await Promise.all(tv.flatMap((t, k) => ['fx_note', 'fx_note2'].map((tex, j) => shoot(scene, av, t, { tex, tint: colors[j], scale: 3.4, delay: k * 70 + j * 80, sp, arc: j ? 34 : -20, spin: 0.01, dur: 290 }))));
    free(); return;
  }
  const area = e.target === 'allEnemies';
  await shootAll(scene, av, tv, sp, { tex: 'fx_orb', tint: colors[0], scale: area ? 4 : 3, arc: area ? 60 : 10, dur: area ? 330 : 250, spin: 0.01, colors });
  for (const t of tv) {
    ring(scene, t.x, t.y - MID, colors[1], sp, area ? 24 : 12);
    if (area) { flash(scene, t.x, t.y - MID, 'fx_hit', { scale: 8, tint: 0xffb04a, life: 260 }); flash(scene, t.x, t.y - MID, 'fx_orb', { scale: 9, tint: 0xff8a4a, life: 300, grow: 1.7 }); dust(scene, t.x, t.y, 6); }
    burst(scene, t.x, t.y - MID, { n: area ? 24 : 12, tint: area ? [0xff9a4a, 0xffe27a, ...colors] : colors, speed: area ? 280 : 180 });
  }
  if (area) scene.cameras.main.shake(150, 0.008);
  free();
}
