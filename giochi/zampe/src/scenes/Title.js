import { T, C, button, tooltip } from '../ui/widgets.js';
import { frame } from '../ui/skin.js';
import { ANIMALS, RECRUITABLE } from '../data/animals.js';
import { CLASSES, CLASS_IDS } from '../data/classes.js';
import { Idler } from '../ui/idle.js';
import { buildTextures, fighterKey } from '../ui/textures.js';
import { G, go } from '../state.js';
import { loadRun, clearRun } from '../core/run.js';
import { getMeta } from '../core/meta.js';
import { backdrop } from '../ui/scenery.js';

const LOOK_KEY = 'zampe.title.v1'; // com'erano gli animali l'ultima volta che si e' visto il titolo

export class Boot extends Phaser.Scene {
  constructor() { super('Boot'); }
  create() {
    buildTextures(this);
    this.scene.start('Title');
  }
}

export class Title extends Phaser.Scene {
  constructor() { super('Title'); }
  create() {
    this.cameras.main.fadeIn(300, 20, 17, 30);
    backdrop(this, 'prateria');

    this.crowd();

    // insegna del titolo, appesa in alto
    for (const x of [300, 660]) { this.add.rectangle(x, 14, 8, 34, 0x1a1018); this.add.rectangle(x, 14, 4, 34, 0xc8a878); }
    frame(this, 230, 28, 500, 146, { fill: 0x5a3a26 });
    T(this, 480, 16, 'ZAMPE', { size: 92, bold: true, ox: 0.5, color: '#fff0c8', stroke: '#2a140c', strokeW: 14 });
    T(this, 480, 131, 'Roguelite a turni con animali', { size: 20, ox: 0.5, color: '#ffe08a', bold: true });
    for (const [x, a] of [[268, -18], [692, 18]]) this.add.image(x, 98, 'i_paw').setScale(4).setAngle(a).setTint(0xdca868);

    const hotRun = window.zampeHotRun && !window.zampeHotRun.over ? window.zampeHotRun : null;
    const saved = loadRun() || hotRun;
    // pulsanti in fila, centrati: quello principale e' rosso
    const row = [
      ['Guida', 150, 42, () => go(this, 'Guide', { from: 'Title' }), { size: 17, icon: 'u_book' }],
      ...(saved ? [['Continua la run', 220, 50, () => { G.run = saved; go(this, 'Map'); }, { size: 20, color: 0xc0463a }]] : []),
      ['Nuova run', saved ? 170 : 250, saved ? 42 : 52, () => { if (saved) clearRun(); G.run = null; go(this, 'Starter'); }, saved ? { size: 17 } : { size: 22, color: 0xc0463a }],
      [`Talenti ★ ${getMeta().stars}`, 170, 42, () => go(this, 'Talents', { from: 'Title' }), { size: 17, icon: 'u_tree' }],
    ];
    let x = 480 - (row.reduce((t, b) => t + b[1], 0) + (row.length - 1) * 18) / 2;
    for (const [label, w, h, fn, o] of row) { button(this, x + w / 2, 490, w, h, label, fn, o); x += w + 18; }
    T(this, 950, 532, 'Prototipo · atto 1 · titolo provvisorio', { size: 13, ox: 1, oy: 1, stroke: '#14111e', strokeW: 4 });
  }
  // Tutti gli animali sul prato. Ogni volta posti e classi nuovi: nessuno resta dov'era o com'era l'ultima volta.
  crowd() {
    const { Shuffle } = Phaser.Utils.Array, { Between } = Phaser.Math;
    let last = {};
    try { last = JSON.parse(localStorage.getItem(LOOK_KEY)) || {}; } catch (e) { /* senza memoria si sceglie a caso */ }
    // posti a caso sul prato, abbastanza lontani da non coprirsi
    let spots = [];
    for (let tries = 0; spots.length < RECRUITABLE.length && tries < 60000; tries++) {
      if (tries % 400 === 399) spots = [];
      const x = Between(66, 894), y = Between(338, 448);
      if (spots.every(([a, b]) => ((x - a) / 112) ** 2 + ((y - b) / 84) ** 2 >= 1)) spots.push([x, y]);
    }
    const animals = RECRUITABLE.slice(0, spots.length);
    // si rimescola finche' tutti sono cambiati rispetto all'ultima volta
    const mixUntil = (list, ok) => { for (let i = 0; i < 300; i++) { Shuffle(list); if (animals.every((a, k) => !last[a] || ok(last[a], list[k]))) break; } return list; };
    mixUntil(spots, (old, s) => Math.hypot(old.x - s[0], (old.y - s[1]) * 2) > 130);
    const classes = mixUntil([...CLASS_IDS, ...Shuffle(CLASS_IDS.slice())].slice(0, animals.length), (old, c) => old.c !== c);
    const look = {};
    animals.forEach((a, i) => { look[a] = { x: spots[i][0], y: spots[i][1], c: classes[i] }; });
    try { localStorage.setItem(LOOK_KEY, JSON.stringify(look)); } catch (e) { /* pazienza */ }

    animals.forEach((a, i) => {
      const { x, y, c } = look[a], scale = y < 385 ? 2.5 : 3;
      const shadow = this.add.ellipse(x, y - 3, 30 * scale, 6 * scale, 0x000000, 0.22).setDepth(y - 1);
      const s = this.add.image(x, y, fighterKey(a, c)).setOrigin(0.5, 1).setScale(scale).setDepth(y).setFlipX(Math.random() < 0.5);
      const idler = new Idler(this, s, a, c);
      const hop = (h = 34) => {
        if (s.hopping) return; s.hopping = true;
        this.tweens.add({ targets: s, y: y - h, duration: 170, yoyo: true, ease: 'Quad.easeOut', onComplete: () => { s.hopping = false; } });
        this.tweens.add({ targets: shadow, scale: 0.75, duration: 170, yoyo: true, ease: 'Quad.easeOut' });
      };
      this.time.delayedCall(350 + i * 70, () => hop(20)); // saluto all'apertura
      const z = this.add.zone(x, y - 15 * scale, 34 * scale, 32 * scale).setInteractive({ useHandCursor: true }).setDepth(y);
      z.on('pointerover', () => tooltip.show(this, `${ANIMALS[a].name} ${CLASSES[c].name.toLowerCase()}`, x, y - 34 * scale));
      z.on('pointerout', () => tooltip.hide(this));
      z.on('pointerdown', () => { hop(); idler.gesture(); });
    });
  }
}
