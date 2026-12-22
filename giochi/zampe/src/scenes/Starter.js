import { slotKey, PX } from '../ui/skin.js';
import { T, C, button, panel, titlePlate } from '../ui/widgets.js';
import { Idler } from '../ui/idle.js';
import { fighterKey } from '../ui/textures.js';
import { CLASS_ICON } from '../data/icons.js';
import { ANIMALS, RECRUITABLE } from '../data/animals.js';
import { CLASSES, CLASS_IDS } from '../data/classes.js';
import { computeStats, makeCharacter, charName, STAT_NAMES } from '../core/stats.js';
import { newRun, saveRun } from '../core/run.js';
import { ownedOf } from '../core/meta.js';
import { G, go } from '../state.js';

const STARTERS = RECRUITABLE;
const STARTER_CLASSES = CLASS_IDS;

export class Starter extends Phaser.Scene {
  constructor() { super('Starter'); }
  create() {
    this.cameras.main.fadeIn(250, 20, 17, 30);
    this.add.image(0, 0, 'bg_map').setOrigin(0).setScale(3).setAlpha(0.6);
    this.add.rectangle(480, 270, 960, 540, 0x14111e, 0.55);
    titlePlate(this, 480, 25, 'Scegli il tuo primo personaggio', { size: 25 });
    T(this, 480, 50, 'Partirai da solo: gli altri compagni si reclutano lungo la strada.', { size: 15, ox: 0.5, color: C.dim });

    // se torni dalla guida ritrovi la scelta di prima
    this.animal = Starter.last?.animal || 'gatto';
    this.cls = Starter.last?.cls || 'guerriero';

    // animali
    T(this, 42, 72, '1. Animale', { size: 18, bold: true });
    this.animalBtns = STARTERS.map((id, i) => {
      const col = i % 2, row = Math.floor(i / 2);
      const ct = this.add.container(40 + col * 152, 98 + row * 80);
      const g = this.add.image(0, 0, slotKey(this, 146, 74)).setOrigin(0).setScale(PX);
      const img = this.add.image(35, 65, `f_${id}_none`).setOrigin(0.5, 1).setScale(1.7);
      const name = T(this, 66, 36, ANIMALS[id].name, { size: 16, bold: true, oy: 0.5 });
      ct.add([g, img, name]);
      const z = this.add.zone(73, 37, 146, 74).setInteractive({ useHandCursor: true });
      z.on('pointerdown', () => { this.animal = id; this.refresh(); });
      ct.add(z);
      ct.draw = sel => { g.setTexture(slotKey(this, 146, 74, sel ? { sel: true, fill: 0x6a4630 } : {})); };
      return { id, ct };
    });

    // classi
    T(this, 364, 72, '2. Classe', { size: 18, bold: true });
    this.classBtns = STARTER_CLASSES.map((id, i) => {
      const b = button(this, 420 + (i % 2) * 124, 140 + Math.floor(i / 2) * 92, 116, 78, CLASSES[id].name, () => { this.cls = id; this.refresh(); }, { color: CLASSES[id].color, size: 15, icon: `m_${CLASS_ICON[id]}`, iconScale: 1.5 });
      return { id, b };
    });

    // anteprima
    panel(this, 628, 92, 310, 392);
    this.preview = this.add.image(783, 234, fighterKey('gatto', 'guerriero')).setOrigin(0.5, 1).setScale(3.4);
    this.idler = new Idler(this, this.preview, 'gatto', 'guerriero');
    this.pName = T(this, 783, 104, '', { size: 20, bold: true, ox: 0.5, color: C.yellow });
    this.pRole = T(this, 783, 128, '', { size: 13, ox: 0.5, color: C.dim });
    this.pStats = T(this, 646, 244, '', { size: 13, lineSpacing: 3 });
    this.pTrait = T(this, 646, 282, '', { size: 12, wrap: 276, lineSpacing: 2, color: C.green });
    this.pMoves = T(this, 646, 344, '', { size: 12, wrap: 276, lineSpacing: 3, color: C.dim });

    button(this, 783, 516, 260, 40, 'Inizia la run', () => {
      G.run = newRun(this.animal, this.cls);
      saveRun(G.run);
      go(this, 'Map');
    }, { color: 0xc0463a, size: 19 });
    button(this, 90, 516, 120, 34, 'Indietro', () => go(this, 'Title'), { icon: 'u_back' });
    button(this, 230, 516, 140, 34, 'Guida', () => go(this, 'Guide', { from: 'Starter', tab: 'classi' }), { icon: 'u_book' });
    this.talBtn = button(this, 384, 516, 150, 34, 'Talenti', () => go(this, 'Talents', { from: 'Starter', cls: this.cls }), { icon: 'u_tree' });
    this.refresh();
  }

  refresh() {
    Starter.last = { animal: this.animal, cls: this.cls };
    const nTal = ownedOf(this.cls).length;
    this.talBtn.setLabel(nTal ? `Talenti (${nTal})` : 'Talenti');
    this.animalBtns.forEach(({ id, ct }) => ct.draw(id === this.animal));
    this.classBtns.forEach(({ id, b }) => b.setSel(id === this.cls));
    this.idler.setFighter(this.animal, this.cls);
    const ch = makeCharacter(this.animal, this.cls);
    const st = computeStats(ch);
    this.pName.setText(charName(ch)); // con una specializzazione: "Gatto mago di fuoco"
    this.pStats.setText(`HP ${st.hp}    Attacco ${st.att}    Magia ${st.mag}\nDifesa ${st.def}   Spirito ${st.spi}   Velocità ${st.spd}`);
    this.pRole.setText(CLASSES[this.cls].role);
    const tr = ANIMALS[this.animal].trait;
    this.pTrait.setText(`${tr.name}: ${tr.desc}`);
    this.pMoves.setY(this.pTrait.y + this.pTrait.height + 10);
    const cls = CLASSES[this.cls];
    this.pMoves.setText([...cls.moves.map(m => `${m.name}: ${m.desc}`), `Ultimate · ${cls.ultimate.name}: ${cls.ultimate.desc}`].join('\n'));
  }
}
