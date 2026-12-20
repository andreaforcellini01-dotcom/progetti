import { T, C, button, panel, chooseMove, chooseCharacter } from '../ui/widgets.js';
import { WEAPONS, MAX_TEAM, MAX_MOVE_LEVEL, ECONOMY } from '../data/items.js';
import { TERRAINS } from '../data/terrains.js';
import { computeStats, charName, recruitLevel } from '../core/stats.js';
import { pick, randomRecruit, wheelTerrains, clearRun } from '../core/run.js';
import { G, go, goMap } from '../state.js';

const healAll = (run, ratio) => run.team.forEach(c => { const m = computeStats(c).hp; c.hp = Math.max(1, Math.min(m, c.hp + Math.round(m * ratio))); });

// Ogni evento: testo, immagine e due scelte. effect(run) restituisce il testo del risultato.
export const EVENTS = [
  {
    id: 'riccio', title: 'Un riccio ferito', img: 'f_riccio_none',
    text: 'Sul sentiero c\'è un riccio con una zampa ferita. Ti guarda speranzoso.',
    choices: [
      { label: 'Curalo (15 Croccantini)', can: run => run.coins >= 15, effect: run => {
        run.coins -= 15;
        const teamCls = run.team.map(c => c.cls);
        const w = pick(Object.values(WEAPONS).filter(x => x.rarity === 'comune' && teamCls.includes(x.cls)));
        const ch = run.team.find(c => c.cls === w.cls && !c.weapon);
        if (ch) { ch.weapon = w.id; return `Il riccio ti regala la sua ${w.name}. La prende ${charName(ch)}.`; }
        run.coins += 40; return 'Il riccio ti indica un nascondiglio: trovi 40 Croccantini.';
      } },
      { label: 'Tira dritto', effect: () => 'Il riccio sospira. Tu prosegui.' },
    ],
  },
  {
    id: 'fungo', title: 'Un fungo luminoso', img: null,
    text: 'Un fungo enorme brilla di una luce azzurra. Profuma di cose buone. Forse.',
    choices: [
      { label: 'Mangiatelo', effect: run => {
        if (Math.random() < 0.55) { healAll(run, 0.3); return 'Delizioso! Tutta la squadra recupera il 30% degli HP.'; }
        healAll(run, -0.15); return 'Ahi. Mal di pancia per tutti: -15% HP.';
      } },
      { label: 'Lascialo stare', effect: () => 'Saggia decisione. Probabilmente.' },
    ],
  },
  {
    id: 'cucciolo', title: 'Un cucciolo smarrito', img: 'recruit',
    text: 'Un cucciolo si è perso nel bosco e ti segue a distanza.',
    choices: [
      { label: 'Portalo con te', can: run => run.team.length < MAX_TEAM, effect: (run, ev) => {
        run.team.push(ev.recruit); run.log.recruits += 1;
        return `${charName(ev.recruit)} si unisce alla squadra!`;
      } },
      { label: 'Riportalo a casa', effect: run => { run.coins += 30; return 'La famiglia ti ringrazia con 30 Croccantini.'; } },
    ],
  },
  {
    id: 'pietra', title: 'La pietra dei terreni', img: null,
    text: 'Una pietra coperta di simboli: un fiore, una foresta, un vulcano...',
    choices: [
      { label: 'Tocca la pietra', can: run => wheelTerrains(run).length > 3 && run.removedTerrains.length < ECONOMY.removeTerrainMax, effect: run => {
        const t = pick(wheelTerrains(run)); run.removedTerrains.push(t);
        return `Il simbolo "${TERRAINS[t].name}" si spegne: non uscirà più sulla ruota.`;
      } },
      { label: 'Medita', effect: run => {
        const opts = [];
        run.team.forEach(c => c.moveLevels.forEach((l, i) => { if (l < MAX_MOVE_LEVEL) opts.push([c, i]); }));
        if (!opts.length) return 'Ti senti in pace. Nient\'altro.';
        const [c, i] = pick(opts); c.moveLevels[i] += 1;
        return `${charName(c)} ha un'illuminazione: una mossa sale di livello.`;
      } },
    ],
  },
  {
    id: 'tronco', title: 'Un tronco cavo', img: null,
    text: 'Dentro un vecchio tronco luccica qualcosa.',
    choices: [
      { label: 'Infila la zampa', effect: run => {
        if (Math.random() < 0.7) { run.coins += 40; return 'Trovi 40 Croccantini!'; }
        const c = pick(run.team); const m = computeStats(c).hp; c.hp = Math.max(1, c.hp - Math.round(m * 0.2));
        return `Un ragno! ${charName(c)} perde il 20% degli HP.`;
      } },
      { label: 'Lascia perdere', effect: () => 'Meglio non rischiare.' },
    ],
  },
];

