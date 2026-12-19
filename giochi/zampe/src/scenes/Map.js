import { T, C, button, panel, tooltip, hpBar, coinLabel, modal, charDetails } from '../ui/widgets.js';
import { fighterKey, NODE_COLORS } from '../ui/textures.js';
import { TERRAINS } from '../data/terrains.js';
import { WEAPONS } from '../data/items.js';
import { computeStats, charName } from '../core/stats.js';
import { NODE_TYPES, reachableNodes, nodeById, saveRun, wheelTerrains, BOSS_FLOOR } from '../core/run.js';
import { G, go } from '../state.js';

// aspetto della mappa: sfondo (pergamena, giorno, notte, classico) e icone (medaglioni, stemmi, adesivi)
const mapLook = () => ({ bg: 'classico', icons: 'classiche', ...(window.zampeMapLook || {}) });
const EDGE_INK = {
  classico: { idle: 0x0d0a14, idleA: 0.45 }, pergamena: { idle: 0x5a3a22, idleA: 0.7 },
  giorno: { idle: 0x2a3a1e, idleA: 0.55 }, notte: { idle: 0xcfd8ff, idleA: 0.3 },
};
const MAP_X0 = 330, MAP_W = 580, MAP_Y0 = 500, FLOOR_H = 62;
const nodePos = n => ({ x: MAP_X0 + n.p * MAP_W, y: MAP_Y0 - n.floor * FLOOR_H });

