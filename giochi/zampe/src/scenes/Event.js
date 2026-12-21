import { T, C, button, panel, chooseMove, chooseCharacter, modal } from '../ui/widgets.js';
import { WEAPONS, MAX_TEAM, MAX_MOVE_LEVEL, ECONOMY } from '../data/items.js';
import { TERRAINS } from '../data/terrains.js';
import { computeStats, charName, recruitLevel, gainXp, makeCharacter } from '../core/stats.js';
import { CLASSES, CLASS_IDS } from '../data/classes.js';
import { RECRUITABLE } from '../data/animals.js';
import { pick, randomRecruit, wheelTerrains, clearRun, nodeById, depthOf, saveRun, bossFloorOf } from '../core/run.js';
import { starsForRun, awardStars, getMeta } from '../core/meta.js';
import { G, go, goMap } from '../state.js';

const healAll = (run, ratio) => run.team.forEach(c => { const m = computeStats(c).hp; c.hp = Math.max(1, Math.min(m, c.hp + Math.round(m * ratio))); });


// --- aiuti per gli eventi che chiedono una scelta in piu' (restituiscono una Promise) ---
// Sceglie un compagno; null se si annulla.
const askChar = (scene, run, title, filter) => new Promise(res =>
  chooseCharacter(scene, run.team, title, filter, ch => res(ch), { onCancel: () => res(null) }));
// Finestra con una lista di pulsanti; restituisce l'indice scelto o null.
function askList(scene, title, labels) {
  return new Promise(res => {
    const h = 110 + labels.length * 50;
    const m = modal(scene, 460, h, title);
    labels.forEach((l, i) => m.ct.add(button(scene, 480, m.y + 74 + i * 50, 380, 40, l, () => { m.close(); res(i); }, { size: 15 })));
    m.ct.add(button(scene, 480, m.y + m.h - 26, 140, 32, 'Annulla', () => { m.close(); res(null); }, { size: 14 }));
  });
}
const depthHere = run => { const n = run.position && nodeById(run, run.position); return n ? depthOf(run, n.floor) : 0; };
const hurt = (c, ratio) => { const m = computeStats(c).hp; c.hp = Math.max(1, c.hp - Math.round(m * ratio)); };

