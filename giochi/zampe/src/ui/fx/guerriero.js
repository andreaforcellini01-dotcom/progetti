// Le mosse del guerriero: Colpo, Fendente, Provocazione e l'ultimate Carica furiosa.
// Le chiama ui/battleFx.js; ogni funzione finisce nel momento dell'impatto, il ritorno a posto va avanti da solo.
import { reg, hash } from '../scenery.js';
import { raisedTip } from '../textures.js';
import { wait, tweenP } from '../../state.js';
import { MID, SCALE, burst, darken, dust, facing, ring, rise, rnd, settle, trail } from '../battleFx.js';

const STEEL = [0xffffff, 0xffffff, 0xfff0b8, 0xb9cfe6, 0x7f9cc4];
const FURY = [0xffffff, 0xffe27a, 0xffb04a, 0xe2603a, 0x9a2f3a];
const FRAMES = 6;

// ---------- la scia della spada ----------
// Una mezzaluna disegnata in pixel che si apre dall'alto dietro la testa fino a terra davanti, poi si consuma.
function arcKeys(scene, name, R, thick, ramp) {
  const S = R * 2 + 4, c = S / 2 - 0.5, A0 = -2.2, A1 = 1.15;
  return Array.from({ length: FRAMES }, (_, k) => {
    const key = `arc_${name}_${k}`, u = (k + 1) / FRAMES;
    const head = A0 + (A1 - A0) * Math.min(1, u * 1.7), tail = A0 + (A1 - A0) * Math.max(0, u * 1.35 - 0.5);
    if (!scene.textures.exists(key)) reg(scene, key, () => cutout(S, S, (x, y) => {
      const r = Math.hypot(x - c, y - c), a = Math.atan2(y - c, x - c);
      if (a < tail || a > head || r > R) return null;
      const t = (a - tail) / (head - tail), w = thick * t ** 0.7 * Math.min(1, (1 - t) * 7 + 0.35), dIn = (R - r) / w;
      if (dIn > 1) return null;
      if (t < 0.4 && hash(x, y) > t * 2.2) return null; // la coda si sfilaccia
      return ramp[Math.min(ramp.length - 1, Math.floor(dIn * 2.6 + (1 - t) * 2.6))];
    }));
    return key;
  });
}

// tela trasparente riempita un pixel alla volta
function cutout(w, h, fn) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d');
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = fn(x, y); if (c == null) continue;
    ctx.fillStyle = `#${c.toString(16).padStart(6, '0')}`; ctx.fillRect(x, y, 1, 1);
  }
  return cv;
}

function playFrames(scene, im, keys, ms) {
  keys.forEach((k, i) => scene.time.delayedCall(i * ms, () => { if (im.active) im.setTexture(k); }));
  scene.time.delayedCall(keys.length * ms, () => im.destroy());
}

// un colpo di spada davanti all'animale; up = dal basso verso l'alto
function swing(scene, av, d, sp, { up = false, big = false, fury = false } = {}) {
  const keys = arcKeys(scene, `${big ? 'big' : 'small'}${fury ? '_f' : ''}`, big ? 34 : 24, big ? 13 : 9, fury ? FURY : STEEL);
  const im = scene.add.image(av.spr.x + d * (big ? 34 : 30), av.spr.y - (big ? 62 : 52), keys[0]).setScale(SCALE).setFlip(d < 0, up).setDepth(386);
  playFrames(scene, im, keys, (big ? 34 : 26) / sp);
}

// luccichio sulla punta della lama
function glint(scene, av, d, sp, tint = 0xffffff) {
  const [tx, ty] = raisedTip(av.ch.animal);
  const im = scene.add.image(av.spr.x + d * tx * SCALE, av.spr.y - ty * SCALE, 'fx_glint').setScale(SCALE).setTint(tint).setDepth(386);
  scene.tweens.add({ targets: im, alpha: { from: 1, to: 0 }, angle: 90, duration: 230 / sp, onComplete: () => im.destroy() });
}

// ---------- salti ----------
// Balzo ad arco fino a (x, y). L'ombra resta a terra (av.gy). Non si blocca mai, anche se qualcosa ferma il movimento.
async function leap(scene, av, x, y, h, ms, ease = 'Linear') {
  const s = av.spr, x0 = s.x, y0 = av.gy ?? av.y;
  av.away = true;
  s.hop = 0;
  scene.tweens.add({ targets: s, hop: 1, duration: ms, ease, onUpdate: () => {
    const k = s.hop;
    av.gy = y0 + (y - y0) * k;
    s.setPosition(x0 + (x - x0) * k, av.gy - Math.sin(k * Math.PI) * h);
  }, onComplete: () => { av.gy = y; s.setPosition(x, y); } });
  await wait(scene, ms + 16);
}