export class EventScene extends Phaser.Scene {
  constructor() { super('Event'); }
  create() {
    const run = G.run;
    run.seenEvents = run.seenEvents || [];
    const pool = EVENTS.filter(e => !run.seenEvents.includes(e.id));
    const ev = { ...(pool.length ? pick(pool) : pick(EVENTS)) };
    run.seenEvents.push(ev.id);
    if (ev.img === 'recruit') ev.recruit = randomRecruit(0.8, recruitLevel(G.run.team));

    this.cameras.main.fadeIn(250, 20, 17, 30);
    this.add.image(0, 0, 'bg_foresta').setOrigin(0).setScale(3);
    this.add.rectangle(480, 270, 960, 540, 0x14111e, 0.5);
    panel(this, 150, 60, 660, 420, { color: 0x1e1a2b, alpha: 0.96 });
    T(this, 480, 78, ev.title, { size: 30, bold: true, ox: 0.5, color: C.yellow });
    const key = ev.recruit ? `f_${ev.recruit.animal}_${ev.recruit.cls}` : ev.img;
    if (key) this.add.image(480, 250, key).setOrigin(0.5, 1).setScale(3.2);
    else this.drawProp(ev.id);
    T(this, 480, 270, ev.text, { size: 17, ox: 0.5, align: 'center', wrap: 580 });

    const layer = this.add.container(0, 0);
    ev.choices.forEach((ch, i) => {
      const ok = !ch.can || ch.can(run);
      layer.add(button(this, 330 + i * 300, 360, 270, 46, ch.label, () => {
        const result = ch.effect(run, ev);
        layer.destroy();
        T(this, 480, 340, result, { size: 18, bold: true, ox: 0.5, align: 'center', wrap: 580, color: C.green });
        button(this, 480, 430, 220, 42, 'Continua', () => goMap(this), { color: 0xc0463a });
      }, { disabled: !ok, size: 15 }));
    });
  }

  drawProp(id) {
    const g = this.add.graphics();
    if (id === 'fungo') {
      g.fillStyle(0xe8e2d0, 1); g.fillRect(468, 190, 24, 56);
      g.fillStyle(0x5fd6e8, 1); g.fillEllipse(480, 186, 120, 56);
      g.fillStyle(0xd8f6ff, 1); [[452, 176], [492, 170], [510, 190], [462, 196]].forEach(([x, y]) => g.fillCircle(x, y, 6));
      const glow = this.add.circle(480, 190, 80, 0x7fe3f0, 0.15);
      this.tweens.add({ targets: glow, alpha: 0.3, scale: 1.1, duration: 900, yoyo: true, repeat: -1 });
    } else if (id === 'pietra') {
      g.fillStyle(0x6e6e78, 1); g.fillRoundedRect(430, 140, 100, 110, 16);
      g.fillStyle(0x4b4d57, 1); g.fillRoundedRect(440, 150, 80, 90, 12);
      g.fillStyle(0x7fe3f0, 1); g.fillCircle(462, 175, 7); g.fillStyle(0x6cc04a, 1); g.fillTriangle(490, 165, 502, 185, 478, 185);
      g.fillStyle(0xff7a2a, 1); g.fillTriangle(480, 200, 494, 226, 466, 226);
    } else {
      g.fillStyle(0x6a4a30, 1); g.fillRect(380, 180, 200, 66); g.fillStyle(0x4a3222, 1); g.fillEllipse(572, 213, 30, 66);
      g.fillStyle(0x14111e, 1); g.fillEllipse(572, 213, 18, 44); g.fillStyle(0xf6d24a, 1); g.fillCircle(570, 214, 4);
    }
  }
}

