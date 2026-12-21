// Albero dei talenti: si spendono le Stelle guadagnate a fine run. Un albero per classe, a raggiera:
// al centro la base, 4 rami di statistiche, da ogni statistica 2 potenziamenti; 2 sono specializzazioni.
import { T, C, button, panel, tooltip } from '../ui/widgets.js';
import { fighterKey } from '../ui/textures.js';
import { CLASSES, CLASS_IDS } from '../data/classes.js';
import { TALENTS, STARS, SPECIAL_MIN, STAT_LABEL, STAT_SHORT } from '../data/talents.js';
import { getMeta, talentState, buyTalent, resetTree, spentOn, treeCost, findTalent, ownedOf, specialOf } from '../core/meta.js';
import { G, go } from '../state.js';

const TREE_X = 20, TREE_W = 600, TOP = 98, BOTTOM = 486;
const SIDE_X = 634, SIDE_W = 306;
const CX = 320, CY = 292;
const R = { center: 26, stat: 19, leaf: 15, special: 18 };
// Posizioni del ramo in alto; gli altri rami sono lo stesso disegno ruotato (quelli laterali un po' allargati).
const UP = { trunk: [0, -62], stat: [[-58, -104], [58, -104]], leaves: [[[-118, -120], [-84, -162]], [[84, -162], [118, -120]]] };
const ROT = [([x, y]) => [x, y], ([x, y]) => [-y * 1.5, x], ([x, y]) => [-x, -y], ([x, y]) => [y * 1.5, -x]];
const KIND_NAME = { stat: 'Statistica', leaf: 'Potenziamento', special: 'Specializzazione' };

export class Talents extends Phaser.Scene {
  constructor() { super('Talents'); }

  init(data) {
    this.from = (data && data.from) || 'Title';
    // apre l'albero della classe usata nella run appena finita, se c'e'
    const runCls = G.run && G.run.team && G.run.team[0] && G.run.team[0].cls;
    this.cls = (data && data.cls) || this.cls || runCls || 'guerriero';
    this.sel = null;
  }

  create() {
    this.cameras.main.fadeIn(250, 20, 17, 30);
    this.add.image(0, 0, 'bg_map').setOrigin(0).setScale(3).setAlpha(0.5);
    this.add.rectangle(480, 270, 960, 540, 0x14111e, 0.62);
    T(this, 480, 12, 'Albero dei talenti', { size: 30, bold: true, ox: 0.5, color: C.yellow });
    this.starsT = T(this, 940, 16, '', { size: 24, bold: true, ox: 1, color: C.yellow });

    this.tabs = CLASS_IDS.map((id, i) => {
      const b = button(this, 480 + (i - 2.5) * 154, 68, 146, 34, CLASSES[id].name, () => { this.cls = id; this.sel = null; this.draw(); },
        { size: 16, color: CLASSES[id].color });
      return { id, b };
    });
    panel(this, TREE_X, TOP, TREE_W, BOTTOM - TOP, { color: 0x1e1a2b });
    panel(this, SIDE_X, TOP, SIDE_W, BOTTOM - TOP, { color: 0x1e1a2b });
    this.tree = this.add.container(0, 0);
    this.side = this.add.container(0, 0);

    button(this, 90, 514, 130, 34, 'Indietro', () => {
      if (this.from === 'End') G.run = null;
      go(this, this.from === 'End' ? 'Title' : this.from);
    }, { size: 15 });
    let x = 170;
    if (this.from === 'End') {
      button(this, 240, 514, 140, 34, 'Nuova run', () => { G.run = null; go(this, 'Starter'); }, { size: 15, color: 0xc0463a });
      x = 324;
    }
    T(this, x, 514, `Stelle a fine run, vinta o persa: 1 ogni ${STARS.perFloors} piani, ${STARS.elite} per Élite, ${STARS.boss} per il boss, ${STARS.win} per la vittoria.`,
      { size: 13, oy: 0.5, color: C.dim, wrap: 940 - x });
    this.draw();
  }