// Ogni evento: testo, immagine e due scelte. effect(run, ev, scene) restituisce il testo del risultato,
// oppure una Promise (per le scelte con una finestra in piu'); null = annullato, si torna alle due scelte.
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
  {
    id: 'stagno', title: 'Lo stagno limpido', img: null,
    text: 'Uno stagno d\'acqua limpidissima. Si vedono pesci argentati e qualcosa che luccica sul fondo.',
    choices: [
      { label: 'Riposati sulla riva', effect: run => { healAll(run, 0.2); return 'Un po\' di pace: tutta la squadra recupera il 20% degli HP.'; } },
      { label: 'Prova a pescare', effect: run => {
        if (Math.random() < 0.5) { run.coins += 50; return 'Abbocca qualcosa di pesante: un sacchetto con 50 Croccantini!'; }
        return 'Solo alghe e uno stivale. Niente da fare.';
      } },
    ],
  },
  {
    id: 'maestro', title: 'Il vecchio maestro', img: null,
    text: 'Una tartaruga anzianissima medita sotto un albero. "Posso insegnarvi qualcosa", dice piano.',
    choices: [
      { label: 'Allenamento duro', can: run => run.team.some(c => c.moveLevels.some(l => l < MAX_MOVE_LEVEL)), effect: async (run, ev, scene) => {
        const c = await askChar(scene, run, 'Chi si allena?', c => c.moveLevels.some(l => l < MAX_MOVE_LEVEL));
        if (!c) return null;
        const i = await new Promise(res => chooseMove(scene, c, `Quale mossa allena ${charName(c)}?`, res, { onCancel: () => res(null) }));
        if (i == null) return null;
        c.moveLevels[i] += 1; hurt(c, 0.25);
        return `${charName(c)} è stremato (-25% HP), ma ${CLASSES[c.cls].moves[i].name} sale al livello ${c.moveLevels[i]}.`;
      } },
      { label: 'Ascolta le sue storie', effect: run => {
        const xp = Math.round(12 + 4 * depthHere(run));
        const up = run.team.filter(c => { const r = gainXp(c, xp); return r.to > r.from; });
        return `Storie antiche e sagge: +${xp} PE a tutta la squadra.${up.length ? `\n${up.map(charName).join(', ')} ${up.length > 1 ? 'salgono' : 'sale'} di livello!` : ''}`;
      } },
    ],
  },
  {
    id: 'scommessa', title: 'La scommessa del procione', img: 'f_procione_none',
    text: 'Un procione con un cappello buffo agita tre gusci di noce. "Indovina dov\'è la ghianda e raddoppi!"',
    choices: [
      { label: 'Punta 30 Croccantini', can: run => run.coins >= 30, effect: run => {
        if (Math.random() < 0.5) { run.coins += 30; return 'Indovinato! Il procione ti paga 30 Croccantini, un po\' scocciato.'; }
        run.coins -= 30; return 'Sotto il guscio non c\'è niente. Il procione sparisce con i tuoi 30 Croccantini.';
      } },
      { label: 'No, grazie', effect: () => 'Il procione alza le spalle e cerca un altro pollo.' },
    ],
  },
  {
    id: 'fabbro', title: 'Il fabbro talpa', img: null,
    text: 'Da una buca spunta una talpa con un martello. "Lavoro armi. Le miglioro o le compro, decidi tu."',
    choices: [
      { label: 'Migliora un\'arma comune (40)', can: run => run.coins >= 40 && run.team.some(c => c.weapon && WEAPONS[c.weapon].rarity === 'comune'), effect: async (run, ev, scene) => {
        const c = await askChar(scene, run, 'Di chi è l\'arma da migliorare?', c => c.weapon && WEAPONS[c.weapon].rarity === 'comune');
        if (!c) return null;
        const rare = Object.values(WEAPONS).find(w => w.cls === c.cls && w.rarity === 'rara');
        if (!rare) return null;
        run.coins -= 40; const old = WEAPONS[c.weapon].name; c.weapon = rare.id;
        return `Tin tin tin! ${old} diventa ${rare.name}.`;
      } },
      { label: 'Vendi un\'arma (+60)', can: run => run.team.some(c => c.weapon), effect: async (run, ev, scene) => {
        const c = await askChar(scene, run, 'Quale arma vendi?', c => !!c.weapon);
        if (!c) return null;
        const old = WEAPONS[c.weapon].name; c.weapon = null; run.coins += 60;
        return `La talpa si porta via ${old} e ti dà 60 Croccantini.`;
      } },
    ],
  },
  {
    id: 'tempesta', title: 'La tempesta', img: null,
    text: 'Il cielo diventa nero e comincia a diluviare. Poco più avanti c\'è una grotta asciutta.',
    choices: [
      { label: 'Prosegui sotto la pioggia', effect: run => { healAll(run, -0.1); run.coins += 40; return 'Fradici (-10% HP a tutti), ma nel fango trovate 40 Croccantini.'; } },
      { label: 'Riparati nella grotta', effect: () => 'Aspettate che passi. Niente di male, niente di buono.' },
    ],
  },
  {
    id: 'santuario', title: 'Il santuario dei terreni', img: null,
    text: 'Un piccolo altare con otto incavi, uno per ogni terreno. Alcuni sono vuoti.',
    choices: [
      { label: 'Rimetti un terreno sulla ruota', can: run => run.removedTerrains.length > 0, effect: async (run, ev, scene) => {
        const i = await askList(scene, 'Quale terreno torna sulla ruota?', run.removedTerrains.map(t => TERRAINS[t].name));
        if (i == null) return null;
        const [t] = run.removedTerrains.splice(i, 1);
        return `Il simbolo "${TERRAINS[t].name}" si riaccende: può di nuovo uscire sulla ruota.`;
      } },
      { label: 'Scegli un terreno da togliere (50)', can: run => run.coins >= 50 && wheelTerrains(run).length > 3 && run.removedTerrains.length < ECONOMY.removeTerrainMax, effect: async (run, ev, scene) => {
        const opts = wheelTerrains(run);
        const i = await askList(scene, 'Quale terreno togli dalla ruota?', opts.map(t => TERRAINS[t].name));
        if (i == null) return null;
        run.coins -= 50; run.removedTerrains.push(opts[i]);
        return `Il simbolo "${TERRAINS[opts[i]].name}" si spegne: non uscirà più sulla ruota.`;
      } },
    ],
  },
  {
    id: 'specchio', title: 'Lo specchio d\'acqua', img: null,
    text: 'Una pozza perfettamente immobile. Chi ci si specchia vede se stesso... con un altro mestiere.',
    choices: [
      { label: 'Specchiati', effect: async (run, ev, scene) => {
        const c = await askChar(scene, run, 'Chi si specchia?', null);
        if (!c) return null;
        const opts = Phaser.Utils.Array.Shuffle(CLASS_IDS.filter(k => k !== c.cls)).slice(0, 2);
        const i = await askList(scene, `${charName(c)} diventa...`, opts.map(k => `${CLASSES[k].name}: ${CLASSES[k].role}`));
        if (i == null) return null;
        const ratio = c.hp / computeStats(c).hp;
        const oldName = charName(c);
        c.cls = opts[i]; c.moveLevels = [1, 1, 1];
        let extra = '';
        if (c.weapon && WEAPONS[c.weapon].cls !== c.cls) { extra = ` La sua ${WEAPONS[c.weapon].name} non serve più: la vendi per 30 Croccantini.`; c.weapon = null; run.coins += 30; }
        c.hp = Math.max(1, Math.round(computeStats(c).hp * ratio));
        return `${oldName} ora è ${charName(c)}! Le mosse ripartono dal livello 1.${extra}`;
      } },
      { label: 'Guarda e vai avanti', effect: () => 'Un bel riflesso. Meglio restare come siete.' },
    ],
  },
  {
    id: 'bacche', title: 'Le bacche misteriose', img: null,
    text: 'Un cespuglio pieno di bacche: metà rosse, metà blu. Hanno entrambe un profumo invitante.',
    choices: [
      { label: 'Mangia le rosse', effect: run => { healAll(run, 0.3); return 'Dolcissime: tutta la squadra recupera il 30% degli HP.'; } },
      { label: 'Mangia le blu', effect: run => { run.nextBattle = { charge: 50 }; return 'Un formicolio di energia! Nella prossima battaglia la squadra parte con l\'ultimate già carica a metà.'; } },
    ],
  },
  {
    id: 'nido', title: 'Il nido abbandonato', img: null,
    text: 'In un nido senza genitori c\'è un uovo tiepido, a pallini colorati.',
    choices: [
      { label: 'Prendi l\'uovo', can: run => !run.egg, effect: run => { run.egg = { battles: 2 }; return 'Lo avvolgi con cura. Dopo due battaglie vinte dovrebbe schiudersi...'; } },
      { label: 'Lascialo dov\'è', effect: () => 'Magari i genitori torneranno.' },
    ],
  },
  {
    id: 'sfida', title: 'Lo sfidante solitario', img: 'challenger',
    text: 'Un guerriero errante ti sbarra la strada. "Uno contro tutti voi. Se vincete, la mia arma migliore è vostra."',
    choices: [
      { label: 'Accetta la sfida', effect: (run, ev, scene) => { run.duel = ev.challenger; saveRun(run); scene.duel = true; return 'Che la sfida abbia inizio!'; } },
      { label: 'Rifiuta e prosegui', effect: () => 'Lo sfidante sbuffa e se ne va a cercare avversari più coraggiosi.' },
    ],
  },
];

