// Animazione da fermo: l'animale respira, sbatte gli occhi e ogni tanto fa uno dei suoi gesti (vedi data/poses.js).
import { poseKey } from './textures.js';
import { POSES } from '../data/poses.js';

const rnd = (a, b) => a + Math.random() * (b - a);

export class Idler {
  constructor(scene, img, animal, cls) {
    this.scene = scene; this.img = img;
    this.held = false; // true = ferma su una posa di battaglia
    this.sleepy = false; // stordito: occhi chiusi, niente gesti
    this.setFighter(animal, cls);
  }

  setFighter(animal, cls) {
    this.animal = animal; this.cls = cls || 'none';
    this.held = false; this.queue = [];
    this.nextAct = rnd(1, 3); // respiri prima del prossimo gesto
    this.beat = Math.random() < 0.5 ? 'base' : 'breath';
    this.step();
  }

  show(name) { if (this.img.active) this.img.setTexture(poseKey(this.scene, this.animal, this.cls, name)); }

  later(ms) {
    this.timer?.remove();
    this.timer = this.scene.time.delayedCall(ms, () => this.step());
  }

  step() {
    if (this.held || !this.img.active) return;
    if (this.queue.length) {
      const [name, ms] = this.queue.shift();
      this.show(name); this.later(ms);
      return;
    }
    if (this.sleepy) { this.show('blink'); this.later(400); return; }
    this.beat = this.beat === 'base' ? 'breath' : 'base';
    this.show(this.beat);
    if (this.beat === 'base') {
      if (--this.nextAct <= 0) { this.nextAct = rnd(2, 5); this.gesture(); }
      else if (Math.random() < 0.45) this.queue.push(['blink', 120]);
    }
    this.later(rnd(480, 620));
  }

  gesture(i) {
    const acts = POSES[this.animal].acts;
    const k = i ?? Math.floor(Math.random() * acts.length);
    this.queue = acts[k].seq.map((s, j) => [typeof s === 'string' ? s : s ? `act:${k}:${j}` : 'base', acts[k].ms]);
  }

  // ferma l'animale su una posa ('wind', 'strike', 'cast', 'hurt', 'ko'), finche' non si chiama free()
  hold(name) { this.held = true; this.timer?.remove(); this.queue = []; this.show(name); }
  free() { if (!this.held) return; this.held = false; this.beat = 'breath'; this.step(); }
}
