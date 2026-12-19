// Stato condiviso tra le scene.
import { saveRun } from './core/run.js';

export const G = { run: null };

export function go(scene, key, data) {
  scene.cameras.main.fadeOut(220, 20, 17, 30);
  scene.cameras.main.once('camerafadeoutcomplete', () => scene.scene.start(key, data));
}

export function goMap(scene) {
  saveRun(G.run);
  go(scene, 'Map');
}

export const wait = (scene, ms) => new Promise(res => scene.time.delayedCall(ms, res));
export const tweenP = (scene, cfg) => new Promise(res => scene.tweens.add({ ...cfg, onComplete: () => res() }));
