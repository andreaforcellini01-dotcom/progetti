import { T, C, button, panel } from '../ui/widgets.js';
import { fighterKey } from '../ui/textures.js';
import { ANIMALS } from '../data/animals.js';
import { CLASSES } from '../data/classes.js';
import { computeStats, makeCharacter, STAT_NAMES } from '../core/stats.js';
import { newRun, saveRun } from '../core/run.js';
import { G, go } from '../state.js';

const STARTERS = ['gatto', 'cane', 'lucertola', 'foca'];
const STARTER_CLASSES = ['guerriero', 'mago', 'arciere'];

export class Starter extends Phaser.Scene {
  constructor() { super('Starter'); }
  create() {
    this.cameras.main.fadeIn(250, 20, 17, 30);
    this.add.image(0, 0, 'bg_map').setOrigin(0).setScale(3).setAlpha(0.6);
    this.add.rectangle(480, 270, 960, 540, 0x14111e, 0.55);
    T(this, 480, 18, 'Scegli il tuo primo personaggio', { size: 30, bold: true, ox: 0.5, color: C.yellow });
    T(this, 480, 56, 'Partirai da solo: gli altri compagni si reclutano lungo la strada.', { size: 15, ox: 0.5, color: C.dim });

    this.animal = 'gatto';
    this.cls = 'guerriero';

    // animali
    T(this, 40, 78, '1. Animale', { size: 18, bold: true });
    this.animalBtns = STARTERS.map((id, i) => {
      const y = 140 + i * 90;
      const ct = this.add.container(40, y);
      const g = this.add.graphics();
      const img = this.add.image(46, 40, `f_${id}_none`).setOrigin(0.5, 1).setScale(1.8);
      const name = T(this, 96, -32, ANIMALS[id].name, { size: 18, bold: true });
      const tr = T(this, 96, -10, `${ANIMALS[id].trait.name}: ${ANIMALS[id].trait.desc}`, { size: 12, wrap: 180, color: C.dim });
      ct.add([g, img, name, tr]);
      const z = this.add.zone(140, 0, 290, 84).setInteractive({ useHandCursor: true });
      z.on('pointerdown', () => { this.animal = id; this.refresh(); });
      ct.add(z);
      ct.draw = sel => { g.clear(); g.fillStyle(sel ? 0x4b3d80 : 0x2a2440, 0.95); g.fillRoundedRect(-6, -40, 300, 84, 8); g.lineStyle(2, sel ? 0xf6d24a : 0x4b4170); g.strokeRoundedRect(-6, -40, 300, 84, 8); };
      return { id, ct };
    });

    // classi
    T(this, 360, 78, '2. Classe', { size: 18, bold: true });
    this.classBtns = STARTER_CLASSES.map((id, i) => {
      const b = button(this, 480, 150 + i * 102, 240, 84, `${CLASSES[id].name}\n${CLASSES[id].role}`, () => { this.cls = id; this.refresh(); }, { color: CLASSES[id].color, size: 15 });
      return { id, b };
    });

    // anteprima
    panel(this, 628, 92, 310, 400, { color: 0x1e1a2b });
    this.preview = this.add.image(783, 250, fighterKey('gatto', 'guerriero')).setOrigin(0.5, 1).setScale(3.4);
    this.tweens.add({ targets: this.preview, y: 244, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.pName = T(this, 783, 104, '', { size: 20, bold: true, ox: 0.5, color: C.yellow });
    this.pStats = T(this, 646, 262, '', { size: 13, lineSpacing: 3 });
    this.pMoves = T(this, 646, 330, '', { size: 12, wrap: 276, lineSpacing: 3, color: C.dim });

    button(this, 783, 516, 260, 40, 'Inizia la run', () => {
      G.run = newRun(this.animal, this.cls);
      saveRun(G.run);
      go(this, 'Map');
    }, { color: 0xc0463a, size: 19 });
    button(this, 90, 516, 120, 34, 'Indietro', () => go(this, 'Title'));
    this.refresh();
  }

  refresh() {
    this.animalBtns.forEach(({ id, ct }) => ct.draw(id === this.animal));
    this.classBtns.forEach(({ id, b }) => b.setAlpha(id === this.cls ? 1 : 0.55).setScale(id === this.cls ? 1.04 : 1));
    this.preview.setTexture(fighterKey(this.animal, this.cls));
    const ch = makeCharacter(this.animal, this.cls);
    const st = computeStats(ch);
    this.pName.setText(`${ANIMALS[this.animal].name} ${CLASSES[this.cls].name.toLowerCase()}`);
    this.pStats.setText(`HP ${st.hp}    Attacco ${st.att}    Magia ${st.mag}\nDifesa ${st.def}   Spirito ${st.spi}   Velocità ${st.spd}`);
    const cls = CLASSES[this.cls];
    this.pMoves.setText([...cls.moves.map(m => `${m.name}: ${m.desc}`), `Ultimate · ${cls.ultimate.name}: ${cls.ultimate.desc}`].join('\n'));
  }
}
