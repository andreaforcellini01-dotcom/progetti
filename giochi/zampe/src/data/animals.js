// Animali: statistiche base e tratto innato (dal documento di design).
// Per aggiungere un animale: una nuova voce qui + il suo sprite in sprites.js.
// "recruitable: false" = compare solo come nemico.

export const ANIMALS = {
  gatto: {
    id: 'gatto', name: 'Gatto', wild: 'Il gatto selvatico',
    stats: { hp: 80, att: 11, mag: 10, def: 7, spi: 8, spd: 14 },
    trait: { id: 'setteVite', name: 'Sette vite', desc: 'La prima volta che andrebbe KO resta a 1 HP (una volta per battaglia).' },
    recruitable: true,
  },
  cane: {
    id: 'cane', name: 'Cane', wild: 'Il cane selvatico',
    stats: { hp: 100, att: 12, mag: 6, def: 11, spi: 8, spd: 10 },
    trait: { id: 'branco', name: 'Branco', desc: '+5% danno per ogni alleato ancora in piedi.' },
    recruitable: true,
  },
  lucertola: {
    id: 'lucertola', name: 'Lucertola', wild: 'La lucertola selvatica',
    stats: { hp: 85, att: 10, mag: 9, def: 12, spi: 7, spd: 9 },
    trait: { id: 'sangueFreddo', name: 'Sangue freddo', desc: 'Nei terreni caldi (Deserto, Vulcano) recupera il 5% degli HP a inizio turno.' },
    recruitable: true,
  },
  foca: {
    id: 'foca', name: 'Foca', wild: 'La foca selvatica',
    stats: { hp: 95, att: 10, mag: 9, def: 9, spi: 10, spd: 9 },
    trait: { id: 'grasso', name: 'Strato di grasso', desc: 'Il primo colpo che subisce in ogni battaglia le fa metà danno.' },
    recruitable: true,
  },
  volpe: {
    id: 'volpe', name: 'Volpe', wild: 'La volpe selvatica',
    stats: { hp: 75, att: 12, mag: 11, def: 7, spi: 8, spd: 13 },
    trait: { id: 'astuzia', name: 'Astuzia', desc: 'La sua prima mossa d\'attacco in ogni battaglia fa +50% danno.' },
    recruitable: true,
  },
  procione: {
    id: 'procione', name: 'Procione', wild: 'Il procione selvatico',
    stats: { hp: 82, att: 10, mag: 10, def: 8, spi: 9, spd: 12 },
    trait: { id: 'lesto', name: 'Mani leste', desc: 'Se è in squadra, dopo ogni vittoria trovi il 25% di Croccantini in più.' },
    recruitable: true,
  },
  capibara: {
    id: 'capibara', name: 'Capibara', wild: 'Il capibara selvatico',
    stats: { hp: 105, att: 9, mag: 8, def: 10, spi: 11, spd: 6 },
    trait: { id: 'calma', name: 'Calma olimpica', desc: 'Non può essere né avvelenato né stordito.' },
    recruitable: true,
  },
  furetto: {
    id: 'furetto', name: 'Furetto', wild: 'Il furetto selvatico',
    stats: { hp: 70, att: 12, mag: 7, def: 7, spi: 7, spd: 15 },
    trait: { id: 'agilita', name: 'Agilità', desc: 'Se è più veloce di tutti gli avversari di almeno il 40%, agisce una seconda volta a fine round.' },
    recruitable: true,
  },
  axolotl: {
    id: 'axolotl', name: 'Axolotl', wild: 'L\'axolotl selvatico',
    stats: { hp: 78, att: 8, mag: 12, def: 8, spi: 11, spd: 9 },
    trait: { id: 'rigenerazione', name: 'Rigenerazione', desc: 'Recupera il 4% degli HP all\'inizio di ogni suo turno.' },
    recruitable: true,
  },
  riccio: {
    id: 'riccio', name: 'Riccio', wild: 'Il riccio selvatico',
    stats: { hp: 80, att: 10, mag: 7, def: 14, spi: 9, spd: 8 },
    trait: { id: 'aculei', name: 'Aculei', desc: 'Chi lo colpisce in mischia subisce il 15% del danno inflitto.' },
    recruitable: true,
  },
  tasso: {
    id: 'tasso', name: 'Tasso', wild: 'Il tasso',
    stats: { hp: 420, att: 16, mag: 6, def: 13, spi: 10, spd: 8 },
    trait: { id: 'corazza', name: 'Corazza', desc: 'Subisce il 20% di danni fisici in meno.' },
    recruitable: false,
  },
};

export const RECRUITABLE = Object.values(ANIMALS).filter(a => a.recruitable).map(a => a.id);
