// Armi ed economia. Un'arma e' legata a una classe.
// passive.type: 'movePower' (mossa piu' forte) | 'poisonTerrain' (veleno +1 turno in un terreno) | 'crit'

export const WEAPONS = {
  spadaLegno: { id: 'spadaLegno', name: 'Spada di legno', cls: 'guerriero', rarity: 'comune', stats: { att: 2 },
    desc: 'Attacco +2.' },
  spadaDentata: { id: 'spadaDentata', name: 'Spada dentata', cls: 'guerriero', rarity: 'rara', stats: { att: 3, def: 2 },
    passive: { type: 'movePower', move: 'fendente', bonus: 0.25 }, desc: 'Attacco +3, Difesa +2. Fendente +25% danno.' },
  bastoneQuercia: { id: 'bastoneQuercia', name: 'Bastone di quercia', cls: 'mago', rarity: 'comune', stats: { mag: 2 },
    desc: 'Magia +2.' },
  bastoneBrace: { id: 'bastoneBrace', name: 'Bastone di brace', cls: 'mago', rarity: 'rara', stats: { mag: 3, spd: 1 },
    passive: { type: 'movePower', move: 'esplosione', bonus: 0.25 }, desc: 'Magia +3, Velocità +1. Esplosione +25% danno.' },
  arcoCorto: { id: 'arcoCorto', name: 'Arco corto', cls: 'arciere', rarity: 'comune', stats: { att: 2 },
    desc: 'Attacco +2.' },
  arcoSalice: { id: 'arcoSalice', name: 'Arco di salice', cls: 'arciere', rarity: 'rara', stats: { att: 3, spd: 2 },
    passive: { type: 'poisonTerrain', terrain: 'foresta', bonus: 1 }, desc: 'Attacco +3, Velocità +2. In Foresta il veleno dura un turno in più.' },
  ramoSalvia: { id: 'ramoSalvia', name: 'Ramo di salvia', cls: 'guaritore', rarity: 'comune', stats: { mag: 2 },
    desc: 'Magia +2.' },
  campanella: { id: 'campanella', name: 'Campanella d\'argento', cls: 'guaritore', rarity: 'rara', stats: { mag: 3, spi: 2 },
    passive: { type: 'movePower', move: 'cura', bonus: 0.25 }, desc: 'Magia +3, Spirito +2. Cura +25%.' },
  flauto: { id: 'flauto', name: 'Flauto di canna', cls: 'bardo', rarity: 'comune', stats: { mag: 2 },
    desc: 'Magia +2.' },
  liuto: { id: 'liuto', name: 'Liuto dorato', cls: 'bardo', rarity: 'rara', stats: { mag: 2, spd: 2 },
    passive: { type: 'crit', bonus: 0.1 }, desc: 'Magia +2, Velocità +2. +10% di probabilità di critico.' },
  scudoLegno: { id: 'scudoLegno', name: 'Scudo di legno', cls: 'guardiano', rarity: 'comune', stats: { def: 2 },
    desc: 'Difesa +2.' },
  scudoChiodato: { id: 'scudoChiodato', name: 'Scudo chiodato', cls: 'guardiano', rarity: 'rara', stats: { def: 3, hp: 10 },
    passive: { type: 'movePower', move: 'spallata', bonus: 0.25 }, desc: 'Difesa +3, HP +10. Spallata +25% danno.' },
};

export const WEAPON_PRICE = { comune: 50, rara: 120 };

export const ECONOMY = {
  startCoins: 30,
  reward: { battaglia: [15, 25], domatore: [40, 60], duello: [30, 40], boss: [100, 100] },
  healPrice: 30, healAmount: 0.5,
  upgradePrice: [60, 80],          // prezzo per portare la mossa al livello 2 / 3
  removeTerrainPrice: 75, removeTerrainStep: 25, removeTerrainMax: 3,
  recruitPrice: 100,
  restHeal: 0.4,
  koReviveHp: 0.2,
  winHeal: 0.10,                   // dopo una vittoria chi e' in piedi recupera il 10% dei PV
  rerollPrice: 20, rerollStep: 15, // cambiare la merce dello shop: 20, poi 35, 50...
  recruitChance: 0.5,
};

// Esperienza: ogni nemico sconfitto da' PE a tutta la squadra.
export const XP = {
  perEnemy: 10, perFloor: 3,      // PE per nemico: 10 + 3 per ogni piano
  domatoreMult: 1.5,              // i nemici dell'Elite (e lo sfidante degli eventi) valgono di piu'
  first: 15, step: 10,            // PE per salire: 15 per il livello 2, poi +10 a ogni livello
  maxLevel: 10,
  statPerLevel: 0.06,             // +6% a tutte le statistiche per livello
};

export const MAX_TEAM = 3;
export const MAX_MOVE_LEVEL = 3;