// torna al suo posto con due balzi all'indietro
async function home(scene, av, sp, pause = 190) {
  await wait(scene, pause / sp);
  if (av.dead || !av.away) return;
  av.idler.hold('base');
  const mx = (av.spr.x + av.x) / 2, my = ((av.gy ?? av.y) + av.y) / 2;
  if (Math.abs(av.spr.x - av.x) > 160) { dust(scene, av.spr.x, av.gy, 3); await leap(scene, av, mx, my, 30, 170 / sp); }
  if (av.dead || !av.away) return;
  dust(scene, av.spr.x, av.gy ?? av.y, 3);
  await leap(scene, av, av.x, av.y, 22, 170 / sp);
  if (av.dead || !av.away) return;
  dust(scene, av.x, av.y, 3);
  settle(scene, av); av.idler.free();
}

// ---------- Colpo ----------
export async function colpo(scene, av, t, sp) {
  const d = Math.sign(t.x - av.x) || facing(av);
  av.idler.hold('raise');
  await tweenP(scene, { targets: av.spr, x: av.x - d * 16, duration: 120 / sp, ease: 'Quad.easeOut' });
  glint(scene, av, d, sp);
  await wait(scene, 90 / sp);
  dust(scene, av.spr.x, av.y, 5);
  trail(scene, av, 0xfff0b8, 190 / sp, 36);
  av.spr.setDepth(t.y + 1);
  await leap(scene, av, t.x - d * 82, t.y, 34, 210 / sp, 'Sine.easeIn');
  dust(scene, av.spr.x, t.y, 4);
  await slice(scene, av, d, sp);
  home(scene, av, sp);
}

// la spada scende in tre pose; si risolve quando la lama tocca il bersaglio
async function slice(scene, av, d, sp, o = {}) {
  av.idler.hold('cut1');
  swing(scene, av, d, sp, o);
  scene.tweens.add({ targets: av.spr, x: av.spr.x + d * 10, duration: 70 / sp, ease: 'Quad.easeOut' });
  await wait(scene, 45 / sp);
  av.idler.hold('cut2');
  await wait(scene, 25 / sp);
}

// ---------- Fendente ----------
// Giravolta in salto, poi una mezzaluna che attraversa tutta la fila nemica.
export async function fendente(scene, av, tv, sp) {
  const d = facing(av), s = av.spr;
  av.idler.hold('wind');
  await tweenP(scene, { targets: s, x: av.x - d * 18, duration: 150 / sp, ease: 'Quad.easeOut' });
  dust(scene, s.x, av.y, 6);
  av.idler.hold('strike');
  const spin = 330 / sp, turns = 6;
  for (let i = 1; i < turns; i++) scene.time.delayedCall((spin / turns) * i, () => { if (!av.dead && av.away) s.setFlipX((d < 0) !== (i % 2 === 1)); });
  whirl(scene, av, spin, sp);
  await leap(scene, av, av.x + d * 96, av.y, 52, spin);
  s.setFlipX(d < 0);
  av.idler.hold('cut2');
  dust(scene, s.x, av.y, 9);
  scene.cameras.main.shake(130 / sp, 0.006);
  const far = tv.length ? Math.max(...tv.map(t => Math.abs(t.x - s.x))) : 300, near = tv.length ? Math.min(...tv.map(t => Math.abs(t.x - s.x))) : 200;
  const x0 = s.x + d * 40, ms = 340 / sp, len = far + 150;
  const ys = tv.length ? tv.map(t => t.y) : [av.y], mid = (Math.min(...ys) + Math.max(...ys)) / 2;
  const w = scene.add.image(x0, mid - 46, moonKey(scene)).setScale(SCALE).setFlipX(d < 0).setDepth(384);
  scene.tweens.add({ targets: w, x: x0 + d * len, duration: ms });
  scene.tweens.add({ targets: w, alpha: 0, delay: ms * 0.72, duration: ms * 0.28, onComplete: () => w.destroy() });
  // polvere e fili d'erba sollevati lungo la corsa
  for (let i = 1; i < 9; i++) scene.time.delayedCall((ms * i) / 9, () => dust(scene, x0 + (d * len * i) / 9, mid + rnd(-14, 24), 2));
  home(scene, av, sp, 330);
  await wait(scene, Math.max(0, (ms * (near - 70)) / len));
}

