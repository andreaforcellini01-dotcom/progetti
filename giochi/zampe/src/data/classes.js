// Classi: bonus alle statistiche, 3 mosse e un'ultimate.
// Campi di una mossa:
//   kind: 'phys' (usa Attacco contro Difesa) | 'mag' (Magia contro Spirito) | 'support'
//   target: 'enemy' | 'allEnemies' | 'randomEnemies' | 'ally' | 'self'
//   power: 1 = 100%;  cooldown: turni di ricarica (0 = sempre disponibile)
//   melee: true = puo' colpire solo la prima linea nemica
//   effetti opzionali: stun, poison, taunt, defBuff, shield, critNext, ignoreDef, hits

export const CLASSES = {
  guerriero: {
    id: 'guerriero', name: 'Guerriero', role: 'Prima linea, protegge',
    color: 0xc0463a,
    bonus: { hp: 25, att: 3, def: 3 },
    moves: [
      { id: 'colpo', name: 'Colpo', kind: 'phys', target: 'enemy', melee: true, power: 1.0, cooldown: 0,
        desc: 'Colpo in mischia: 100% Attacco.' },
      { id: 'fendente', name: 'Fendente', kind: 'phys', target: 'allEnemies', power: 0.7, cooldown: 2,
        desc: '70% Attacco a tutti i nemici.' },
      { id: 'provocazione', name: 'Provocazione', kind: 'support', target: 'self', cooldown: 3, taunt: 2, defBuff: 0.3,
        desc: 'Per 2 turni i nemici devono colpire lui. +30% Difesa.' },
    ],
    ultimate: { id: 'caricaFuriosa', name: 'Carica furiosa', kind: 'phys', target: 'enemy', melee: true, power: 2.5, stun: 1,
      desc: '250% Attacco e stordisce per 1 turno.' },
  },
  mago: {
    id: 'mago', name: 'Mago', role: 'Danno magico ad area',
    color: 0x6a4bd1,
    bonus: { hp: -10, mag: 4, spi: 2 },
    moves: [
      { id: 'dardo', name: 'Dardo magico', kind: 'mag', target: 'enemy', power: 1.0, cooldown: 0,
        desc: '100% Magia su un nemico qualsiasi.' },
      { id: 'esplosione', name: 'Esplosione', kind: 'mag', target: 'allEnemies', power: 0.7, cooldown: 2,
        desc: '70% Magia a tutti i nemici.' },
      { id: 'barriera', name: 'Barriera', kind: 'support', target: 'ally', cooldown: 3, shield: 1.5,
        desc: 'Scudo su un alleato pari al 150% della Magia.' },
    ],
    ultimate: { id: 'tempestaArcana', name: 'Tempesta arcana', kind: 'mag', target: 'allEnemies', power: 1.8,
      desc: '180% Magia a tutti i nemici.' },
  },
  arciere: {
    id: 'arciere', name: 'Arciere', role: 'Colpisce chiunque, anche in retroguardia',
    color: 0x3f9a4a,
    bonus: { att: 3, spd: 2 },
    moves: [
      { id: 'tiro', name: 'Tiro', kind: 'phys', target: 'enemy', power: 1.0, cooldown: 0,
        desc: '100% Attacco su un nemico qualsiasi.' },
      { id: 'frecciaAvvelenata', name: 'Freccia avvelenata', kind: 'phys', target: 'enemy', power: 0.6, cooldown: 2, poison: 3,
        desc: '60% Attacco + veleno per 3 turni.' },
      { id: 'mira', name: 'Mira', kind: 'support', target: 'self', cooldown: 3, critNext: true,
        desc: 'Il prossimo attacco è un critico sicuro.' },
    ],
    ultimate: { id: 'pioggiaDiFrecce', name: 'Pioggia di frecce', kind: 'phys', target: 'randomEnemies', power: 0.6, hits: 5,
      desc: '5 frecce da 60% Attacco su nemici a caso.' },
  },
};

export const CLASS_IDS = Object.keys(CLASSES);