  draw() {
    const meta = getMeta();
    const cls = this.cls;
    this.starsT.setText(`★ ${meta.stars}`);
    this.tabs.forEach(({ id, b }) => b.setAlpha(id === cls ? 1 : 0.55).setScale(id === cls ? 1.05 : 1));
    this.tree.removeAll(true);
    this.side.removeAll(true);
    const owned = ownedOf(cls);
    const color = CLASSES[cls].color;
    if (!this.sel) {
      const list = TALENTS[cls].branches.flatMap(br => [...br.nodes, ...br.leaves.flat()]);
      this.sel = (list.find(t => talentState(cls, t.id) === 'open') || { id: 'base' }).id;
    }

    const g = this.add.graphics();
    this.tree.add(g);
    const line = (a, b, on) => { g.lineStyle(3, on ? 0x8a78d0 : 0x3a3352, 1); g.lineBetween(CX + a[0], CY + a[1], CX + b[0], CY + b[1]); };

    TALENTS[cls].branches.forEach((br, b) => {
      const rot = ROT[b];
      const trunk = rot(UP.trunk);
      line([0, 0], trunk, true);
      br.nodes.forEach((n, i) => {
        const p = rot(UP.stat[i]);
        line(trunk, p, true);
        br.leaves[i].forEach((l, j) => line(p, rot(UP.leaves[i][j]), owned.includes(n.id)));
      });
      // nome della statistica tra i due talenti del ramo
      const mid = rot([0, UP.stat[0][1]]);
      this.tree.add(T(this, CX + mid[0], CY + mid[1], STAT_LABEL[br.stat], { size: 13, bold: true, ox: 0.5, oy: 0.5, color: C.dim }));
    });

    // base al centro
    this.circle('base', CX, CY, R.center, color, this.sel === 'base' ? C.yellowN : 0xfff6e8, 'Base', C.ink, 13,
      'Base: già sbloccata. Da qui partono i 4 rami.');

    TALENTS[cls].branches.forEach((br, b) => {
      const rot = ROT[b];
      br.nodes.forEach((n, i) => {
        const [x, y] = rot(UP.stat[i]);
        this.node(n, CX + x, CY + y, R.stat, STAT_SHORT[br.stat]);
        br.leaves[i].forEach((l, j) => {
          const [lx, ly] = rot(UP.leaves[i][j]);
          this.node(l, CX + lx, CY + ly, l.special ? R.special : R.leaf, null);
        });
      });
    });
    this.drawSide();
  }

  circle(id, x, y, r, fill, stroke, label, labelColor, size, tip, o = {}) {
    const ct = this.add.container(x, y);
    const g = this.add.graphics();
    g.fillStyle(0x0d0a14, 0.6); g.fillCircle(2, 3, r);
    g.fillStyle(fill, 1); g.fillCircle(0, 0, r);
    if (o.gold) { g.lineStyle(2, C.yellowN, o.dim ? 0.4 : 1); g.strokeCircle(0, 0, r + 4); }
    g.lineStyle(this.sel === id ? 3 : 2, stroke, o.dim ? 0.6 : 0.95); g.strokeCircle(0, 0, r);
    ct.add(g);
    if (label) ct.add(T(this, 0, 0, label, { size, bold: true, ox: 0.5, oy: 0.5, color: labelColor }));
    const z = this.add.zone(0, 0, r * 2 + 6, r * 2 + 6).setInteractive({ useHandCursor: true });
    z.on('pointerover', () => tooltip.show(this, tip, x, y - r - 6));
    z.on('pointerout', () => tooltip.hide(this));
    z.on('pointerdown', () => { tooltip.hide(this); this.sel = id; this.draw(); });
    ct.add(z);
    this.tree.add(ct);
    return ct;
  }

  node(t, x, y, r, short) {
    const cls = this.cls;
    const st = talentState(cls, t.id);
    const dim = st === 'locked' || st === 'excluded' || st === 'needMore';
    const fill = st === 'owned' ? CLASSES[cls].color : dim ? 0x191624 : 0x2a2440;
    const stroke = this.sel === t.id ? C.yellowN : st === 'open' || st === 'owned' ? 0xfff6e8 : st === 'poor' ? 0x8a7fa8 : 0x3a3352;
    let label, color = C.ink;
    if (short) { label = short; color = dim ? '#6e6585' : C.ink; }
    else if (t.special) { label = '★'; color = st === 'owned' ? C.ink : dim ? '#7a6a3a' : C.yellow; }
    else if (st === 'owned') label = '';
    else { label = `${t.cost}`; color = st === 'open' ? C.yellow : st === 'poor' ? C.red : '#6e6585'; }
    const tip = `${t.name}${t.special ? ' (specializzazione)' : ''}\n${t.desc}`;
    this.circle(t.id, x, y, r, fill, stroke, label, color, short ? 12 : 13, tip, { gold: t.special, dim });
  }