export class EventScene extends Phaser.Scene {
  constructor() { super('Event'); }
  create() {
    const run = G.run;
    this.duel = false; // la scena viene riusata: azzera la sfida dell'evento precedente
    run.duel = null;
    run.seenEvents = run.seenEvents || [];
    const pool = EVENTS.filter(e => !run.seenEvents.includes(e.id));
    const ev = { ...(pool.length ? pick(pool) : pick(EVENTS)) };
    run.seenEvents.push(ev.id);
    if (ev.img === 'recruit') ev.recruit = randomRecruit(0.8, recruitLevel(G.run.team));
    if (ev.img === 'challenger') {
      // un'élite da sola, piu' forte se la tua squadra e' numerosa
      const cls = pick(CLASS_IDS);
      const common = Object.values(WEAPONS).filter(w => w.cls === cls && w.rarity === 'comune');
      const scale = 0.72 + 0.04 * depthHere(run) + 0.22 * (run.team.length - 1);
      ev.recruit = ev.challenger = makeCharacter(pick(RECRUITABLE), cls, { scale, weapon: pick(common).id, title: 'élite' });
    }

    this.cameras.main.fadeIn(250, 20, 17, 30);
    this.add.image(0, 0, 'bg_foresta').setOrigin(0).setScale(3);
    this.add.rectangle(480, 270, 960, 540, 0x14111e, 0.5);
    panel(this, 150, 60, 660, 420, { color: 0x1e1a2b, alpha: 0.96 });
    T(this, 480, 78, ev.title, { size: 30, bold: true, ox: 0.5, color: C.yellow });
    const key = ev.recruit ? `f_${ev.recruit.animal}_${ev.recruit.cls}` : ev.img;
    if (key) this.add.image(480, 250, key).setOrigin(0.5, 1).setScale(3.2);
    else this.drawProp(ev.id);
    T(this, 480, 270, ev.text, { size: 17, ox: 0.5, align: 'center', wrap: 580 });

    this.showChoices(run, ev);
  }

