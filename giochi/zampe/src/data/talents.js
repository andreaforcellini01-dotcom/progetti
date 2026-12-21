// Albero dei talenti: uno per classe, vale per ogni animale di quella classe nella tua squadra.
// I talenti sono permanenti: si comprano con le Stelle guadagnate a fine run, vinta o persa.
//
// 5 livelli. Per sbloccare un livello servono almeno 2 talenti del livello prima.
// All'ultimo livello si sceglie un solo talento tra due.
//
// Campi di fx (si sommano tra i talenti comprati):
//   stats: { att: 0.04, hp: 0.04 ... }  statistiche in percentuale (0.04 = +4%)
//   crit: probabilita' di critico in piu'          ultStart: carica iniziale dell'ultimate (0-100)
//   ultRate: ultimate piu' veloce (0.2 = +20%)     terrUlt: [terreni] ultimate +25% di carica li'
//   terrUp: [terreni] +10% danno e cure li'        softMalus: i malus dei terreni sono dimezzati
//   move: { id, add: { power: 0.15 }, set: { poison: 4 } }  potenzia una mossa (anche l'ultimate)
//   flag: fury | lastStand | ultTwice | hunter | overheal | dissonance | thorns  (effetti speciali)

export const TALENT_COST = [1, 2, 3, 4, 6];
export const TALENT_LEVEL_NAMES = ['Statistiche', 'Statistiche avanzate', 'Mosse', 'Terreni', 'Talento finale'];
export const TALENT_NEED = 2; // talenti del livello prima che servono per sbloccare il successivo

const stat = (id, name, stats, desc) => ({ id, name, desc, fx: { stats } });

