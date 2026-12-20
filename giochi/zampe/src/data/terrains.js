// Terreni della ruota (prototipo: 6 degli 8 del documento).
// Animale avvantaggiato: +10% Difesa, Spirito e Velocita'. Svantaggiato: -10%.
// Classe avvantaggiata: +10% danno e cure delle sue mosse. Svantaggiata: -10%.

export const TERRAIN_ANIMAL_MOD = 0.10;
export const TERRAIN_CLASS_MOD = 0.10;

export const TERRAINS = {
  lago: {
    id: 'lago', name: 'Lago', hot: false,
    animalsUp: ['rana', 'foca', 'capibara', 'axolotl'], animalsDown: ['gatto', 'furetto'],
    classesUp: ['mago'], classesDown: ['guerriero'],
    special: null, specialDesc: 'Nessun effetto speciale.',
    colors: { sky: 0x9fd4f0, far: 0x6fa8c8, ground: 0x3f7fb0, accent: 0xd8f0ff, wheel: 0x3f8fd0 },
  },
  foresta: {
    id: 'foresta', name: 'Foresta', hot: false,
    animalsUp: ['volpe', 'gufo', 'procione', 'riccio'], animalsDown: [],
    classesUp: ['arciere'], classesDown: ['lanciere'],
    special: 'dodge', specialDesc: 'Tutti hanno il 10% di probabilità di schivare.',
    colors: { sky: 0xb7d9a8, far: 0x4f8a4a, ground: 0x3d6b33, accent: 0x2a4f27, wheel: 0x3d8a3a },
  },
  deserto: {
    id: 'deserto', name: 'Deserto', hot: true,
    animalsUp: ['lucertola', 'gatto'], animalsDown: ['rana', 'gufo', 'foca', 'procione', 'axolotl'],
    classesUp: ['lanciere'], classesDown: ['chierico'],
    special: 'lowHeal', specialDesc: 'Cure ridotte del 15%.',
    colors: { sky: 0xf6d99a, far: 0xe0a95f, ground: 0xd9a35a, accent: 0x9a6a33, wheel: 0xe0a040 },
  },
  neve: {
    id: 'neve', name: 'Neve', hot: false,
    animalsUp: ['volpe', 'cane', 'foca'], animalsDown: ['lucertola', 'capibara', 'riccio'],
    classesUp: ['guerriero'], classesDown: ['mago'],
    special: 'slow', specialDesc: 'Velocità -10% per tutti, tranne gli animali avvantaggiati.',
    colors: { sky: 0xdfe9f3, far: 0xaabfd4, ground: 0xf2f6fa, accent: 0x8aa3bd, wheel: 0x9ab8d8 },
  },
  vulcano: {
    id: 'vulcano', name: 'Vulcano', hot: true,
    animalsUp: ['lucertola'], animalsDown: ['rana', 'cane', 'foca', 'axolotl'],
    classesUp: ['mago'], classesDown: ['chierico'],
    special: 'burn', specialDesc: 'A fine round tutti perdono il 3% degli HP massimi, tranne la lucertola.',
    colors: { sky: 0x5a2a2e, far: 0x3a1c22, ground: 0x2b1a1c, accent: 0xff7a2a, wheel: 0xc8402a },
  },
  prateria: {
    id: 'prateria', name: 'Prateria', hot: false,
    animalsUp: ['cane', 'capibara', 'furetto', 'riccio'], animalsDown: [],
    classesUp: ['guerriero', 'lanciere'], classesDown: [],
    special: null, specialDesc: 'Nessun effetto speciale: è il terreno neutro.',
    colors: { sky: 0xbfe3f5, far: 0x8cc66a, ground: 0x76b04f, accent: 0xf2e27a, wheel: 0x8cc040 },
  },
};

export const TERRAIN_IDS = Object.keys(TERRAINS);