  drawSide() {
    const cls = this.cls;
    const x0 = SIDE_X + 16, w = SIDE_W - 32;
    const add = o => { this.side.add(o); return o; };
    // classe
    const g = add(this.add.graphics());
    g.fillStyle(CLASSES[cls].color, 1); g.fillRoundedRect(x0, TOP + 14, 64, 72, 6);
    add(this.add.image(x0 + 32, TOP + 82, fighterKey('gatto', cls)).setOrigin(0.5, 1).setScale(2));
    add(T(this, x0 + 78, TOP + 14, CLASSES[cls].name, { size: 22, bold: true, color: C.yellow }));
    add(T(this, x0 + 78, TOP + 44, `Spese ${spentOn(cls)} di ${treeCost(cls)} ★`, { size: 14, color: C.dim }));
    const sp = specialOf(cls);
    add(T(this, x0 + 78, TOP + 64, sp ? `Specializzazione: ${sp.name}` : 'Vale per ogni animale di questa classe nella tua squadra.',
      { size: 12, color: sp ? C.green : C.dim, wrap: w - 78 }));

    const y0 = TOP + 106;
    const gg = add(this.add.graphics());
    gg.lineStyle(1, C.line, 1); gg.lineBetween(x0, y0 - 8, x0 + w, y0 - 8);

    if (this.sel === 'base') {
      add(T(this, x0, y0, 'Base', { size: 22, bold: true }));
      add(T(this, x0, y0 + 36, 'Già sbloccata. Da qui partono 4 rami, uno per statistica: ogni ramo ha 2 talenti di statistica e da ognuno partono 2 potenziamenti.\n\nI due cerchi con la stella sono le specializzazioni: se ne sceglie una sola.',
        { size: 15, wrap: w, lineSpacing: 3 }));
      this.resetButton(cls);
      return;
    }
    const f = findTalent(cls, this.sel);
    if (!f) return;
    const { t } = f;
    const st = talentState(cls, t.id);
    add(T(this, x0, y0, t.name, { size: 22, bold: true, wrap: w, color: t.special ? C.yellow : C.ink }));
    add(T(this, x0, y0 + 30, `${KIND_NAME[f.kind]} · ${t.cost} ★`, { size: 13, color: C.dim, wrap: w }));
    const d = add(T(this, x0, y0 + 52, t.desc, { size: 14, wrap: w, lineSpacing: 2 }));
    const parent = f.parent ? findTalent(cls, f.parent).t.name : '';
    const n = ownedOf(cls).length;
    const msg = {
      owned: 'Già preso.',
      open: t.special ? 'Puoi prenderla. Attenzione: si sceglie una sola specializzazione.' : 'Puoi prenderlo.',
      poor: `Ti mancano ${t.cost - getMeta().stars} ★.`,
      locked: `Prima prendi ${parent}.`,
      needMore: `Servono almeno ${SPECIAL_MIN} talenti di questo albero (ne hai ${n}). Si sceglie una sola specializzazione.`,
      excluded: `Hai già scelto ${sp ? sp.name : 'l\'altra specializzazione'}. Azzera l'albero per cambiare.`,
    }[st];
    const msgColor = st === 'open' || st === 'owned' ? C.green : st === 'poor' ? C.red : C.dim;
    add(T(this, x0, d.y + d.height + 8, msg, { size: 13, wrap: w, color: msgColor }));

    const buy = add(button(this, SIDE_X + SIDE_W / 2, 420, w, 36, st === 'owned' ? 'Preso' : `Prendi · ${t.cost} ★`, () => {
      if (buyTalent(cls, t.id)) {
        this.cameras.main.flash(160, 246, 210, 74);
        this.draw();
      }
    }, { size: 18, color: 0x3f9a4a, disabled: st !== 'open' }));
    buy.setEnabled(st === 'open');
    this.resetButton(cls);
  }

  resetButton(cls) {
    const reset = button(this, SIDE_X + SIDE_W / 2, 462, SIDE_W - 32, 30, 'Azzera albero (ridà le stelle)', () => {
      resetTree(cls);
      this.sel = null;
      this.draw();
    }, { size: 14, color: 0x3d3460 });
    reset.setEnabled(spentOn(cls) > 0);
    this.side.add(reset);
  }
}
