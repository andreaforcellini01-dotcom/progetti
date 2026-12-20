import { T, C, button, panel, tooltip, hpBar, coinLabel, modal, charDetails } from '../ui/widgets.js';
import { fighterKey, NODE_COLORS } from '../ui/textures.js';
import { TERRAINS } from '../data/terrains.js';
import { WEAPONS } from '../data/items.js';
import { computeStats, charName } from '../core/stats.js';
import { NODE_TYPES, reachableNodes, nodeById, saveRun, wheelTerrains, bossFloorOf, SIGHT } from '../core/run.js';
import { G, go } from '../state.js';

// 'prato' = stile Pokelike (prato chiaro, icone senza cerchio); 'classico' = bosco scuro con cerchi
const MAP_STYLE = 'prato';
const MAP_X0 = 330, MAP_W = 580, MAP_Y0 = 500, FLOOR_H = 62, ROWS = 8;
// La mappa scorre: in basso c'e' il piano appena fatto, sopra i prossimi. Oltre SIGHT piani c'e' la nebbia.
let BASE = 0;
const nodePos = n => ({ x: MAP_X0 + n.p * MAP_W, y: MAP_Y0 - (n.floor - BASE) * FLOOR_H });

export class MapScene extends Phaser.Scene {
  constructor() { super('Map'); }
  create() {
    const run = G.run;
    if (!run) { this.scene.start('Title'); return; }
    this.cameras.main.fadeIn(250, 20, 17, 30);
    const prato = MAP_STYLE === 'prato';
    this.add.image(0, 0, prato ? 'bg_map_prato' : 'bg_map').setOrigin(0).setScale(3);
    if (!prato) this.add.rectangle(625, 270, 640, 540, 0x14111e, 0.25);

    // ---- pannello squadra ----
    panel(this, 12, 12, 290, 516, { color: 0x1e1a2b, alpha: 0.95 });
    T(this, 28, 22, 'Atto 1 · Bosco', { size: 22, bold: true, color: C.yellow });
    const here0 = run.position ? nodeById(run, run.position) : null;
    const cur = here0 ? here0.floor : -1, bossF = bossFloorOf(run);
    T(this, 28, 52, cur < 0 ? `${bossF} piani, poi il boss in cima alla mappa.` : cur >= bossF ? 'Boss' : `Piano ${cur + 1} di ${bossF}, poi il boss.`, { size: 13, color: C.dim });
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
    button(this, 110, 504, 110, 30, 'Guida', () => { saveRun(run); go(this, 'Guide', { from: 'Map' }); }, { size: 14 });

    // ---- mappa ----
    const reach = reachableNodes(run);
    BASE = Math.max(0, Math.min(cur, bossF - ROWS + 1));
    const maxVis = cur + SIGHT;                       // ultimo piano visibile
    const inView = n => n.floor >= BASE && n.floor < BASE + ROWS;
    const seen = n => inView(n) && n.floor <= maxVis;
    const g = this.add.graphics();
    for (const [a, b] of run.map.edges) {
      const na = nodeById(run, a), nb = nodeById(run, b);
      if (!seen(na) || !seen(nb)) continue;
      const pa = nodePos(na), pb = nodePos(nb);
      const walked = run.visited.includes(a) && run.visited.includes(b);
      const next = a === run.position && reach.includes(b);
      if (prato) {
        // percorso fatto: linea piena scura; prossime scelte: linea chiara; il resto: puntini
        if (walked || next) {
          g.lineStyle(3, walked ? 0x1e2a30 : 0xffffff, walked ? 0.85 : 0.9); g.lineBetween(pa.x, pa.y, pb.x, pb.y);
        } else {
          g.fillStyle(0x1e3a30, 0.6);
          const len = Math.hypot(pb.x - pa.x, pb.y - pa.y), n = Math.floor(len / 9);
          for (let i = 1; i < n; i++) g.fillRect(pa.x + (pb.x - pa.x) * i / n - 1, pa.y + (pb.y - pa.y) * i / n - 1, 3, 3);
        }
        continue;
      }
      g.lineStyle(next ? 4 : 3, walked ? 0xf6d24a : next ? 0xfff6e8 : 0x0d0a14, walked || next ? 0.95 : 0.45);
      const steps = 10;
      for (let i = 0; i < steps; i += 2) {
        const t0 = i / steps, t1 = (i + 1) / steps;
        g.lineBetween(pa.x + (pb.x - pa.x) * t0, pa.y + (pb.y - pa.y) * t0, pa.x + (pb.x - pa.x) * t1, pa.y + (pb.y - pa.y) * t1);
      }
    }
    for (const n of run.map.nodes) {
      if (!seen(n)) continue;
      const { x, y } = nodePos(n);
      const isReach = reach.includes(n.id), visited = run.visited.includes(n.id), here = n.id === run.position;
      const r = n.type === 'boss' ? 26 : 18;
      const ct = this.add.container(x, y).setDepth(here ? 5 : 0);
      const dim = visited && !here;
      if (prato) {
        // icone appoggiate sul prato, con ombra; le tappe raggiungibili brillano, quelle fatte si scuriscono
        const ng = this.add.graphics();
        if (isReach) { ng.fillStyle(0xfff2a0, 0.55); ng.fillCircle(0, 0, r + 4); ng.fillStyle(0xffffff, 0.35); ng.fillCircle(0, 0, r - 2); }
        ng.fillStyle(0x1e3a2a, 0.3); ng.fillEllipse(0, r - 3, r * 1.7, 8);
        if (here) { ng.lineStyle(3, 0xf6d24a, 1); ng.strokeEllipse(0, r - 3, r * 2.2, 12); }
        const icon = this.add.image(0, -2, `g_${n.type}`).setScale(n.type === 'boss' ? 3 : 2.3);
        if (dim) icon.setTint(0x6a6a78);
        ct.add([ng, icon]);
        if (isReach) this.tweens.add({ targets: ng, alpha: 0.5, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      } else {
      const ng = this.add.graphics();
      ng.fillStyle(0x0d0a14, 0.5); ng.fillCircle(2, 3, r);
      ng.fillStyle(NODE_COLORS[n.type], dim ? 0.45 : 1); ng.fillCircle(0, 0, r);
      ng.lineStyle(3, here ? 0xf6d24a : isReach ? 0xfff6e8 : 0x14111e, 1); ng.strokeCircle(0, 0, r);
      const icon = this.add.image(0, 0, `g_${n.type}`).setScale(n.type === 'boss' ? 2.6 : 2).setAlpha(dim ? 0.6 : 1);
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
    if (maxVis < bossF) this.fog(MAP_Y0 - (maxVis + 1 - BASE) * FLOOR_H + FLOOR_H / 2, bossF - maxVis - 1);
    T(this, MAP_X0 + MAP_W / 2, 18, reach.length ? 'Scegli la prossima tappa' : '', { size: 16, ox: 0.5, bold: true, stroke: '#14111e', strokeW: 4 }).setDepth(30);
  }

  // Nebbia sopra i piani che non si vedono ancora. bottom = dove finisce, hidden = piani nascosti.
  fog(bottom, hidden) {
    const g = this.add.graphics().setDepth(20);
    const x0 = MAP_X0 - 24, x1 = 960;
    g.fillStyle(0xeef3f0, 0.9); g.fillRect(x0, 0, x1 - x0, bottom - 18);
    // bordo morbido fatto di nuvolette pixel
    let seed = 7; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    for (let x = x0; x < x1; x += 22) {
      const r = 16 + rnd() * 14;
      g.fillStyle(0xeef3f0, 0.9); g.fillCircle(x + rnd() * 10, bottom - 18 + rnd() * 6, r);
      g.fillStyle(0xffffff, 0.5); g.fillCircle(x + rnd() * 10, bottom - 26 + rnd() * 6, r * 0.6);
    }
    for (let i = 0; i < 40; i++) { g.fillStyle(0xd8e2dc, 0.6); g.fillRect(x0 + rnd() * (x1 - x0), rnd() * (bottom - 40), 18 + rnd() * 40, 4); }
    const mid = Math.max(60, (bottom - 18) / 2);
    T(this, MAP_X0 + MAP_W / 2, mid - 12, 'Nebbia', { size: 22, bold: true, ox: 0.5, oy: 0.5, color: '#8a98a0' }).setDepth(21);
    const more = hidden === 0 ? 'oltre la nebbia c\'è il boss' : `ancora ${hidden} ${hidden === 1 ? 'piano nascosto' : 'piani nascosti'}, poi il boss`;
    T(this, MAP_X0 + MAP_W / 2, mid + 14, more, { size: 14, ox: 0.5, oy: 0.5, color: '#8a98a0' }).setDepth(21);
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
