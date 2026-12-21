// Albero dei talenti: uno per classe, vale per ogni animale di quella classe nella tua squadra.
// I talenti sono permanenti: si comprano con le Stelle guadagnate a fine run, vinta o persa.
//
// Forma (come il disegno): al centro la base, gia' sbloccata. Partono 4 rami, uno per statistica:
//   in alto Attacco (le classi magiche, che non lo usano, hanno HP), a destra Difesa,
//   in basso Magia (le classi fisiche hanno HP), a sinistra Spirito. La Velocita' non si potenzia.
// Ogni ramo ha 2 talenti di statistica; da ognuno partono 2 potenziamenti.
// Due dei potenziamenti sono specializzazioni (es. Mago di fuoco / Mago di ghiaccio): se ne sceglie una sola.
//
// Campi di fx (si sommano tra i talenti comprati):
//   stats: { att: 0.04 } statistiche in percentuale          crit: probabilita' di critico in piu'
//   ultStart: carica iniziale dell'ultimate (0-100)           ultRate: ultimate piu' veloce (0.15 = +15%)
//   terrUp: [terreni] +10% danno e cure li'                   terrUlt: [terreni] ultimate +25% di carica li'
//   softMalus: malus dei terreni dimezzati                     dmgUp: danno in piu' (0.15 = +15%)
//   lifesteal: si cura di questa quota del danno fatto         dodge: probabilita' di schivare
//   teamRegen: a fine round la squadra recupera questa quota   postHeal: HP in piu' recuperati dopo una vittoria
//   startShield: scudo iniziale (quota degli HP)               special: nome della specializzazione
//   moves: [{ id, add: { power: 0.1 }, set: { poison: 4 } }]  potenzia mosse (anche l'ultimate)
//   flags: [fury | lastStand | ultTwice | hunter | overheal | dissonance | thorns | thornsAll | critBig | stunImmune]

export const SPECIAL_MIN = 6; // talenti gia' presi nell'albero per poter scegliere la specializzazione
export const STAT_LABEL = { att: 'Attacco', def: 'Difesa', mag: 'Magia', spi: 'Spirito', hp: 'HP' };
export const STAT_SHORT = { att: 'ATT', def: 'DIF', mag: 'MAG', spi: 'SPI', hp: 'HP' };
const STAT_PCT = 3;

const PHYS = ['att', 'def', 'hp', 'spi'];  // alto, destra, basso, sinistra
const MAGIC = ['hp', 'def', 'mag', 'spi'];

const T = (id, name, cost, desc, fx) => ({ id, name, cost, desc, fx });
const S = (id, name, desc, fx) => ({ id, name, cost: 8, desc, fx: { ...fx, special: name }, special: true });
const mv = (id, add, set) => ({ id, add: add || {}, set: set || {} });

// Costruisce l'albero: per ogni ramo [[foglia, foglia], [foglia, foglia]] sotto i due talenti di statistica.
function tree(cls, order, leaves) {
  return {
    branches: order.map((stat, b) => ({
      stat,
      nodes: [1, 2].map(n => ({
        id: `${cls}_${stat}${n}`, name: `${STAT_LABEL[stat]} ${n === 1 ? 'I' : 'II'}`, cost: 1,
        desc: `${STAT_LABEL[stat]} +${STAT_PCT}%.`, fx: { stats: { [stat]: STAT_PCT / 100 } },
      })),
      leaves: leaves[b],
    })),
  };
}

// Potenziamenti comuni a tutte le classi (cambiano solo nome e id).
const crit = (id, name) => T(id, name, 3, 'Probabilità di critico +3%.', { crit: 0.03 });
const shield = (id, name) => T(id, name, 3, 'Ogni battaglia parte con uno scudo pari al 5% degli HP.', { startShield: 0.05 });
const ultRate = (id, name) => T(id, name, 3, 'L\'ultimate si carica il 10% più in fretta.', { ultRate: 0.1 });
const ultStart = (id, name) => T(id, name, 3, 'Ogni battaglia parte con l\'ultimate carica al 10%.', { ultStart: 10 });
const postHeal = (id, name) => T(id, name, 3, 'Dopo ogni battaglia vinta recupera il 5% degli HP in più.', { postHeal: 0.05 });
const soft = (id, name, which) => T(id, name, 3, `I malus dei terreni${which ? ` (${which})` : ''} sono dimezzati.`, { softMalus: true });
const terrUp = (id, name, list, label, heal) => T(id, name, 3, `In ${label} +10% danno${heal ? ' e cure' : ''}.`, { terrUp: list });
const terrUlt = (id, name, list, label) => T(id, name, 3, `In ${label} l'ultimate si carica il 25% più in fretta.`, { terrUlt: list });