// anello di lama che gira attorno all'animale durante la giravolta
function whirl(scene, av, ms, sp) {
  const keys = [0, 1, 2, 3].map(k => {
    const key = `fx_whirl_${k}`, rx = 34, ry = 11, a0 = (k * Math.PI) / 2;
    if (!scene.textures.exists(key)) reg(scene, key, () => cutout(rx * 2 + 2, ry * 2 + 2, (x, y) => {
      const u = (x - rx) / rx, v = (y - ry) / ry, r = Math.hypot(u, v);
      let t = (Math.atan2(v, u) - a0) / (Math.PI * 2); t -= Math.floor(t); // 0 = coda, 1 = lama
      if (r > 1 || t < 0.28 || r < 1 - 0.34 * t || (t < 0.5 && hash(x, y) > t * 1.6)) return null;
      return STEEL[Math.min(4, Math.floor((1 - t) * 7))];
    }));
    return key;
  });
  const im = scene.add.image(av.spr.x, av.spr.y - 42, keys[0]).setScale(SCALE).setFlipX(facing(av) < 0).setDepth(av.y + 2);
  let i = 0;
  const ev = scene.time.addEvent({ delay: 32 / sp, loop: true, callback: () => { if (im.active) im.setTexture(keys[++i % 4]); } });
  const o = { k: 0 };
  scene.tweens.add({ targets: o, k: 1, duration: ms, onUpdate: () => im.setPosition(av.spr.x, av.spr.y - 42), onComplete: () => { ev.remove(); im.destroy(); } });
}

function moonKey(scene) {
  const key = 'fx_moon', R = 40, W = 34, H = R * 2 + 2;
  if (!scene.textures.exists(key)) reg(scene, key, () => cutout(W, H, (x, y) => {
    const v = (y - R) / R, edge = W - 2 - (1 - Math.sqrt(Math.max(0, 1 - v * v))) * 22, w = 15 * Math.sqrt(Math.max(0, 1 - v * v));
    const back = edge - x; if (Math.abs(v) >= 1 || back < 0) return null;
    if (back <= w) return STEEL[Math.min(4, Math.floor((back / w) * 4.4))];
    return back < w + 9 && hash(x, y) > 0.62 + (back - w) * 0.035 ? STEEL[4] : null; // scintille dietro
  }));
  return key;
}

// ---------- Provocazione ----------
export async function provocazione(scene, av, foes, sp) {
  const d = facing(av), s = av.spr;
  av.idler.hold('raise');
  await leap(scene, av, av.x + d * 54, av.y, 30, 200 / sp);
  av.idler.hold('plant'); // spada piantata a terra
  scene.cameras.main.shake(120 / sp, 0.006);
  dust(scene, s.x + d * 34, av.y, 7);
  shock(scene, s.x + d * 34, av.y, 0xffe27a, sp);
  await wait(scene, 170 / sp);
  // l'urlo: onde che vanno verso i nemici, mentre l'animale si sporge in avanti
  av.idler.hold('roar');
  pop(scene, s.x + d * 62, av.y - 96, 'fx_shout', sp, 620, d > 0);
  scene.tweens.add({ targets: s, scaleX: SCALE * 1.08, scaleY: SCALE * 1.06, duration: 80 / sp, yoyo: true, repeat: 2 });
  for (let i = 0; i < 3; i++) {
    const w = scene.add.image(s.x + d * 52, av.y - 62, shoutKey(scene)).setScale(SCALE * 0.5).setFlipX(d < 0).setTint([0xffffff, 0xffb04a, 0xff6a4a][i]).setDepth(384).setAlpha(0);
    scene.tweens.add({ targets: w, x: s.x + d * 190, scale: SCALE * 1.5, alpha: { from: 1, to: 0 }, delay: (i * 90) / sp, duration: 380 / sp, ease: 'Quad.easeOut', onComplete: () => w.destroy() });
  }
  await wait(scene, 230 / sp);
  // i nemici abboccano
  foes.forEach((t, i) => scene.time.delayedCall((i * 70) / sp, () => {
    if (t.dead || t.away) return;
    pop(scene, t.x + facing(t) * 48, t.y - 88, 'fx_shout', sp, 700, facing(t) > 0);
    settle(scene, t);
    scene.tweens.add({ targets: t.spr, y: t.y - 13, duration: 85 / sp, yoyo: true, repeat: 1, ease: 'Quad.easeOut' });
  }));
  await wait(scene, 330 / sp);
  home(scene, av, sp, 60);
}

// un simbolo che salta fuori, resta un attimo e sparisce
function pop(scene, x, y, tex, sp, ms, flip = false) {
  const im = scene.add.image(x, y, tex).setFlipX(!flip).setScale(0).setDepth(392);
  scene.tweens.add({ targets: im, scale: SCALE, duration: 130 / sp, ease: 'Back.easeOut' });
  scene.tweens.add({ targets: im, alpha: 0, y: y - 12, delay: ms / sp, duration: 160 / sp, onComplete: () => im.destroy() });
}

