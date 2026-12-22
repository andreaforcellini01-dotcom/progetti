// Guida: spiega regole, classi, animali e terreni.
// I testi di classi, animali e terreni si leggono dai file in data/, cosi' la guida resta aggiornata da sola.
import { T, C, button, panel } from '../ui/widgets.js';
import { fighterKey } from '../ui/textures.js';
import { ANIMALS, RECRUITABLE } from '../data/animals.js';
import { CLASSES, CLASS_IDS } from '../data/classes.js';
import { TERRAINS, TERRAIN_IDS, TERRAIN_ANIMAL_MOD, TERRAIN_CLASS_MOD } from '../data/terrains.js';
import { WEAPONS, ECONOMY, XP, MAX_TEAM, MAX_MOVE_LEVEL } from '../data/items.js';
import { STAT_NAMES } from '../core/stats.js';
import { NODE_TYPES } from '../core/run.js';
import { go } from '../state.js';
import { STARS, SPECIAL_MIN } from '../data/talents.js';
import { terrainKey } from '../ui/scenery.js';

const pct = v => `${Math.round(v * 100)}%`;
const names = (ids, table) => ids.filter(id => table[id]).map(id => table[id].name);
const list = arr => (arr.length ? arr.join(', ') : 'nessuno');

// Argomenti della scheda "Come si gioca".
const BASICS = [
  {
    name: 'La run',
    text: () => [
      'Scegli un animale e una classe: parti da solo, gli altri compagni si reclutano lungo la strada.',
      'Sulla mappa sali piano dopo piano fino al boss, scegliendo ogni volta una delle caselle collegate a quella dove sei. La nebbia ti lascia vedere solo i prossimi 3 piani, e lo Shop non compare nei primi 3.',
      ...Object.values(NODE_TYPES).map(n => `• ${n.name}: ${n.desc}.`),
      'Se tutta la squadra va KO la run finisce. La run si salva da sola: dal menu puoi riprenderla.',
    ],
  },
  {
    name: 'La battaglia',
    text: () => [
      'Prima di ogni battaglia gira la ruota dei terreni (vedi la scheda Terreni).',
      'A ogni round agiscono tutti, dal più veloce al più lento. Al tuo turno scegli una delle 3 mosse della classe oppure l\'ultimate.',
      '• Ricarica: il numero su una mossa indica quanti turni devi aspettare prima di riusarla.',
      '• Ultimate: si carica facendo e subendo danni; quando la barra è piena la puoi usare, una volta per battaglia.',
      '• Le mosse fisiche usano l\'Attacco contro la Difesa, quelle magiche la Magia contro lo Spirito.',
      '• Le mosse in mischia (Guerriero, Guardiano) colpiscono solo la prima linea nemica; le altre colpiscono chiunque.',
      `• Ogni colpo ha il 5% di probabilità di essere critico.`,
      `Dopo una vittoria chi è in piedi recupera il ${pct(ECONOMY.winHeal)} degli HP; chi era KO si rialza con il ${pct(ECONOMY.koReviveHp)}.`,
    ],
  },
  {
    name: 'Squadra e crescita',
    text: () => [
      `• Squadra: al massimo ${MAX_TEAM} animali. Dopo una vittoria a volte un nemico sconfitto chiede di unirsi a te: scegli tu la sua classe tra due.`,
      `• Esperienza: ogni nemico sconfitto dà PE a tutta la squadra. Ogni livello dà +${pct(XP.statPerLevel)} a tutte le statistiche, fino al livello ${XP.maxLevel}.`,
      `• Mosse: si potenziano fino al livello ${MAX_MOVE_LEVEL} al Riposo o allo Shop: +20% di potenza, e al livello 3 un turno di ricarica in meno.`,
      '• Armi: ogni arma è legata a una classe (vedi la scheda Classi). Una per personaggio.',
      '• Croccantini: la moneta del gioco. Si guadagnano vincendo e si spendono allo Shop per cure, mosse, armi, nuovi compagni e per togliere terreni dalla ruota.',
    ],
  },
  {
    name: 'Stelle e talenti',
    text: () => [
      `A fine run, vinta o persa, guadagni Stelle: 1 ogni ${STARS.perFloors} piani, ${STARS.elite} per Élite (o sfidante) battuta, ${STARS.boss} per il boss, ${STARS.win} per la vittoria. Si spendono nell'Albero dei talenti, che è permanente.`,
      '• Un albero per classe: vale per tutti gli animali di quella classe nella tua squadra, anche i reclutati.',
      '• Al centro la base, già sbloccata. 4 rami: Attacco, Difesa, Magia, Spirito. Le classi magiche al posto dell\'Attacco hanno gli HP, quelle fisiche al posto della Magia. La Velocità non si potenzia.',
      '• Ogni ramo ha 2 talenti di statistica (1 Stella); da ognuno partono 2 potenziamenti (3 o 4 Stelle).',
      `• Due potenziamenti sono specializzazioni (8 Stelle), come Mago di fuoco o di ghiaccio: cambiano nome e stile della classe. Se ne sceglie una sola, dopo almeno ${SPECIAL_MIN} talenti.`,
      '• Puoi azzerare un albero quando vuoi: ti ridà tutte le Stelle.',
    ],
  },
  {
    name: 'Effetti di stato',
    text: () => [
      '• Veleno: perde il 5% degli HP massimi a ogni turno.',
      '• Stordito: salta il turno.',
      '• Scudo: assorbe danni fino al suo valore.',
      '• Provocazione: i nemici devono colpire chi l\'ha usata.',
      '• Potenziato: fa più danno per qualche turno (Bardo).',
      '• Indebolito: fa meno danno per qualche turno (Bardo).',
      '• Pietra: subisce meno danni per qualche turno (Guardiano).',
      '• Protetto: i colpi singoli diretti a lui li prende il Guardiano.',
      'Il Guaritore con Purificazione toglie veleno, stordimento e debolezza.',
    ],
  },
];