export class MapScene extends Phaser.Scene {
  constructor() { super('Map'); }
  create() {
    const run = G.run;
    if (!run) { this.scene.start('Title'); return; }
    this.cameras.main.fadeIn(250, 20, 17, 30);
    const look = mapLook();
    this.add.image(0, 0, look.bg === 'classico' ? 'bg_map' : `bg_map_${look.bg}`).setOrigin(0).setScale(3);
    if (look.bg === 'classico') this.add.rectangle(625, 270, 640, 540, 0x14111e, 0.25);
    if (look.bg === 'notte') this.add.particles(0, 0, 'px', { x: { min: 320, max: 960 }, y: { min: 0, max: 540 }, lifespan: 2600, speedX: { min: -8, max: 8 }, speedY: { min: -8, max: 8 }, tint: [0xf6e27a, 0xd8f07a], scale: { start: 1.5, end: 0 }, alpha: { start: 1, end: 0 }, frequency: 180 });
    const ink = EDGE_INK[look.bg] || EDGE_INK.classico;

    // ---- pannello squadra ----
    panel(this, 12, 12, 290, 516, { color: 0x1e1a2b, alpha: 0.95 });
    T(this, 28, 22, 'Atto 1 · Bosco', { size: 22, bold: true, color: C.yellow });
    T(this, 28, 52, 'Raggiungi il boss in cima alla mappa.', { size: 13, color: C.dim });
    coinLabel(this, 28, 86, run.coins);
    T(this, 120, 86, 'Croccantini', { size: 14, color: C.dim, oy: 0.5 });

    T(this, 28, 112, `Squadra (${run.team.length}/3)`, { size: 16, bold: true });
    run.team.forEach((ch, i) => {
      const y = 140 + i * 92;
      const st = computeStats(ch);
      const g = this.add.graphics();
      g.fillStyle(0x2a2440, 1); g.fillRoundedRect(24, y, 266, 84, 6);
      this.add.image(62, y + 80, fighterKey(ch.animal, ch.cls)).setOrigin(0.5, 1).setScale(1.6);
      T(this, 104, y + 8, charName(ch), { size: 14, bold: true });
      const bar = hpBar(this, 86, 8); bar.setPosition(200, y + 32); bar.set(ch.hp / st.hp);
      T(this, 248, y + 28, `${ch.hp}/${st.hp}`, { size: 12, color: C.dim });
      T(this, 104, y + 27, `Liv. ${ch.level || 1}`, { size: 12, bold: true, color: C.yellow });
      T(this, 104, y + 46, ch.weapon ? WEAPONS[ch.weapon].name : 'Nessuna arma', { size: 12, color: ch.weapon ? C.yellow : '#6e6585' });
      T(this, 104, y + 62, `Mosse liv. ${ch.moveLevels.join(' · ')}`, { size: 12, color: C.dim });
      const z = this.add.zone(157, y + 42, 266, 84).setInteractive({ useHandCursor: true });
      z.on('pointerdown', () => this.showDetails(ch));
    });

    const wt = wheelTerrains(run).map(t => TERRAINS[t].name);
    T(this, 28, 420, 'Terreni nella ruota', { size: 15, bold: true });
    T(this, 28, 442, wt.join(', '), { size: 13, color: C.dim, wrap: 260 });
    if (run.removedTerrains.length) T(this, 28, 478, `Tolti: ${run.removedTerrains.map(t => TERRAINS[t].name).join(', ')}`, { size: 12, color: '#8a809e', wrap: 260 });
    button(this, 230, 504, 110, 30, 'Menu', () => { saveRun(run); go(this, 'Title'); }, { size: 14 });

    // ---- mappa ----
    const reach = reachableNodes(run);
    const g = this.add.graphics();
    for (const [a, b] of run.map.edges) {
      const na = nodeById(run, a), nb = nodeById(run, b);
      const pa = nodePos(na), pb = nodePos(nb);
      const walked = run.visited.includes(a) && run.visited.includes(b);
      const next = a === run.position && reach.includes(b);
      g.lineStyle(next ? 4 : 3, walked ? (look.bg === 'pergamena' ? 0xa8321e : 0xf6d24a) : next ? (look.bg === 'pergamena' ? 0x2a1a10 : 0xfff6e8) : ink.idle, walked || next ? 0.95 : ink.idleA);
      const steps = 10;
      for (let i = 0; i < steps; i += 2) {
        const t0 = i / steps, t1 = (i + 1) / steps;
        g.lineBetween(pa.x + (pb.x - pa.x) * t0, pa.y + (pb.y - pa.y) * t0, pa.x + (pb.x - pa.x) * t1, pa.y + (pb.y - pa.y) * t1);
      }
    }
    for (const n of run.map.nodes) {
      const { x, y } = nodePos(n);
      const isReach = reach.includes(n.id), visited = run.visited.includes(n.id), here = n.id === run.position;
      const r = n.type === 'boss' ? 26 : 18;
      const ct = this.add.container(x, y).setDepth(here ? 5 : 0);
      const dim = visited && !here;
      if (look.icons === 'stemmi') {
        const sh = this.add.image(0, 2, `shield_${n.type}`).setScale(n.type === 'boss' ? 2.6 : 2).setAlpha(dim ? 0.55 : 1);
        const ring = this.add.graphics();
        if (here || isReach) { ring.lineStyle(3, here ? 0xf6d24a : 0xfff6e8, 1); ring.strokeEllipse(0, r + 6, r * 2.2, 10); }
        const icon = this.add.image(0, n.type === 'boss' ? -2 : -1, `g_${n.type}`).setScale(n.type === 'boss' ? 2.2 : 1.7).setAlpha(dim ? 0.6 : 1);
        ct.add([ring, sh, icon]);
      } else if (look.icons === 'adesivi') {
        const ring = this.add.graphics();
        ring.fillStyle(0x0d0a14, 0.25); ring.fillEllipse(0, r - 2, r * 2, 9);
        if (here || isReach) { ring.lineStyle(3, here ? 0xf6d24a : 0xfff6e8, 1); ring.strokeEllipse(0, r - 2, r * 2.4, 12); }
        const icon = this.add.image(0, 0, `gs_${n.type}`).setScale(n.type === 'boss' ? 3 : 2.2).setAlpha(dim ? 0.5 : 1);
        ct.add([ring, icon]);
      } else {
        const ng = this.add.graphics();
        ng.fillStyle(0x0d0a14, 0.5); ng.fillCircle(2, 3, r);
        ng.fillStyle(NODE_COLORS[n.type], dim ? 0.45 : 1); ng.fillCircle(0, 0, r);
        ng.lineStyle(3, here ? 0xf6d24a : isReach ? 0xfff6e8 : 0x14111e, 1); ng.strokeCircle(0, 0, r);
        const key = look.icons === 'medaglioni' ? `g_${n.type}` : `i_${n.type}`;
        const sc = look.icons === 'medaglioni' ? (n.type === 'boss' ? 2.6 : 2) : (n.type === 'boss' ? 3 : 2);
        const icon = this.add.image(0, 0, key).setScale(sc).setAlpha(dim ? 0.6 : 1);
        ct.add([ng, icon]);
      }
      if (here) {
        const mk = this.add.image(0, -r - 18, fighterKey(run.team[0].animal, run.team[0].cls)).setOrigin(0.5, 1).setScale(0.9);
        ct.add(mk);
        this.tweens.add({ targets: mk, y: -r - 22, duration: 500, yoyo: true, repeat: -1 });
      }
      if (isReach) {
        this.tweens.add({ targets: ct, scale: 1.12, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      }
      const z = this.add.zone(x, y, r * 2 + 8, r * 2 + 8).setInteractive({ useHandCursor: isReach });
      const label = NODE_TYPES[n.type];
      z.on('pointerover', () => tooltip.show(this, `${label.name}\n${label.desc}${isReach ? '\nClicca per andare' : ''}`, x, y - r - 4));
      z.on('pointerout', () => tooltip.hide(this));
      z.on('pointerdown', () => { if (isReach) this.enter(n); });
    }
    T(this, MAP_X0 + MAP_W / 2, 18, reach.length ? 'Scegli la prossima tappa' : '', { size: 16, ox: 0.5, bold: true, stroke: '#14111e', strokeW: 4 });
  }

  enter(node) {
    const run = G.run;
    run.position = node.id;
    run.visited.push(node.id);
    saveRun(run);
    tooltip.hide(this);
    const scene = { battaglia: 'Battle', domatore: 'Battle', boss: 'Battle', shop: 'Shop', evento: 'Event', riposo: 'Rest' }[node.type];
    go(this, scene, { nodeId: node.id });
  }

  showDetails(ch) {
    const m = modal(this, 640, 360, charName(ch));
    m.ct.add(this.add.image(m.x + 90, m.y + 220, fighterKey(ch.animal, ch.cls)).setOrigin(0.5, 1).setScale(3));
    m.ct.add(T(this, m.x + 180, m.y + 56, charDetails(ch), { size: 13, wrap: 440, lineSpacing: 4 }));
    m.ct.add(button(this, 480, m.y + m.h - 28, 140, 34, 'Chiudi', () => m.close()));
  }
}