export const TALENTS = {
  guerriero: tree('guerriero', PHYS, [
    // Attacco
    [[T('g_colpo', 'Colpo pesante', 4, 'Colpo fa il 110% invece del 100%.', { moves: [mv('colpo', { power: 0.1 })] }),
      T('g_fend', 'Fendente ampio', 4, 'Fendente fa l\'80% invece del 70%.', { moves: [mv('fendente', { power: 0.1 })] })],
     [crit('g_crit', 'Colpo da maestro'),
      S('g_berserker', 'Berserker', 'Diventa Berserker: fa il 15% di danno in più e Carica furiosa fa il 260%.',
        { dmgUp: 0.15, moves: [mv('caricaFuriosa', { power: 0.4 })] })]],
    // Difesa
    [[shield('g_scudo', 'Scudo di legno'),
      T('g_baluardo', 'Ultimo baluardo', 4, 'Una volta per battaglia, invece di andare KO resta con 1 HP.', { flags: ['lastStand'] })],
     [T('g_sfida', 'Sfida', 4, 'Provocazione cura anche l\'8% degli HP e dà +40% Difesa invece di +30%.', { moves: [mv('provocazione', null, { healPct: 0.08, defBuff: 0.4 })] }),
      S('g_paladino', 'Paladino', 'Diventa Paladino: ogni colpo lo cura del 30% del danno fatto e Carica furiosa cura anche tutta la squadra del 15%.',
        { lifesteal: 0.3, moves: [mv('caricaFuriosa', null, { teamHeal: 0.15 })] })]],
    // HP
    [[ultStart('g_adren', 'Adrenalina'), postHeal('g_tempra', 'Tempra')],
     [T('g_carica', 'Carica brutale', 4, 'Carica furiosa stordisce per 2 turni invece di 1.', { moves: [mv('caricaFuriosa', null, { stun: 2 })] }),
      T('g_furia', 'Furia', 4, 'Sotto metà degli HP fa il 25% di danno in più.', { flags: ['fury'] })]],
    // Spirito
    [[ultRate('g_grido', 'Grido di guerra'), soft('g_vet', 'Veterano')],
     [terrUp('g_monti', 'Spirito montano', ['montagna', 'foresta'], 'Montagna e Foresta'),
      terrUlt('g_lava', 'Furia del vulcano', ['vulcano', 'deserto'], 'Vulcano e Deserto')]],
  ]),

  mago: tree('mago', MAGIC, [
    // HP
    [[ultStart('m_conc', 'Concentrazione'), postHeal('m_vigore', 'Vigore')],
     [T('m_doppia', 'Doppia tempesta', 4, 'Tempesta arcana si può usare due volte per battaglia: la seconda fa il 60%.', { flags: ['ultTwice'] }),
      T('m_eco', 'Eco arcano', 4, 'Dardo magico colpisce anche un secondo nemico a caso, con metà della forza.', { moves: [mv('dardo', null, { echo: 0.5 })] })]],
    // Difesa
    [[shield('m_scudo', 'Aura protettiva'),
      T('m_mente', 'Mente salda', 4, 'Non può essere stordito né congelato.', { flags: ['stunImmune'] })],
     [T('m_barr', 'Barriera robusta', 4, 'Barriera vale il 180% della Magia invece del 150%.', { moves: [mv('barriera', null, { shield: 1.8 })] }),
      S('m_ghiaccio', 'Mago di ghiaccio', 'Diventa Mago di ghiaccio: Dardo magico congela il bersaglio con il 30% (salta il turno), Tempesta arcana congela ogni nemico con il 40% e Barriera vale il 50% in più.',
        { moves: [mv('dardo', null, { stunChance: 0.3, stunName: 'Congelato' }), mv('tempestaArcana', null, { stunChance: 0.4, stunName: 'Congelato' }), mv('barriera', { shield: 0.5 })] })]],
    // Magia
    [[T('m_dardo', 'Dardo affilato', 4, 'Dardo magico fa il 110% invece del 100%.', { moves: [mv('dardo', { power: 0.1 })] }),
      T('m_espl', 'Esplosione grande', 4, 'Esplosione fa il 70% invece del 60%.', { moves: [mv('esplosione', { power: 0.1 })] })],
     [crit('m_occhio', 'Occhio arcano'),
      S('m_fuoco', 'Mago di fuoco', 'Diventa Mago di fuoco: Dardo magico ed Esplosione bruciano per 2 turni (5% degli HP a turno) e Tempesta arcana fa il 220%.',
        { moves: [mv('dardo', null, { poison: 2, poisonName: 'Bruciato' }), mv('esplosione', null, { poison: 2, poisonName: 'Bruciato' }), mv('tempestaArcana', { power: 0.4 })] })]],
    // Spirito
    [[ultRate('m_medit', 'Meditazione'), soft('m_lana', 'Mantello di lana', 'Neve, Montagna')],
     [terrUlt('m_fiori', 'Fiori e lava', ['giardino', 'vulcano'], 'Giardino e Vulcano'),
      terrUp('m_citta', 'Studioso di città', ['citta', 'prateria'], 'Città e Prateria')]],
  ]),

  arciere: tree('arciere', PHYS, [
    // Attacco
    [[T('a_tiro', 'Tiro preciso', 4, 'Tiro fa il 110% invece del 100%.', { moves: [mv('tiro', { power: 0.1 })] }),
      T('a_veleno', 'Veleno forte', 4, 'Freccia avvelenata avvelena per 4 turni invece di 3.', { moves: [mv('frecciaAvvelenata', null, { poison: 4 })] })],
     [crit('a_lince', 'Occhio di lince'),
      S('a_cecchino', 'Cecchino', 'Diventa Cecchino: Tiro fa il 20% in più e ignora il 40% della Difesa; i suoi critici fanno il doppio del danno invece del 50% in più.',
        { flags: ['critBig'], moves: [mv('tiro', { power: 0.2 }, { ignoreDef: 0.4 })] })]],
    // Difesa
    [[shield('a_giaco', 'Giaco di cuoio'),
      T('a_schiva', 'Schivata', 4, 'Ha il 6% di probabilità di schivare i colpi.', { dodge: 0.06 })],
     [T('a_mira', 'Mira rapida', 4, 'Mira ha un turno di ricarica in meno.', { moves: [mv('mira', { cooldown: -1 })] }),
      S('a_trappole', 'Trappoliere', 'Diventa Trappoliere: anche Tiro avvelena per 2 turni; Freccia avvelenata avvelena per 5 turni e il suo veleno toglie il 7% degli HP invece del 5%.',
        { moves: [mv('tiro', null, { poison: 2 }), mv('frecciaAvvelenata', null, { poison: 5, poisonPct: 0.07 })] })]],
    // HP
    [[ultStart('a_adren', 'Adrenalina'), postHeal('a_resist', 'Resistenza')],
     [T('a_pioggia', 'Pioggia infinita', 4, 'Pioggia di frecce lancia 7 frecce invece di 5.', { moves: [mv('pioggiaDiFrecce', null, { hits: 7 })] }),
      T('a_caccia', 'Cacciatore', 4, 'Fa il 40% di danno in più ai nemici avvelenati.', { flags: ['hunter'] })]],
    // Spirito
    [[ultRate('a_respiro', 'Respiro calmo'), soft('a_urbano', 'Tiratore urbano', 'Città')],
     [terrUlt('a_falco', 'Occhio di falco', ['foresta', 'montagna'], 'Foresta e Montagna'),
      terrUp('a_vento', 'Vento del deserto', ['deserto', 'prateria'], 'Deserto e Prateria')]],
  ]),

  guaritore: tree('guaritore', MAGIC, [
    // HP
    [[ultStart('h_fede', 'Fede'), postHeal('h_salute', 'Salute')],
     [T('h_rinascita', 'Rinascita piena', 4, 'Rinascita rianima al 60% degli HP invece del 40% (o cura tutti del 45% invece del 35%).', { moves: [mv('rinascita', null, { revive: 0.6, healPct: 0.45 })] }),
      T('h_bened', 'Benedizione', 4, 'Cura dà anche +15% di danno per 2 turni all\'alleato curato.', { moves: [mv('cura', null, { buff: 0.15, turns: 2 })] })]],
    // Difesa
    [[shield('h_tunica', 'Tunica imbottita'),
      T('h_trabocca', 'Cura traboccante', 4, 'Le cure oltre gli HP massimi diventano uno scudo (metà del valore).', { flags: ['overheal'] })],
     [T('h_purezza', 'Purezza', 4, 'Purificazione ha un turno di ricarica in meno.', { moves: [mv('purificazione', { cooldown: -1 })] }),
      S('h_druido', 'Druido', 'Diventa Druido: a fine round tutta la squadra recupera il 4% degli HP; Luce avvelena per 2 turni.',
        { teamRegen: 0.04, moves: [mv('luce', null, { poison: 2 })] })]],
    // Magia
    [[T('h_luce', 'Luce intensa', 4, 'Luce fa il 100% invece del 90%.', { moves: [mv('luce', { power: 0.1 })] }),
      T('h_mani', 'Mani calde', 4, 'Cura vale il 210% della Magia invece del 180%.', { moves: [mv('cura', null, { heal: 2.1 })] })],
     [crit('h_grazia', 'Grazia'),
      S('h_sacerdote', 'Sacerdote', 'Diventa Sacerdote: Cura vale il 50% della Magia in più, Purificazione il 20% in più e Rinascita rianima tutti gli alleati KO.',
        { moves: [mv('cura', { heal: 0.5 }), mv('purificazione', { heal: 0.2 }), mv('rinascita', null, { reviveAll: true })] })]],
    // Spirito
    [[ultRate('h_preghiera', 'Preghiera'), soft('h_oasi', 'Oasi', 'Deserto, Vulcano')],
     [terrUlt('h_linfa', 'Linfa', ['foresta', 'giardino'], 'Foresta e Giardino'),
      terrUp('h_pellegrino', 'Pellegrino', ['neve', 'montagna'], 'Neve e Montagna', true)]],
  ]),

  bardo: tree('bardo', MAGIC, [
    // HP
    [[ultStart('b_preludio', 'Preludio'), postHeal('b_fiato', 'Fiato')],
     [T('b_finale', 'Gran finale', 4, 'Ballata eroica dura 4 turni e carica del 25% l\'ultimate degli alleati.', { moves: [mv('ballata', null, { turns: 4, chargeAll: 25 })] }),
      T('b_disso', 'Dissonanza', 4, 'I nemici indeboliti subiscono il 15% di danni in più da tutta la squadra.', { flags: ['dissonance'] })]],
    // Difesa
    [[shield('b_mantello', 'Mantello da viaggio'),
      T('b_danza', 'Passo di danza', 4, 'Ha il 6% di probabilità di schivare i colpi.', { dodge: 0.06 })],
     [T('b_cacofonia', 'Cacofonia', 4, 'Stonatura toglie il 30% di danno invece del 25%.', { moves: [mv('stonatura', null, { weaken: 0.3 })] }),
      S('b_oscuro', 'Cantore oscuro', 'Diventa Cantore oscuro: Stonatura toglie il 40% di danno e stordisce con il 25%; Nota acuta indebolisce del 15% per 2 turni.',
        { moves: [mv('stonatura', null, { weaken: 0.4, stunChance: 0.25 }), mv('nota', null, { weaken: 0.15, turns: 2 })] })]],
    // Magia
    [[T('b_acuto', 'Acuto', 4, 'Nota acuta fa il 110% invece del 100%.', { moves: [mv('nota', { power: 0.1 })] }),
      T('b_inno', 'Inno', 4, 'Canto di battaglia dà +25% di danno invece di +20%.', { moves: [mv('canto', null, { buff: 0.25 })] })],
     [crit('b_perfetta', 'Nota perfetta'),
      S('b_guerra', 'Cantore di guerra', 'Diventa Cantore di guerra: Canto di battaglia dà +35% di danno e dura 4 turni; Ballata eroica dà +40%.',
        { moves: [mv('canto', null, { buff: 0.35, turns: 4 }), mv('ballata', null, { buff: 0.4 })] })]],
    // Spirito
    [[ultRate('b_ritmo', 'Ritmo'), soft('b_sciarpa', 'Sciarpa', 'Neve')],
     [terrUp('b_coro', 'Coro di montagna', ['montagna', 'foresta'], 'Montagna e Foresta'),
      terrUlt('b_festival', 'Festival', ['citta', 'prateria'], 'Città e Prateria')]],
  ]),

  guardiano: tree('guardiano', PHYS, [
    // Attacco
    [[T('d_spallata', 'Spallata dura', 4, 'Spallata fa il 100% invece del 90%.', { moves: [mv('spallata', { power: 0.1 })] }),
      T('d_pietra', 'Pietra viva', 4, 'Pelle di pietra cura il 15% degli HP invece del 10%.', { moves: [mv('pelleDiPietra', null, { healPct: 0.15 })] })],
     [crit('d_peso', 'Peso massimo'),
      S('d_vendicatore', 'Vendicatore', 'Diventa Vendicatore: chi lo colpisce, anche con la magia, subisce il 25% del danno; Spallata fa il 130%.',
        { flags: ['thorns', 'thornsAll'], moves: [mv('spallata', { power: 0.4 })] })]],
    // Difesa
    [[shield('d_scorza', 'Scorza'),
      T('d_inamov', 'Inamovibile', 4, 'Non può essere stordito né congelato.', { flags: ['stunImmune'] })],
     [T('d_scorta', 'Scorta', 4, 'Proteggi dura 3 turni invece di 2.', { moves: [mv('proteggi', null, { guard: 3 })] }),
      S('d_baluardo', 'Baluardo', 'Diventa Baluardo: Pelle di pietra toglie il 60% dei danni, Fortezza dura 3 turni e ogni battaglia parte con uno scudo del 15% degli HP.',
        { startShield: 0.15, moves: [mv('pelleDiPietra', null, { harden: 0.6 }), mv('fortezza', null, { turns: 3 })] })]],
    // HP
    [[ultStart('d_pronto', 'Pronto a tutto'), postHeal('d_riposo', 'Sonno pesante')],
     [T('d_fortezza', 'Fortezza eterna', 4, 'Fortezza cura anche tutta la squadra del 10%.', { moves: [mv('fortezza', null, { healPct: 0.1 })] }),
      T('d_ultimo', 'Ultimo baluardo', 4, 'Una volta per battaglia, invece di andare KO resta con 1 HP.', { flags: ['lastStand'] })]],
    // Spirito
    [[ultRate('d_pazienza', 'Pazienza'), soft('d_radici', 'Radici', 'Giardino')],
     [terrUlt('d_roccia', 'Roccia', ['montagna', 'neve'], 'Montagna e Neve'),
      terrUp('d_sabbia', 'Muro di sabbia', ['deserto', 'vulcano'], 'Deserto e Vulcano', true)]],
  ]),
};

// Tutti i talenti di una classe, con il talento da cui dipendono.
export function talentList(cls) {
  const out = [];
  const t = TALENTS[cls];
  if (!t) return out;
  t.branches.forEach((br, b) => {
    br.nodes.forEach((n, i) => {
      out.push({ t: n, kind: 'stat', branch: b, index: i, parent: null });
      br.leaves[i].forEach((l, j) => out.push({ t: l, kind: l.special ? 'special' : 'leaf', branch: b, index: i, leaf: j, parent: n.id }));
    });
  });
  return out;
}

// Stelle a fine run (vinta o persa).
export const STARS = {
  perFloors: 2,   // 1 stella ogni 2 piani superati
  elite: 1,       // per ogni Élite (o sfidante) battuta
  boss: 3,
  win: 5,
};
