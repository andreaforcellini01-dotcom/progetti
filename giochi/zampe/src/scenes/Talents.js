// Albero dei talenti: si spendono le Stelle guadagnate a fine run. Un albero per classe.
import { T, C, button, panel, tooltip } from '../ui/widgets.js';
import { fighterKey } from '../ui/textures.js';
import { CLASSES, CLASS_IDS } from '../data/classes.js';
import { TALENTS, TALENT_COST, TALENT_LEVEL_NAMES, TALENT_NEED, STARS } from '../data/talents.js';
import { getMeta, talentState, buyTalent, resetTree, spentOn, treeCost, findTalent } from '../core/meta.js';
import { G, go } from '../state.js';

const TREE_X = 20, TREE_W = 600, TOP = 98, BOTTOM = 486;
const SIDE_X = 634, SIDE_W = 306;
const ROW_H = 76, NODE_W = 150, NODE_H = 56;
const COLS3 = [212, 377, 542], COLS2 = [258, 496];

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

    button(this, 90, 514, 130, 34, 'Indietro', () => { G.run = this.from === 'Title' ? G.run : null; go(this, this.from === 'End' ? 'Title' : this.from); }, { size: 15 });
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
    const levels = TALENTS[cls];
    if (!this.sel) this.sel = (levels.flat().find(t => talentState(cls, t.id) === 'open') || levels[0][0]).id;

    const g = this.add.graphics();
    this.tree.add(g);
    levels.forEach((lv, l) => {
      const y = TOP + 14 + l * ROW_H + NODE_H / 2;
      const unlocked = l === 0 || levels[l - 1].filter(t => talentState(cls, t.id) === 'owned').length >= TALENT_NEED;
      // linee verso il livello prima: ogni talento si collega al piu' vicino sopra di lui
      if (l > 0) {
        const prev = levels[l - 1].length === 2 ? COLS2 : COLS3;
        g.lineStyle(3, unlocked ? 0x6e5fa8 : 0x332c4a, 1);
        (lv.length === 2 ? COLS2 : COLS3).forEach(cx => {
          const px = prev.reduce((a, b) => (Math.abs(b - cx) < Math.abs(a - cx) ? b : a));
          g.lineBetween(px, y - ROW_H + NODE_H / 2, cx, y - NODE_H / 2);
        });
      }
      this.tree.add(T(this, TREE_X + 14, y - 18, `Livello ${l + 1}`, { size: 15, bold: true, color: unlocked ? C.ink : '#6e6585' }));
      this.tree.add(T(this, TREE_X + 14, y + 2, `${TALENT_COST[l]} ★ l'uno`, { size: 13, color: unlocked ? C.yellow : '#6e6585' }));
      const cols = lv.length === 2 ? COLS2 : COLS3;
      if (lv.length === 2) this.tree.add(T(this, (COLS2[0] + COLS2[1]) / 2, y, 'oppure', { size: 13, ox: 0.5, oy: 0.5, color: C.dim }));
      lv.forEach((t, i) => this.node(t, cols[i], y));
    });
    this.drawSide();
  }

  node(t, x, y) {
    const cls = this.cls;
    const st = talentState(cls, t.id);
    const { level } = findTalent(cls, t.id);
    const sel = this.sel === t.id;
    const ct = this.add.container(x, y);
    const g = this.add.graphics();
    const fill = st === 'owned' ? CLASSES[cls].color : st === 'open' || st === 'poor' ? 0x2a2440 : 0x191624;
    const line = sel ? C.yellowN : st === 'open' ? 0xfff6e8 : st === 'owned' ? 0xfff6e8 : 0x3a3352;
    g.fillStyle(0x0d0a14, 0.6); g.fillRoundedRect(-NODE_W / 2 + 2, -NODE_H / 2 + 3, NODE_W, NODE_H, 7);
    g.fillStyle(fill, 1); g.fillRoundedRect(-NODE_W / 2, -NODE_H / 2, NODE_W, NODE_H, 7);
    g.lineStyle(sel ? 3 : 2, line, st === 'locked' || st === 'excluded' ? 0.7 : 0.9); g.strokeRoundedRect(-NODE_W / 2, -NODE_H / 2, NODE_W, NODE_H, 7);
    const dim = st === 'locked' || st === 'excluded';
    const name = T(this, 0, -9, t.name, { size: 15, bold: true, ox: 0.5, oy: 0.5, align: 'center', wrap: NODE_W - 10, color: dim ? '#6e6585' : C.ink });
    const sub = st === 'owned' ? 'Preso' : st === 'excluded' ? 'Hai scelto l\'altro' : st === 'locked' ? 'Bloccato' : `${TALENT_COST[level]} ★`;
    const subColor = st === 'owned' ? C.ink : st === 'open' ? C.yellow : st === 'poor' ? C.red : '#6e6585';
    const s = T(this, 0, 14, sub, { size: 13, ox: 0.5, oy: 0.5, color: subColor });
    const z = this.add.zone(0, 0, NODE_W, NODE_H).setInteractive({ useHandCursor: true });
    z.on('pointerover', () => tooltip.show(this, t.desc, x, y - NODE_H / 2 - 4));
    z.on('pointerout', () => tooltip.hide(this));
    z.on('pointerdown', () => { tooltip.hide(this); this.sel = t.id; this.draw(); });
    ct.add([g, name, s, z]);
    this.tree.add(ct);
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
    add(T(this, x0 + 78, TOP + 64, 'Vale per ogni animale di questa classe nella tua squadra.', { size: 12, color: C.dim, wrap: w - 78 }));

    // talento scelto
    const f = findTalent(cls, this.sel);
    if (!f) return;
    const { t, level } = f;
    const st = talentState(cls, t.id);
    const y0 = TOP + 106;
    const gg = add(this.add.graphics());
    gg.lineStyle(1, C.line, 1); gg.lineBetween(x0, y0 - 8, x0 + w, y0 - 8);
    add(T(this, x0, y0, t.name, { size: 22, bold: true, wrap: w }));
    add(T(this, x0, y0 + 30, `Livello ${level + 1} · ${TALENT_LEVEL_NAMES[level]} · ${TALENT_COST[level]} ★`, { size: 13, color: C.dim, wrap: w }));
    const d = add(T(this, x0, y0 + 56, t.desc, { size: 16, wrap: w, lineSpacing: 3 }));
    const need = level === TALENTS[cls].length - 1
      ? `Servono ${TALENT_NEED} talenti del livello ${level}. Di questo livello se ne sceglie uno solo.`
      : `Servono ${TALENT_NEED} talenti del livello ${level}.`;
    const msg = {
      owned: 'Già preso.',
      open: 'Puoi prenderlo.',
      poor: `Ti mancano ${TALENT_COST[level] - getMeta().stars} ★.`,
      locked: need,
      excluded: 'Hai già scelto l\'altro talento finale. Azzera l\'albero per cambiare.',
    }[st];
    const msgColor = st === 'open' || st === 'owned' ? C.green : st === 'poor' ? C.red : C.dim;
    add(T(this, x0, d.y + d.height + 12, msg, { size: 14, wrap: w, color: msgColor }));

    const buy = add(button(this, SIDE_X + SIDE_W / 2, 400, w, 40, st === 'owned' ? 'Preso' : `Prendi · ${TALENT_COST[level]} ★`, () => {
      if (buyTalent(cls, t.id)) {
        this.cameras.main.flash(160, 246, 210, 74);
        this.draw();
      }
    }, { size: 18, color: 0x3f9a4a, disabled: st !== 'open' }));
    buy.setEnabled(st === 'open');

    const spent = spentOn(cls);
    const reset = add(button(this, SIDE_X + SIDE_W / 2, 454, w, 34, 'Azzera albero (ridà le stelle)', () => {
      resetTree(cls);
      this.sel = null;
      this.draw();
    }, { size: 14, color: 0x3d3460 }));
    reset.setEnabled(spent > 0);
  }
}