export class Rest extends Phaser.Scene {
  constructor() { super('Rest'); }
  create() {
    const run = G.run;
    this.cameras.main.fadeIn(250, 20, 17, 30);
    this.add.image(0, 0, 'bg_foresta').setOrigin(0).setScale(3);
    this.add.rectangle(480, 270, 960, 540, 0x0d0a20, 0.55);
    T(this, 480, 30, 'Riposo al falò', { size: 34, bold: true, ox: 0.5, color: C.yellow, stroke: '#14111e', strokeW: 6 });
    // falò
    const g = this.add.graphics();
    g.fillStyle(0x6a4a30, 1); g.fillRect(440, 330, 80, 10); g.fillRect(452, 322, 56, 8);
    const flame = this.add.particles(480, 320, 'px', { lifespan: 700, speedY: { min: -90, max: -40 }, speedX: { min: -20, max: 20 }, scale: { start: 5, end: 0 }, tint: [0xff7a2a, 0xf6d24a, 0xe2443a], frequency: 25 });
    this.add.circle(480, 310, 120, 0xff9a4a, 0.08);
    run.team.forEach((c, i) => {
      const x = [330, 630, 250][i] ?? 300, y = [360, 360, 420][i] ?? 400;
      this.add.image(x, y, `f_${c.animal}_${c.cls}`).setOrigin(0.5, 1).setScale(2.4).setFlipX(x > 480);
    });
    const avg = Math.round(100 * run.team.reduce((s, c) => s + c.hp / computeStats(c).hp, 0) / run.team.length);
    T(this, 480, 84, `Salute media della squadra: ${avg}%`, { size: 16, ox: 0.5, color: C.dim });
    const layer = this.add.container(0, 0);
    layer.add(button(this, 330, 470, 280, 50, `Riposa: +${ECONOMY.restHeal * 100}% HP a tutti`, () => {
      healAll(run, ECONOMY.restHeal); this.done('La squadra dorme accanto al fuoco e recupera le forze.', layer);
    }, { color: 0x3f9a4a, size: 16 }));
    const canTrain = run.team.some(c => c.moveLevels.some(l => l < MAX_MOVE_LEVEL));
    layer.add(button(this, 630, 470, 280, 50, 'Allenati: potenzia una mossa', () => {
      chooseCharacter(this, run.team, 'Chi si allena?', c => c.moveLevels.some(l => l < MAX_MOVE_LEVEL), ch => {
        chooseMove(this, ch, `${charName(ch)}: quale mossa?`, i => { ch.moveLevels[i] += 1; this.done(`${charName(ch)} si allena tutta la notte.`, layer); });
      });
    }, { color: 0x6a4bd1, size: 16, disabled: !canTrain }));
  }
  done(text, layer) {
    layer.destroy();
    T(this, 480, 440, text, { size: 18, bold: true, ox: 0.5, color: C.green, stroke: '#14111e', strokeW: 4 });
    button(this, 480, 496, 220, 40, 'Continua', () => goMap(this), { color: 0xc0463a });
  }
}

export class End extends Phaser.Scene {
  constructor() { super('End'); }
  init(data) { this.result = data.result; }
  create() {
    const run = G.run;
    const win = this.result === 'win';
    clearRun();
    this.cameras.main.fadeIn(400, 20, 17, 30);
    this.add.image(0, 0, win ? 'bg_prateria' : 'bg_vulcano').setOrigin(0).setScale(3);
    this.add.rectangle(480, 270, 960, 540, 0x14111e, 0.55);
    T(this, 480, 50, win ? 'Atto 1 completato!' : 'La squadra è KO', { size: 46, bold: true, ox: 0.5, color: win ? C.yellow : C.red, stroke: '#14111e', strokeW: 8 });
    T(this, 480, 116, win ? 'Hai battuto il Tasso guerriero. Gli atti 2 e 3 arriveranno nelle prossime fasi.' : 'La run finisce qui. La prossima andrà meglio!', { size: 17, ox: 0.5, align: 'center', wrap: 760 });
    run.team.forEach((c, i) => {
      const x = 480 + (i - (run.team.length - 1) / 2) * 160;
      const s = this.add.image(x, 330, `f_${c.animal}_${c.cls}`).setOrigin(0.5, 1).setScale(3);
      if (!win) s.setAlpha(0.5).setAngle(-8);
      else this.tweens.add({ targets: s, y: 316, duration: 300, yoyo: true, repeat: -1, delay: i * 120, ease: 'Quad.easeOut' });
      T(this, x, 340, charName(c), { size: 14, ox: 0.5, bold: true });
    });
    panel(this, 300, 376, 360, 80);
    T(this, 480, 390, `Battaglie vinte: ${run.log.battles}\nCroccantini guadagnati: ${run.log.coins}   Reclute: ${run.log.recruits}`, { size: 15, ox: 0.5, align: 'center', lineSpacing: 6 });
    // pulsanti in fila, centrati: quando ci sara' l'albero dei talenti basta aggiungerlo a questa lista
    const actions = [
      ['Menu principale', () => { G.run = null; go(this, 'Title'); }, 0x3d3460],
      ['Nuova run', () => { G.run = null; go(this, 'Starter'); }, 0xc0463a],
    ];
    const bw = 220, gap = 24;
    actions.forEach(([label, fn, color], i) => {
      const x = 480 + (i - (actions.length - 1) / 2) * (bw + gap);
      button(this, x, 496, bw, 46, label, fn, { color, size: 19 });
    });
  }
}