const TABS = [
  { id: 'base', name: 'Come si gioca' },
  { id: 'classi', name: 'Classi' },
  { id: 'animali', name: 'Animali' },
  { id: 'terreni', name: 'Terreni' },
];

const LIST_X = 20, LIST_W = 210, BODY_X = 244, BODY_W = 696, TOP = 98, BOTTOM = 486;

export class Guide extends Phaser.Scene {
  constructor() { super('Guide'); }

  init(data) { this.from = (data && data.from) || 'Title'; this.tab = (data && data.tab) || 'base'; }

  create() {
    this.cameras.main.fadeIn(250, 20, 17, 30);
    this.add.image(0, 0, 'bg_map').setOrigin(0).setScale(3).setAlpha(0.5);
    this.add.rectangle(480, 270, 960, 540, 0x14111e, 0.6);
    T(this, 480, 12, 'Guida', { size: 30, bold: true, ox: 0.5, color: C.yellow });

    this.tabBtns = TABS.map((t, i) => {
      const b = button(this, 480 + (i - 1.5) * 186, 68, 176, 34, t.name, () => this.show(t.id, 0), { size: 16 });
      return { id: t.id, b };
    });
    panel(this, LIST_X, TOP, LIST_W, BOTTOM - TOP, { color: 0x1e1a2b });
    panel(this, BODY_X, TOP, BODY_W, BOTTOM - TOP, { color: 0x1e1a2b });
    this.listLayer = this.add.container(0, 0);
    this.body = this.add.container(0, 0);

    button(this, 90, 514, 130, 34, 'Indietro', () => go(this, this.from), { size: 15 });
    this.show(this.tab, 0);
  }

  entries(tab) {
    if (tab === 'base') return BASICS.map(b => ({ name: b.name, draw: () => this.drawBasics(b) }));
    if (tab === 'classi') return CLASS_IDS.map(id => ({ name: CLASSES[id].name, color: CLASSES[id].color, draw: () => this.drawClass(id) }));
    if (tab === 'animali') return [...RECRUITABLE, ...Object.keys(ANIMALS).filter(id => !ANIMALS[id].recruitable)]
      .map(id => ({ name: ANIMALS[id].name + (ANIMALS[id].recruitable ? '' : ' (boss)'), draw: () => this.drawAnimal(id) }));
    return TERRAIN_IDS.map(id => ({ name: TERRAINS[id].name, color: TERRAINS[id].colors.wheel, draw: () => this.drawTerrain(id) }));
  }

