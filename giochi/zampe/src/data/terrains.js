// Terreni della ruota.
// Animale avvantaggiato: +10% Difesa, Spirito e Velocita'. Svantaggiato: -10%.
// Classe avvantaggiata: +10% danno e cure delle sue mosse. Svantaggiata: -10%.

export const TERRAIN_ANIMAL_MOD = 0.10;
export const TERRAIN_CLASS_MOD = 0.10;

export const TERRAINS = {
  foresta: {
    id: 'foresta', name: 'Foresta', hot: false,
    animalsUp: ['volpe', 'procione', 'riccio', 'axolotl'], animalsDown: [],
    classesUp: ['arciere', 'guaritore'], classesDown: ['lanciere'],
    special: 'dodge', specialDesc: 'Tutti hanno il 10% di probabilità di schivare.',
    colors: { sky: 0xb7d9a8, far: 0x4f8a4a, ground: 0x3d6b33, accent: 0x2a4f27, wheel: 0x3d8a3a },
  },
  deserto: {
    id: 'deserto', name: 'Deserto', hot: true,
    animalsUp: ['lucertola', 'gatto'], animalsDown: ['foca', 'procione', 'axolotl'],
    classesUp: ['lanciere'], classesDown: ['guaritore'],
    special: 'lowHeal', specialDesc: 'Cure ridotte del 15%.',
    colors: { sky: 0xf6d99a, far: 0xe0a95f, ground: 0xd9a35a, accent: 0x9a6a33, wheel: 0xe0a040 },
  },
  neve: {
    id: 'neve', name: 'Neve', hot: false,
    animalsUp: ['volpe', 'cane', 'foca'], animalsDown: ['lucertola', 'capibara', 'riccio'],
    classesUp: ['guerriero', 'guardiano'], classesDown: ['mago', 'bardo'],
    special: 'slow', specialDesc: 'Velocità -10% per tutti, tranne gli animali avvantaggiati.',
    colors: { sky: 0xdfe9f3, far: 0xaabfd4, ground: 0xf2f6fa, accent: 0x8aa3bd, wheel: 0x9ab8d8 },
  },
  vulcano: {
    id: 'vulcano', name: 'Vulcano', hot: true,
    animalsUp: ['lucertola'], animalsDown: ['cane', 'foca', 'axolotl', 'volpe'],
    classesUp: ['mago'], classesDown: ['guaritore'],
    special: 'burn', specialDesc: 'A fine round tutti perdono il 3% degli HP massimi, tranne la lucertola.',
    colors: { sky: 0x5a2a2e, far: 0x3a1c22, ground: 0x2b1a1c, accent: 0xff7a2a, wheel: 0xc8402a },
  },
  prateria: {
    id: 'prateria', name: 'Prateria', hot: false,
    animalsUp: ['cane', 'capibara', 'furetto'], animalsDown: [],
    classesUp: ['guerriero', 'lanciere', 'bardo'], classesDown: [],
    special: null, specialDesc: 'Nessun effetto speciale: è il terreno neutro.',
    colors: { sky: 0xbfe3f5, far: 0x8cc66a, ground: 0x76b04f, accent: 0xf2e27a, wheel: 0x8cc040 },
  },
  giardino: {
    id: 'giardino', name: 'Giardino fiorito', short: 'Giardino', hot: false,
    animalsUp: ['riccio', 'capibara', 'procione', 'axolotl'], animalsDown: ['furetto', 'lucertola'],
    classesUp: ['mago', 'guaritore'], classesDown: ['guardiano'],
    special: 'bloom', specialDesc: 'A fine round tutti recuperano il 3% degli HP massimi.',
    colors: { sky: 0xcfeaf5, far: 0x7cc46a, ground: 0x6cb85a, accent: 0xf09aa8, wheel: 0xe07aa8 },
  },
  montagna: {
    id: 'montagna', name: 'Montagna', hot: false,
    animalsUp: ['volpe', 'riccio', 'furetto'], animalsDown: ['gatto', 'procione'],
    classesUp: ['arciere', 'lanciere', 'guardiano'], classesDown: ['mago'],
    special: 'fastUlt', specialDesc: 'Le ultimate si caricano il 50% più in fretta.',
    colors: { sky: 0x9cc8ea, far: 0x7a8496, ground: 0x8a7f6e, accent: 0xf2f6fa, wheel: 0x8a8070 },
  },
  citta: {
    id: 'citta', name: 'Città', hot: false,
    animalsUp: ['procione', 'gatto', 'cane', 'foca'], animalsDown: ['capibara', 'riccio'],
    classesUp: ['guerriero', 'bardo'], classesDown: ['arciere'],
    special: 'loot', specialDesc: 'Vincendo qui trovi il 25% di Croccantini in più.',
    colors: { sky: 0x5a4a7a, far: 0x3a3450, ground: 0x6e6a78, accent: 0xf6d24a, wheel: 0x6a5a9a },
  },
};

export const TERRAIN_IDS = Object.keys(TERRAINS);
