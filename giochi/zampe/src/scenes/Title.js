import { T, C, button, panel } from '../ui/widgets.js';
import { buildTextures, fighterKey } from '../ui/textures.js';
import { G, go } from '../state.js';
import { loadRun, clearRun } from '../core/run.js';
import { getMeta } from '../core/meta.js';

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
    this.add.image(0, 0, 'bg_title').setOrigin(0).setScale(3);

    const heroes = [['gatto', 'guerriero', 330], ['cane', 'mago', 480], ['lucertola', 'arciere', 630]];
    heroes.forEach(([a, c, x], i) => {
      this.add.ellipse(x, 416, 96, 18, 0x000000, 0.22);
      const s = this.add.image(x, 420, fighterKey(a, c)).setOrigin(0.5, 1).setScale(3);
      if (i === 1) s.setScale(3.4);
      this.tweens.add({ targets: s, y: 414, duration: 700 + i * 90, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: i * 150 });
    });

    T(this, 480, 54, 'ZAMPE', { size: 96, bold: true, ox: 0.5, color: '#fff6e8', stroke: '#2a1d2e', strokeW: 12 });
    T(this, 480, 158, 'Roguelite a turni con animali', { size: 22, ox: 0.5, color: '#2a1d2e', bold: true });

    const hotRun = window.zampeHotRun && !window.zampeHotRun.over ? window.zampeHotRun : null;
    const saved = loadRun() || hotRun;
    const y0 = saved ? 466 : 482;
    button(this, 480, y0, 240, 46, 'Nuova run', () => {
      if (saved) clearRun();
      G.run = null;
      go(this, 'Starter');
    }, { color: 0xc0463a, size: 20 });
    if (saved) {
      button(this, 480, y0 + 50, 240, 40, 'Continua la run', () => { G.run = saved; go(this, 'Map'); }, { color: 0x3d3460 });
    }
    button(this, 860, 40, 140, 40, 'Guida', () => go(this, 'Guide', { from: 'Title' }), { color: 0x3d3460, size: 18 });
    button(this, 860, 90, 140, 40, `Talenti ★ ${getMeta().stars}`, () => go(this, 'Talents', { from: 'Title' }), { color: 0x3d3460, size: 18 });
    T(this, 950, 532, 'Prototipo · atto 1 · titolo provvisorio', { size: 13, ox: 1, oy: 1, color: '#2a1d2e' });
  }
}