function shoutKey(scene) {
  const key = 'fx_roar', R = 18;
  if (!scene.textures.exists(key)) reg(scene, key, () => cutout(R + 1, R * 2 + 1, (x, y) => {
    const r = Math.hypot(x, y - R), a = Math.atan2(y - R, x);
    return r <= R && r > R - 4 * Math.cos(a) && Math.abs(a) < 1 ? 0xffffff : null;
  }));
  return key;
}

// onda bassa che corre sul terreno
function shock(scene, x, y, color, sp, r = 16) {
  const e = scene.add.ellipse(x, y - 2, r * 2, r * 0.7).setStrokeStyle(5, color).setDepth(y - 1);
  scene.tweens.add({ targets: e, scale: 4, alpha: 0, duration: 380 / sp, ease: 'Quad.easeOut', onComplete: () => e.destroy() });
}

// ---------- Carica furiosa ----------
// Raspa il terreno, si infiamma e parte. I tre colpi li fa caricaColpo.
export async function carica(scene, av, t, sp) {
  const d = Math.sign(t.x - av.x) || facing(av), s = av.spr;
  av.idler.hold('wind');
  darken(scene, sp, 1640);
  await tweenP(scene, { targets: s, x: av.x - d * 30, duration: 200 / sp, ease: 'Quad.easeOut' });
  for (let i = 0; i < 3; i++) {
    dust(scene, s.x - d * 24, av.y, 4);
    rise(scene, { ...av, x: s.x }, 'fx_flame', { n: 4, life: 420 });
    s.x += d * 5; await wait(scene, 45 / sp); s.x -= d * 5; await wait(scene, 45 / sp);
  }
  s.setDepth(t.y + 1);
  dust(scene, s.x, av.y, 10);
  trail(scene, av, 0xff8a3a, 170 / sp, 14);
  for (let i = 0; i < 7; i++) { // linee di velocita'
    const ln = scene.add.rectangle(s.x + d * rnd(0, 200), t.y - rnd(6, 100), rnd(60, 150), 3, 0xffe27a, 0.8).setDepth(383);
    scene.tweens.add({ targets: ln, x: ln.x - d * 260, alpha: 0, duration: 260 / sp, onComplete: () => ln.destroy() });
  }
  av.idler.hold('raise');
  await leap(scene, av, t.x - d * 82, t.y, 6, 160 / sp, 'Cubic.easeIn');
}

export async function caricaColpo(scene, av, t, i, last, sp) {
  const d = facing(av), s = av.spr, x = t.x - d * 82;
  if (!last) {
    if (i) { av.idler.hold('cut2'); await tweenP(scene, { targets: s, x: x - d * 10, duration: 70 / sp }); }
    const up = i % 2 === 1; // giu', poi su
    swing(scene, av, d, sp, { up, fury: true });
    av.idler.hold('cut1');
    scene.tweens.add({ targets: s, x: x + d * 10, duration: 60 / sp, ease: 'Quad.easeOut' });
    await wait(scene, 40 / sp);
    av.idler.hold(up ? 'raise' : 'cut2');
    await wait(scene, 25 / sp);
    return;
  }
  // l'ultimo: si alza in volo, resta sospeso un istante e piomba giu'
  av.idler.hold('raise');
  dust(scene, s.x, t.y, 6);
  av.gy = t.y;
  await tweenP(scene, { targets: s, x: x - d * 8, y: t.y - 128, duration: 210 / sp, ease: 'Cubic.easeOut' });
  glint(scene, av, d, sp, 0xffe27a);
  await wait(scene, 120 / sp);
  trail(scene, av, 0xff8a3a, 90 / sp, 14);
  await tweenP(scene, { targets: s, x: x + d * 12, y: t.y, duration: 90 / sp, ease: 'Quad.easeIn' });
  av.idler.hold('cut2');
  swing(scene, av, d, sp, { big: true, fury: true });
  const cam = scene.cameras.main;
  cam.shake(300 / sp, 0.016); cam.flash(110 / sp, 255, 236, 190);
  const crack = scene.add.image(t.x - d * 8, t.y + 2, 'fx_crack').setScale(SCALE).setDepth(t.y - 2);
  scene.tweens.add({ targets: crack, alpha: 0, delay: 900 / sp, duration: 500 / sp, onComplete: () => crack.destroy() });
  shock(scene, t.x, t.y, 0xffe27a, sp, 22);
  ring(scene, t.x, t.y - MID, 0xffb04a, sp);
  burst(scene, t.x, t.y - 4, { n: 18, tint: [0x7a5a3a, 0xa8845a, 0x4a3626], speed: 300, gravity: 700, angle: { min: 215, max: 325 }, life: 620, scale: 4 });
  dust(scene, t.x, t.y, 12);
}

export const caricaFine = (scene, av, sp) => home(scene, av, sp, 380);
