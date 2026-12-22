// Classi: bonus alle statistiche, 3 mosse e un'ultimate.
// Campi di una mossa:
//   kind: 'phys' (usa Attacco contro Difesa) | 'mag' (Magia contro Spirito) | 'support'
//   target: 'enemy' | 'allEnemies' | 'randomEnemies' | 'ally' | 'self'
//   power: 1 = 100%;  cooldown: turni di ricarica (0 = sempre disponibile)
//   melee: true = puo' colpire solo la prima linea nemica
//   effetti opzionali: stun, poison, weaken (con turns), taunt, defBuff, shield, critNext, ignoreDef, hits
//   supporto: heal (x Magia), healPct (quota degli HP del bersaglio), cleanse, revive (quota HP),
//             buff/weaken/harden (+danno / -danno / -danno subito) con turns, guard (turni)
//   target 'allAllies' = tutta la squadra; una mossa di supporto su 'allEnemies' colpisce tutti i nemici

export const CLASSES = {
  guerriero: {
    id: 'guerriero', name: 'Guerriero', role: 'Prima linea, protegge',
    color: 0xc0463a,
    bonus: { hp: 20, att: 2, def: 3 },
    moves: [
      { id: 'colpo', name: 'Colpo', kind: 'phys', target: 'enemy', melee: true, power: 1.0, cooldown: 0,
        desc: 'Colpo in mischia: 100% Attacco.' },
      { id: 'fendente', name: 'Fendente', kind: 'phys', target: 'allEnemies', power: 0.7, cooldown: 2,
        desc: '70% Attacco a tutti i nemici.' },
      { id: 'provocazione', name: 'Provocazione', kind: 'support', target: 'self', cooldown: 3, taunt: 2, defBuff: 0.3,
        desc: 'Per 2 turni i nemici devono colpire lui. +30% Difesa.' },
    ],
    ultimate: { id: 'caricaFuriosa', name: 'Carica furiosa', kind: 'phys', target: 'enemy', melee: true, power: 2.2, combo: [3, 3, 5], stun: 1,
      desc: '3 colpi sullo stesso nemico: 220% Attacco in tutto. Stordisce per 1 turno.' },
  },
  mago: {
    id: 'mago', name: 'Mago', role: 'Danno magico ad area',
    color: 0x6a4bd1,
    bonus: { hp: 0, mag: 5, spi: 2 },
    moves: [
      { id: 'dardo', name: 'Dardo magico', kind: 'mag', target: 'enemy', power: 1.0, cooldown: 0,
        desc: '100% Magia su un nemico qualsiasi.' },
      { id: 'esplosione', name: 'Esplosione', kind: 'mag', target: 'allEnemies', power: 0.6, cooldown: 2,
        desc: '60% Magia a tutti i nemici.' },
      { id: 'barriera', name: 'Barriera', kind: 'support', target: 'ally', cooldown: 3, shield: 1.5,
        desc: 'Scudo su un alleato pari al 150% della Magia.' },
    ],
    ultimate: { id: 'tempestaArcana', name: 'Tempesta arcana', kind: 'mag', target: 'allEnemies', power: 1.8, combo: [1, 1, 1],
      desc: '3 scariche di fulmini su tutti i nemici: 180% Magia in tutto.' },
  },
  arciere: {
    id: 'arciere', name: 'Arciere', role: 'Colpisce chiunque, anche in retroguardia',
    color: 0x3f9a4a,
    bonus: { hp: 5, att: 3, spd: 2 },
    moves: [
      { id: 'tiro', name: 'Tiro', kind: 'phys', target: 'enemy', power: 1.0, cooldown: 0,
        desc: '100% Attacco su un nemico qualsiasi.' },
      { id: 'frecciaAvvelenata', name: 'Freccia avvelenata', kind: 'phys', target: 'enemy', power: 0.65, cooldown: 2, poison: 3,
        desc: '65% Attacco + veleno per 3 turni.' },
      { id: 'mira', name: 'Mira', kind: 'support', target: 'self', cooldown: 3, critNext: true,
        desc: 'Il prossimo attacco è un critico sicuro.' },
    ],
    ultimate: { id: 'pioggiaDiFrecce', name: 'Pioggia di frecce', kind: 'phys', target: 'randomEnemies', power: 0.7, hits: 5,
      desc: '5 frecce da 70% Attacco su nemici a caso.' },
  },
  guaritore: {
    id: 'guaritore', name: 'Guaritore', role: 'Cura e sostiene la squadra',
    color: 0xc8962a,
    bonus: { hp: 10, mag: 3, spi: 3 },
    moves: [
      { id: 'luce', name: 'Luce', kind: 'mag', target: 'enemy', power: 0.9, cooldown: 0,
        desc: '90% Magia su un nemico qualsiasi.' },
      { id: 'cura', name: 'Cura', kind: 'support', target: 'ally', cooldown: 1, heal: 1.8,
        desc: 'Cura un alleato del 180% della Magia.' },
      { id: 'purificazione', name: 'Purificazione', kind: 'support', target: 'allAllies', cooldown: 3, heal: 0.6, cleanse: true,
        desc: 'Toglie veleno, stordimento e debolezza a tutta la squadra e la cura del 60% della Magia.' },
    ],
    ultimate: { id: 'rinascita', name: 'Rinascita', kind: 'support', target: 'allAllies', revive: 0.4, healPct: 0.35,
      desc: 'Rianima un alleato KO al 40% degli HP. Se nessuno è KO, cura tutti del 35%.' },
  },
  bardo: {
    id: 'bardo', name: 'Bardo', role: 'Potenzia gli alleati, indebolisce i nemici',
    color: 0xc0407a,
    bonus: { hp: 10, mag: 4, spi: 2, spd: 3 },
    moves: [
      { id: 'nota', name: 'Nota acuta', kind: 'mag', target: 'enemy', power: 1.0, cooldown: 0,
        desc: '100% Magia su un nemico qualsiasi.' },
      { id: 'canto', name: 'Canto di battaglia', kind: 'support', target: 'allAllies', cooldown: 3, buff: 0.2, turns: 3,
        desc: 'Per 3 turni tutta la squadra fa il 20% di danno in più.' },
      { id: 'stonatura', name: 'Stonatura', kind: 'mag', target: 'allEnemies', power: 0.25, cooldown: 3, weaken: 0.25, turns: 2,
        desc: '25% Magia a tutti i nemici, che per 2 turni fanno il 25% di danno in meno.' },
    ],
    ultimate: { id: 'ballata', name: 'Ballata eroica', kind: 'support', target: 'allAllies', healPct: 0.2, buff: 0.3, turns: 3,
      desc: 'Tutta la squadra recupera il 20% degli HP e per 3 turni fa il 30% di danno in più.' },
  },
  guardiano: {
    id: 'guardiano', name: 'Guardiano', role: 'Fa poco danno, ma resiste a tutto',
    color: 0x4a6a9a,
    bonus: { hp: 50, def: 7, spi: 5, spd: -2 },
    moves: [
      { id: 'spallata', name: 'Spallata', kind: 'phys', target: 'enemy', melee: true, power: 0.9, cooldown: 0,
        desc: 'Colpo in mischia: 90% Attacco.' },
      { id: 'proteggi', name: 'Proteggi', kind: 'support', target: 'ally', cooldown: 2, guard: 2,
        desc: 'Per 2 turni prende lui i colpi singoli diretti a un alleato.' },
      { id: 'pelleDiPietra', name: 'Pelle di pietra', kind: 'support', target: 'self', cooldown: 3, harden: 0.4, turns: 2, healPct: 0.1,
        desc: 'Recupera il 10% degli HP e per 2 turni subisce il 40% di danni in meno.' },
    ],
    ultimate: { id: 'fortezza', name: 'Fortezza', kind: 'support', target: 'allAllies', harden: 0.4, turns: 2, taunt: 2,
      desc: 'Per 2 turni tutta la squadra subisce il 40% di danni in meno, e i nemici devono colpire il guardiano.' },
  },
};

export const CLASS_IDS = Object.keys(CLASSES);