export const TALENTS = {
  guerriero: [
    [stat('g1a', 'Forza', { att: 0.04 }, 'Attacco +4%.'),
      stat('g1b', 'Corazza', { def: 0.04 }, 'Difesa +4%.'),
      stat('g1c', 'Tempra', { hp: 0.04 }, 'HP +4%.')],
    [{ id: 'g2a', name: 'Colpo da maestro', desc: 'Probabilità di critico +4%.', fx: { crit: 0.04 } },
      { id: 'g2b', name: 'Adrenalina', desc: 'Ogni battaglia parte con l\'ultimate carica al 15%.', fx: { ultStart: 15 } },
      stat('g2c', 'Passo svelto', { spd: 0.03, spi: 0.03 }, 'Velocità +3% e Spirito +3%.')],
    [{ id: 'g3a', name: 'Colpo pesante', desc: 'Colpo fa il 110% invece del 100%.', fx: { move: { id: 'colpo', add: { power: 0.1 } } } },
      { id: 'g3b', name: 'Fendente ampio', desc: 'Fendente fa l\'80% invece del 70%.', fx: { move: { id: 'fendente', add: { power: 0.1 } } } },
      { id: 'g3c', name: 'Sfida', desc: 'Provocazione cura anche l\'8% degli HP e dà +40% Difesa invece di +30%.', fx: { move: { id: 'provocazione', set: { healPct: 0.08, defBuff: 0.4 } } } }],
    [{ id: 'g4a', name: 'Spirito montano', desc: 'In Montagna e Foresta +10% danno.', fx: { terrUp: ['montagna', 'foresta'] } },
      { id: 'g4b', name: 'Furia del vulcano', desc: 'Nel Vulcano e nel Deserto +10% danno.', fx: { terrUp: ['vulcano', 'deserto'] } },
      { id: 'g4c', name: 'Veterano', desc: 'I malus dei terreni sono dimezzati.', fx: { softMalus: true } }],
    [{ id: 'g5a', name: 'Furia', desc: 'Sotto metà degli HP fa il 25% di danno in più.', fx: { flag: 'fury' } },
      { id: 'g5b', name: 'Ultimo baluardo', desc: 'Una volta per battaglia, invece di andare KO resta con 1 HP.', fx: { flag: 'lastStand' } }],
  ],
  mago: [
    [stat('m1a', 'Studio', { mag: 0.04 }, 'Magia +4%.'),
      stat('m1b', 'Vigore', { hp: 0.04 }, 'HP +4%.'),
      stat('m1c', 'Meditazione', { spi: 0.04 }, 'Spirito +4%.')],
    [{ id: 'm2a', name: 'Occhio arcano', desc: 'Probabilità di critico +4%.', fx: { crit: 0.04 } },
      stat('m2b', 'Riflessi', { spd: 0.03, def: 0.03 }, 'Velocità +3% e Difesa +3%.'),
      { id: 'm2c', name: 'Concentrazione', desc: 'L\'ultimate si carica il 15% più in fretta.', fx: { ultRate: 0.15 } }],
    [{ id: 'm3a', name: 'Dardo affilato', desc: 'Dardo magico fa il 110% invece del 100%.', fx: { move: { id: 'dardo', add: { power: 0.1 } } } },
      { id: 'm3b', name: 'Esplosione grande', desc: 'Esplosione fa il 70% invece del 60%.', fx: { move: { id: 'esplosione', add: { power: 0.1 } } } },
      { id: 'm3c', name: 'Barriera robusta', desc: 'Barriera vale il 180% della Magia invece del 150%.', fx: { move: { id: 'barriera', set: { shield: 1.8 } } } }],
    [{ id: 'm4a', name: 'Fiori e lava', desc: 'In Giardino e Vulcano l\'ultimate si carica il 25% più in fretta.', fx: { terrUlt: ['giardino', 'vulcano'] } },
      { id: 'm4b', name: 'Mantello di lana', desc: 'I malus dei terreni (Neve, Montagna) sono dimezzati.', fx: { softMalus: true } },
      { id: 'm4c', name: 'Studioso di città', desc: 'In Città e Prateria +10% danno.', fx: { terrUp: ['citta', 'prateria'] } }],
    [{ id: 'm5a', name: 'Doppia tempesta', desc: 'Tempesta arcana si può usare due volte per battaglia: la seconda fa il 60%.', fx: { flag: 'ultTwice' } },
      { id: 'm5b', name: 'Eco arcano', desc: 'Dardo magico colpisce anche un secondo nemico a caso, con metà della forza.', fx: { move: { id: 'dardo', set: { echo: 0.5 } } } }],
  ],
  arciere: [
    [stat('a1a', 'Braccio forte', { att: 0.04 }, 'Attacco +4%.'),
      stat('a1b', 'Piedi leggeri', { spd: 0.04 }, 'Velocità +4%.'),
      stat('a1c', 'Resistenza', { hp: 0.04 }, 'HP +4%.')],
    [{ id: 'a2a', name: 'Occhio di lince', desc: 'Probabilità di critico +4%.', fx: { crit: 0.04 } },
      stat('a2b', 'Giaco di cuoio', { def: 0.03, spi: 0.03 }, 'Difesa +3% e Spirito +3%.'),
      { id: 'a2c', name: 'Adrenalina', desc: 'Ogni battaglia parte con l\'ultimate carica al 15%.', fx: { ultStart: 15 } }],
    [{ id: 'a3a', name: 'Tiro preciso', desc: 'Tiro fa il 110% invece del 100%.', fx: { move: { id: 'tiro', add: { power: 0.1 } } } },
      { id: 'a3b', name: 'Veleno forte', desc: 'Freccia avvelenata avvelena per 4 turni invece di 3.', fx: { move: { id: 'frecciaAvvelenata', set: { poison: 4 } } } },
      { id: 'a3c', name: 'Mira rapida', desc: 'Mira ha un turno di ricarica in meno.', fx: { move: { id: 'mira', add: { cooldown: -1 } } } }],
    [{ id: 'a4a', name: 'Occhio di falco', desc: 'In Foresta e Montagna l\'ultimate si carica il 25% più in fretta.', fx: { terrUlt: ['foresta', 'montagna'] } },
      { id: 'a4b', name: 'Vento del deserto', desc: 'Nel Deserto e in Prateria +10% danno.', fx: { terrUp: ['deserto', 'prateria'] } },
      { id: 'a4c', name: 'Tiratore urbano', desc: 'I malus dei terreni (Città) sono dimezzati.', fx: { softMalus: true } }],
    [{ id: 'a5a', name: 'Pioggia infinita', desc: 'Pioggia di frecce lancia 7 frecce invece di 5.', fx: { move: { id: 'pioggiaDiFrecce', set: { hits: 7 } } } },
      { id: 'a5b', name: 'Cacciatore', desc: 'Fa il 40% di danno in più ai nemici avvelenati.', fx: { flag: 'hunter' } }],
  ],
  guaritore: [
    [stat('h1a', 'Preghiera', { mag: 0.04 }, 'Magia +4%.'),
      stat('h1b', 'Calma', { spi: 0.04 }, 'Spirito +4%.'),
      stat('h1c', 'Salute', { hp: 0.04 }, 'HP +4%.')],
    [stat('h2a', 'Passo lieve', { spd: 0.04 }, 'Velocità +4%.'),
      stat('h2b', 'Tunica imbottita', { def: 0.04 }, 'Difesa +4%.'),
      { id: 'h2c', name: 'Fede', desc: 'L\'ultimate si carica il 15% più in fretta.', fx: { ultRate: 0.15 } }],
    [{ id: 'h3a', name: 'Luce intensa', desc: 'Luce fa il 100% invece del 90%.', fx: { move: { id: 'luce', add: { power: 0.1 } } } },
      { id: 'h3b', name: 'Mani calde', desc: 'Cura vale il 210% della Magia invece del 180%.', fx: { move: { id: 'cura', set: { heal: 2.1 } } } },
      { id: 'h3c', name: 'Purezza', desc: 'Purificazione ha un turno di ricarica in meno.', fx: { move: { id: 'purificazione', add: { cooldown: -1 } } } }],
    [{ id: 'h4a', name: 'Oasi', desc: 'I malus dei terreni (Deserto, Vulcano) sono dimezzati.', fx: { softMalus: true } },
      { id: 'h4b', name: 'Linfa', desc: 'In Foresta e Giardino l\'ultimate si carica il 25% più in fretta.', fx: { terrUlt: ['foresta', 'giardino'] } },
      { id: 'h4c', name: 'Pellegrino', desc: 'In Neve e Montagna +10% danno e cure.', fx: { terrUp: ['neve', 'montagna'] } }],
    [{ id: 'h5a', name: 'Miracolo', desc: 'Rinascita rianima tutti gli alleati KO, non solo uno.', fx: { move: { id: 'rinascita', set: { reviveAll: true } } } },
      { id: 'h5b', name: 'Cura traboccante', desc: 'Le cure oltre gli HP massimi diventano uno scudo (metà del valore).', fx: { flag: 'overheal' } }],
  ],
  bardo: [
    [stat('b1a', 'Voce potente', { mag: 0.04 }, 'Magia +4%.'),
      stat('b1b', 'Ritmo', { spd: 0.04 }, 'Velocità +4%.'),
      stat('b1c', 'Fiato', { hp: 0.04 }, 'HP +4%.')],
    [{ id: 'b2a', name: 'Nota perfetta', desc: 'Probabilità di critico +4%.', fx: { crit: 0.04 } },
      stat('b2b', 'Mantello da viaggio', { spi: 0.03, def: 0.03 }, 'Spirito +3% e Difesa +3%.'),
      { id: 'b2c', name: 'Preludio', desc: 'Ogni battaglia parte con l\'ultimate carica al 15%.', fx: { ultStart: 15 } }],
    [{ id: 'b3a', name: 'Acuto', desc: 'Nota acuta fa il 110% invece del 100%.', fx: { move: { id: 'nota', add: { power: 0.1 } } } },
      { id: 'b3b', name: 'Inno', desc: 'Canto di battaglia dà +25% di danno invece di +20%.', fx: { move: { id: 'canto', set: { buff: 0.25 } } } },
      { id: 'b3c', name: 'Cacofonia', desc: 'Stonatura toglie il 30% di danno invece del 25%.', fx: { move: { id: 'stonatura', set: { weaken: 0.3 } } } }],
    [{ id: 'b4a', name: 'Coro di montagna', desc: 'In Montagna e Foresta +10% danno.', fx: { terrUp: ['montagna', 'foresta'] } },
      { id: 'b4b', name: 'Sciarpa', desc: 'I malus dei terreni (Neve) sono dimezzati.', fx: { softMalus: true } },
      { id: 'b4c', name: 'Festival', desc: 'In Città e Prateria l\'ultimate si carica il 25% più in fretta.', fx: { terrUlt: ['citta', 'prateria'] } }],
    [{ id: 'b5a', name: 'Gran finale', desc: 'Ballata eroica dura 4 turni e carica del 25% l\'ultimate degli alleati.', fx: { move: { id: 'ballata', set: { turns: 4, chargeAll: 25 } } } },
      { id: 'b5b', name: 'Dissonanza', desc: 'I nemici indeboliti subiscono il 15% di danni in più da tutta la squadra.', fx: { flag: 'dissonance' } }],
  ],
  guardiano: [
    [stat('d1a', 'Scorza', { hp: 0.04 }, 'HP +4%.'),
      stat('d1b', 'Muraglia', { def: 0.04 }, 'Difesa +4%.'),
      stat('d1c', 'Pazienza', { spi: 0.04 }, 'Spirito +4%.')],
    [stat('d2a', 'Peso massimo', { att: 0.04 }, 'Attacco +4%.'),
      stat('d2b', 'Passo sicuro', { spd: 0.03, hp: 0.03 }, 'Velocità +3% e HP +3%.'),
      { id: 'd2c', name: 'Pronto a tutto', desc: 'Ogni battaglia parte con l\'ultimate carica al 15%.', fx: { ultStart: 15 } }],
    [{ id: 'd3a', name: 'Spallata dura', desc: 'Spallata fa il 100% invece del 90%.', fx: { move: { id: 'spallata', add: { power: 0.1 } } } },
      { id: 'd3b', name: 'Scorta', desc: 'Proteggi dura 3 turni invece di 2.', fx: { move: { id: 'proteggi', set: { guard: 3 } } } },
      { id: 'd3c', name: 'Pietra viva', desc: 'Pelle di pietra cura il 15% degli HP invece del 10%.', fx: { move: { id: 'pelleDiPietra', set: { healPct: 0.15 } } } }],
    [{ id: 'd4a', name: 'Radici', desc: 'I malus dei terreni (Giardino) sono dimezzati.', fx: { softMalus: true } },
      { id: 'd4b', name: 'Roccia', desc: 'In Montagna e Neve l\'ultimate si carica il 25% più in fretta.', fx: { terrUlt: ['montagna', 'neve'] } },
      { id: 'd4c', name: 'Muro di sabbia', desc: 'Nel Deserto e nel Vulcano +10% danno e cure.', fx: { terrUp: ['deserto', 'vulcano'] } }],
    [{ id: 'd5a', name: 'Fortezza eterna', desc: 'Fortezza dura 3 turni e cura tutta la squadra del 10%.', fx: { move: { id: 'fortezza', set: { turns: 3, healPct: 0.1 } } } },
      { id: 'd5b', name: 'Spine', desc: 'Chi lo colpisce con un attacco fisico subisce il 25% del danno.', fx: { flag: 'thorns' } }],
  ],
};

// Stelle a fine run (vinta o persa).
export const STARS = {
  perFloors: 2,   // 1 stella ogni 2 piani superati
  elite: 1,       // per ogni Élite (o sfidante) battuta
  boss: 3,
  win: 5,
};
