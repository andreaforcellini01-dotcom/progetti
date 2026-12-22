// Attrezzi in comune tra le mosse delle classi: disegni generati al volo, simboli, onde a terra.
import { reg } from '../scenery.js';
import { chestOf, tipOf } from '../textures.js';
import { SCALE, facing } from '../battleFx.js';

// Disegno creato una volta sola: fn(x, y) = colore del pixel, null = trasparente.
export function art(scene, key, w, h, fn) {
  return reg(scene, key, () => {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d'), img = ctx.createImageData(w, h), px = new Uint32Array(img.data.buffer);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = fn(x, y);
      if (c != null) px[y * w + x] = 0xff000000 | ((c & 255) << 16) | (c & 0xff00) | (c >> 16);
    }
    ctx.putImageData(img, 0, 0);
    return cv;
  });
}

// punta dell'arma sullo schermo, quando l'animale e' in una certa posa
export function weaponTip(av, pose) {
  const [x, y] = tipOf(av.ch.animal, av.ch.cls, pose);
  return [av.spr.x + facing(av) * x * SCALE, av.spr.y - y * SCALE];
}

// punto del petto dove arrivano i colpi da davanti
export function chest(v) {
  const [x, y] = chestOf(v.ch.animal);
  return [v.spr.x + facing(v) * x * SCALE, v.spr.y - y * SCALE];
}

// mostra i fotogrammi uno dopo l'altro, poi sparisce
export function playFrames(scene, im, keys, ms) {
  keys.forEach((k, i) => scene.time.delayedCall(i * ms, () => { if (im.active) im.setTexture(k); }));
  scene.time.delayedCall(keys.length * ms, () => im.destroy());
}

// un simbolo che salta fuori, resta un attimo e sparisce
export function pop(scene, x, y, tex, sp, ms, flip = false) {
  const im = scene.add.image(x, y, tex).setFlipX(!flip).setScale(0).setDepth(392);
  scene.tweens.add({ targets: im, scale: SCALE, duration: 130 / sp, ease: 'Back.easeOut' });
  scene.tweens.add({ targets: im, alpha: 0, y: y - 12, delay: ms / sp, duration: 160 / sp, onComplete: () => im.destroy() });
}

// onda bassa che corre sul terreno
export function shock(scene, x, y, color, sp, r = 16) {
  const e = scene.add.ellipse(x, y - 2, r * 2, r * 0.7).setStrokeStyle(5, color).setDepth(y - 1);
  scene.tweens.add({ targets: e, scale: 4, alpha: 0, duration: 380 / sp, ease: 'Quad.easeOut', onComplete: () => e.destroy() });
}

// lampo di luce leggero su tutto lo schermo (meno forte di camera.flash, che copre tutto)
export function glow(scene, color, alpha, ms, sp) {
  const r = scene.add.rectangle(480, 270, 1000, 580, color, alpha).setDepth(394);
  scene.tweens.add({ targets: r, alpha: 0, duration: ms / sp, ease: 'Quad.easeOut', onComplete: () => r.destroy() });
}