  showChoices(run, ev) {
    const layer = this.add.container(0, 0);
    let busy = false;
    ev.choices.forEach((ch, i) => {
      const ok = !ch.can || ch.can(run);
      layer.add(button(this, 330 + i * 300, 360, 270, 46, ch.label, async () => {
        if (busy) return;
        busy = true; layer.setVisible(false);
        const result = await ch.effect(run, ev, this);
        if (result == null) { layer.destroy(); this.showChoices(run, ev); return; } // annullato: si torna alle scelte
        layer.destroy();
        saveRun(run);
        T(this, 480, 340, result, { size: 18, bold: true, ox: 0.5, align: 'center', wrap: 580, color: C.green });
        if (this.duel) button(this, 480, 430, 220, 42, 'Combatti!', () => go(this, 'Battle', { nodeId: run.position, duel: true }), { color: 0xc0463a });
        else button(this, 480, 430, 220, 42, 'Continua', () => goMap(this), { color: 0xc0463a });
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
    } else if (id === 'stagno' || id === 'specchio') {
      g.fillStyle(0x4a7a3a, 1); g.fillEllipse(480, 214, 250, 70);
      g.fillStyle(id === 'specchio' ? 0xbfe6f0 : 0x4f8fd8, 1); g.fillEllipse(480, 212, 220, 54);
      g.fillStyle(0xffffff, 0.5); g.fillEllipse(440, 204, 60, 8); g.fillEllipse(520, 220, 40, 6);
      if (id === 'stagno') { g.fillStyle(0xc0c8d0, 1); g.fillEllipse(470, 216, 16, 6); g.fillEllipse(506, 206, 12, 5); }
      else { const sh = this.add.ellipse(480, 212, 220, 54, 0xffffff, 0.15); this.tweens.add({ targets: sh, alpha: 0.4, duration: 1100, yoyo: true, repeat: -1 }); }
    } else if (id === 'maestro') {
      g.fillStyle(0x6a8a4a, 1); g.fillEllipse(480, 220, 130, 60);          // guscio
      g.fillStyle(0x4f6a35, 1); [[456, 210], [490, 204], [506, 226], [468, 232]].forEach(([x, y]) => g.fillCircle(x, y, 10));
      g.fillStyle(0xb8a878, 1); g.fillCircle(558, 214, 16); g.fillRect(420, 236, 16, 12); g.fillRect(526, 236, 16, 12);
      g.fillStyle(0xf2f2f2, 1); g.fillTriangle(560, 224, 572, 224, 566, 244);  // barba
      g.fillStyle(0x14111e, 1); g.fillRect(562, 208, 3, 3);
    } else if (id === 'fabbro') {
      g.fillStyle(0x4a3a2a, 1); g.fillEllipse(480, 240, 200, 26);
      g.fillStyle(0x5a5a66, 1); g.fillRect(500, 200, 90, 18); g.fillRect(520, 218, 50, 24);        // incudine
      g.fillStyle(0x6a5a5a, 1); g.fillCircle(440, 210, 26);                                       // talpa
      g.fillStyle(0xf0a0a8, 1); g.fillCircle(460, 214, 6);
      g.fillStyle(0x8a6a3a, 1); g.fillRect(462, 170, 6, 40); g.fillStyle(0x9a9aa8, 1); g.fillRect(452, 164, 26, 12);
    } else if (id === 'tempesta') {
      g.fillStyle(0x4b4d5a, 1); [[430, 170, 40], [480, 160, 50], [535, 172, 38]].forEach(([x, y, r]) => g.fillCircle(x, y, r));
      g.fillStyle(0x7fa8d8, 1); for (let i = 0; i < 14; i++) g.fillRect(410 + i * 11, 210 + (i % 3) * 10, 3, 14);
      g.fillStyle(0xf6d24a, 1); g.fillTriangle(492, 196, 476, 228, 496, 220); g.fillTriangle(496, 220, 486, 250, 506, 214);
    } else if (id === 'santuario') {
      g.fillStyle(0x8a8a96, 1); g.fillRect(400, 160, 160, 20); g.fillRect(410, 180, 20, 66); g.fillRect(530, 180, 20, 66);
      g.fillStyle(0x6e6e78, 1); g.fillRect(440, 200, 80, 46);
      [0x3d8a3a, 0xe0a040, 0x9ab8d8, 0xc8402a, 0x8cc040, 0xe07aa8, 0x8a8070, 0x6a6a8a].forEach((c, i) => { g.fillStyle(c, 1); g.fillCircle(450 + (i % 4) * 20, 212 + Math.floor(i / 4) * 20, 6); });
    } else if (id === 'bacche') {
      g.fillStyle(0x3d6b33, 1); [[440, 210, 40], [490, 196, 46], [536, 214, 36]].forEach(([x, y, r]) => g.fillCircle(x, y, r));
      for (let i = 0; i < 16; i++) { g.fillStyle(i % 2 ? 0xe2443a : 0x4f6fd8, 1); g.fillCircle(420 + (i * 37) % 140, 180 + (i * 23) % 60, 6); }
    } else if (id === 'nido') {
      g.fillStyle(0x8a6a3a, 1); g.fillEllipse(480, 230, 150, 40); g.fillStyle(0x6a4a2a, 1); g.fillEllipse(480, 222, 120, 26);
      g.fillStyle(0xf6efe0, 1); g.fillEllipse(480, 204, 44, 56);
      g.fillStyle(0x7fd65a, 1); g.fillCircle(470, 196, 5); g.fillStyle(0xe07aa8, 1); g.fillCircle(490, 210, 5); g.fillStyle(0x4f8fd8, 1); g.fillCircle(478, 220, 4);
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
    panel(this, 140, 370, 330, 96);
    T(this, 305, 384, `Battaglie vinte: ${run.log.battles}\nÉlite battute: ${run.log.elites || 0}   Reclute: ${run.log.recruits}\nCroccantini guadagnati: ${run.log.coins}`, { size: 15, ox: 0.5, align: 'center', lineSpacing: 5 });
    // Stelle per l'albero dei talenti (una volta sola per run)
    const here = run.position ? nodeById(run, run.position) : null;
    const completed = win ? bossFloorOf(run) : here ? here.floor : 0;
    const stars = starsForRun({ completed, elites: run.log.elites || 0, win });
    if (!run.starsGiven) { run.starsGiven = stars.total; awardStars(stars.total, win); }
    panel(this, 490, 370, 330, 96, { line: C.yellowN });
    T(this, 655, 380, `Stelle guadagnate: +${stars.total} ★`, { size: 19, bold: true, ox: 0.5, color: C.yellow });
    T(this, 655, 408, (stars.parts.length ? stars.parts.map(p => `${p[0]}: ${p[1]}`).join(' · ') : 'Nessuna: prova ad andare più lontano') + `\nOra hai ${getMeta().stars} ★ da spendere.`,
      { size: 13, ox: 0.5, align: 'center', wrap: 310, lineSpacing: 2 });
    // pulsanti in fila, centrati
    const actions = [
      ['Menu principale', () => { G.run = null; go(this, 'Title'); }, 0x3d3460],
      ['Albero dei talenti', () => go(this, 'Talents', { from: 'End', cls: run.team[0] && run.team[0].cls }), 0xb8892a],
      ['Nuova run', () => { G.run = null; go(this, 'Starter'); }, 0xc0463a],
    ];
    const bw = 220, gap = 24;
    actions.forEach(([label, fn, color], i) => {
      const x = 480 + (i - (actions.length - 1) / 2) * (bw + gap);
      button(this, x, 496, bw, 46, label, fn, { color, size: 19 });
    });
  }
}