  show(tab, index) {
    this.tab = tab; this.index = index;
    this.tabBtns.forEach(({ id, b }) => b.setAlpha(id === tab ? 1 : 0.6).setScale(id === tab ? 1.04 : 1));
    this.listLayer.removeAll(true);
    const items = this.entries(tab);
    const step = Math.min(44, Math.floor((BOTTOM - TOP - 16) / items.length));
    items.forEach((it, i) => {
      const sel = i === index;
      const b = button(this, LIST_X + LIST_W / 2, TOP + 10 + step * i + (step - 4) / 2, LIST_W - 20, step - 4, it.name,
        () => this.show(tab, i), { size: 15, color: sel ? (it.color ?? 0x4b3d80) : 0x2a2440, line: sel ? C.yellowN : 0x6e6585 });
      this.listLayer.add(b);
    });
    this.body.removeAll(true);
    items[index].draw();
  }

  // testo nel riquadro di destra
  text(x, y, str, o = {}) { const t = T(this, x, y, str, o); this.body.add(t); return t; }

  drawBasics(b) {
    this.text(BODY_X + 20, TOP + 14, b.name, { size: 24, bold: true, color: C.yellow });
    this.text(BODY_X + 20, TOP + 52, b.text().join('\n'), { size: 15, wrap: BODY_W - 40, lineSpacing: 6 });
  }

  drawClass(id) {
    const cls = CLASSES[id];
    const x0 = BODY_X + 20;
    const g = this.add.graphics(); g.fillStyle(cls.color, 1); g.fillRoundedRect(x0, TOP + 14, 110, 120, 8);
    this.body.add(g);
    this.body.add(this.add.image(x0 + 55, TOP + 128, fighterKey('gatto', id)).setOrigin(0.5, 1).setScale(3));
    const tx = x0 + 128, tw = BODY_W - 168;
    this.text(tx, TOP + 12, cls.name, { size: 26, bold: true, color: C.yellow });
    this.text(tx, TOP + 46, cls.role, { size: 16, color: C.dim });
    const bonus = Object.entries(cls.bonus).map(([k, v]) => `${STAT_NAMES[k]} ${v > 0 ? '+' : '−'}${Math.abs(v)}`).join(', ');
    this.text(tx, TOP + 72, `Bonus: ${bonus}`, { size: 15, wrap: tw });
    const up = TERRAIN_IDS.filter(t => TERRAINS[t].classesUp.includes(id)).map(t => TERRAINS[t].name);
    const down = TERRAIN_IDS.filter(t => TERRAINS[t].classesDown.includes(id)).map(t => TERRAINS[t].name);
    this.text(tx, TOP + 96, `Terreni favorevoli: ${list(up)}\nTerreni sfavorevoli: ${list(down)}`, { size: 14, wrap: tw, color: C.dim, lineSpacing: 2 });

    const moves = cls.moves.map(m => `• ${m.name}${m.cooldown ? ` (ricarica ${m.cooldown})` : ''}: ${m.desc}`);
    moves.push(`• Ultimate · ${cls.ultimate.name}: ${cls.ultimate.desc}`);
    const mt = this.text(x0, TOP + 150, 'Mosse', { size: 18, bold: true, color: C.yellow });
    const ml = this.text(x0, mt.y + 26, moves.join('\n'), { size: 15, wrap: BODY_W - 40, lineSpacing: 3 });
    const weapons = Object.values(WEAPONS).filter(w => w.cls === id).map(w => `• ${w.name} (${w.rarity}): ${w.desc}`);
    if (weapons.length) {
      const wt = this.text(x0, ml.y + ml.height + 10, 'Armi', { size: 18, bold: true, color: C.yellow });
      this.text(x0, wt.y + 26, weapons.join('\n'), { size: 15, wrap: BODY_W - 40, lineSpacing: 3 });
    }
  }

  drawAnimal(id) {
    const a = ANIMALS[id];
    const x0 = BODY_X + 20;
    const g = this.add.graphics(); g.fillStyle(0x2a2440, 1); g.fillRoundedRect(x0, TOP + 14, 130, 120, 8);
    this.body.add(g);
    this.body.add(this.add.image(x0 + 65, TOP + 128, `f_${id}_none`).setOrigin(0.5, 1).setScale(3.4));
    const tx = x0 + 150, tw = BODY_W - 190;
    this.text(tx, TOP + 12, a.name, { size: 26, bold: true, color: C.yellow });
    if (!a.recruitable) this.text(tx, TOP + 46, 'Compare solo come boss, non si può reclutare.', { size: 15, color: C.dim });
    const st = a.stats;
    this.text(tx, TOP + 72, `HP ${st.hp}    Attacco ${st.att}    Magia ${st.mag}\nDifesa ${st.def}    Spirito ${st.spi}    Velocità ${st.spd}`,
      { size: 15, lineSpacing: 4, wrap: tw });

    const tt = this.text(x0, TOP + 152, `Tratto · ${a.trait.name}`, { size: 18, bold: true, color: C.green });
    const td = this.text(x0, tt.y + 26, a.trait.desc, { size: 15, wrap: BODY_W - 40 });
    const up = TERRAIN_IDS.filter(t => TERRAINS[t].animalsUp.includes(id)).map(t => TERRAINS[t].name);
    const down = TERRAIN_IDS.filter(t => TERRAINS[t].animalsDown.includes(id)).map(t => TERRAINS[t].name);
    const ht = this.text(x0, td.y + td.height + 18, 'Terreni', { size: 18, bold: true, color: C.yellow });
    this.text(x0, ht.y + 26, `Favorevoli: ${list(up)}\nSfavorevoli: ${list(down)}`, { size: 15, wrap: BODY_W - 40, lineSpacing: 5 });
    this.text(x0, BOTTOM - 40, 'Classe libera: ogni animale può avere qualsiasi classe. Le statistiche della classe si sommano a queste.',
      { size: 13, wrap: BODY_W - 40, color: C.dim });
  }

  drawTerrain(id) {
    const t = TERRAINS[id];
    const x0 = BODY_X + 20;
    const img = this.add.image(x0, TOP + 16, terrainKey(this, id)).setOrigin(0).setDisplaySize(272, 153);
    const fr = this.add.graphics(); fr.lineStyle(2, 0xfff6e8, 0.8); fr.strokeRect(x0, TOP + 16, 272, 153);
    this.body.add([img, fr]);
    const tx = x0 + 292, tw = BODY_W - 332;
    this.text(tx, TOP + 12, t.name, { size: 26, bold: true, color: C.yellow });
    this.text(tx, TOP + 48, 'Effetto speciale', { size: 16, bold: true, color: C.yellow });
    this.text(tx, TOP + 72, t.specialDesc, { size: 15, wrap: tw });

    const y0 = TOP + 190;
    this.text(x0, y0, 'Animali', { size: 18, bold: true, color: C.yellow });
    this.text(x0, y0 + 26, `Favoriti: ${list(names(t.animalsUp, ANIMALS))}\nSfavoriti: ${list(names(t.animalsDown, ANIMALS))}`, { size: 15, wrap: BODY_W / 2 - 30, lineSpacing: 5 });
    const cx = x0 + BODY_W / 2 - 10;
    this.text(cx, y0, 'Classi', { size: 18, bold: true, color: C.yellow });
    this.text(cx, y0 + 26, `Favorite: ${list(names(t.classesUp, CLASSES))}\nSfavorite: ${list(names(t.classesDown, CLASSES))}`, { size: 15, wrap: BODY_W / 2 - 30, lineSpacing: 5 });
    this.text(x0, BOTTOM - 76,
      `Un animale favorito ha +${pct(TERRAIN_ANIMAL_MOD)} a Difesa, Spirito e Velocità (sfavorito: −${pct(TERRAIN_ANIMAL_MOD)}). ` +
      `Una classe favorita fa +${pct(TERRAIN_CLASS_MOD)} di danno e cure con le sue mosse (sfavorita: −${pct(TERRAIN_CLASS_MOD)}). ` +
      `Il terreno lo sceglie la ruota prima di ogni battaglia; allo Shop puoi togliere fino a ${ECONOMY.removeTerrainMax} terreni.`,
      { size: 14, wrap: BODY_W - 40, color: C.dim, lineSpacing: 3 });
  }
}
