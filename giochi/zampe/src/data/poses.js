// Pose e movimenti degli animali: ogni posa e' una lista di piccole modifiche alla griglia di sprites.js.
// Operazioni (coordinate della griglia dell'animale):
//   ['px', x, y, 'abc']               scrive dei pixel ('.' cancella, ' ' lascia com'e')
//   ['mv', x0, y0, x1, y1, dx, dy]    sposta un rettangolo
//   ['cp', x0, y0, x1, y1, dx, dy]    come mv, ma senza cancellare l'originale (allunga)
//   ['rs', x0, x1, y0, [dx, ...]]     sposta in orizzontale una riga alla volta (code verticali)
//   ['cs', y0, y1, x0, [dy, ...]]     sposta in verticale una colonna alla volta (code orizzontali)
// hat / hand: spostamento [dx, dy] di cappello e arma.
//
// breath = riga del corpo che si "schiaccia" quando l'animale respira
// blink  = occhi chiusi
// acts   = i gesti da fermo: sequenza di pose (null = posa normale), ms per posa

const L = null; // posa normale
const p = (...ops) => ({ ops });

// code verticali: sinistra / destra
const catL = p(['rs', 0, 5, 6, [-1, -1, -1, 0, 0, 0, 0]]);
const catR = p(['rs', 0, 5, 6, [1, 1, 1, 1, 0, 0, 0]]);
const catR2 = p(['rs', 0, 5, 6, [2, 2, 2, 1, 1, 1, 0]]);
const dogR = p(['rs', 0, 5, 9, [2, 2, 1, 1, 0]]);
const dogL = p(['rs', 0, 5, 9, [-1, -1, -1, 0, 0]]);
const foxL = p(['rs', 0, 7, 6, [-2, -2, -1, -1, -1, 0, 0]]);
const foxR = p(['rs', 0, 7, 6, [2, 2, 2, 1, 1, 1, 0]]);
const racL = p(['rs', 0, 5, 6, [-1, -1, -1, -1, 0, 0, 0]]);
const racR = p(['rs', 0, 5, 6, [2, 2, 2, 1, 1, 1, 0]]);

export const POSES = {
  gatto: {
    breath: 18, blink: [['px', 21, 9, 'o'], ['px', 20, 10, 'kk'], ['px', 27, 9, 'o'], ['px', 25, 10, 'kk']],
    acts: [
      { name: 'coda', ms: 150, seq: [catL, L, catR, catR2, catR2, catR, L, catL] },
      { name: 'si lecca', ms: 170, seq: ['lick1', 'lick2', 'lick1', 'lick2', 'lick1'] },
    ],
    extra: {
      lick1: { eyes: true, ops: [['px', 22, 12, 'pp']] },
      lick2: { eyes: true, ops: [['px', 22, 12, 'pp'], ['px', 22, 13, 'pp']] },
    },
  },
  cane: {
    breath: 18, blink: [['px', 20, 8, 'b'], ['px', 25, 8, 'b'], ['px', 20, 9, 'kk'], ['px', 24, 9, 'kk']],
    acts: [
      { name: 'scodinzola', ms: 80, seq: [dogR, L, dogL, L, dogR, L, dogL, L, dogR, L, dogL, L] },
      { name: 'ansima', ms: 150, seq: ['pant1', 'pant2', 'pant1', 'pant2', 'pant1', 'pant2'] },
    ],
    extra: {
      pant1: { ops: [['px', 22, 14, 'pp']] },
      pant2: { ops: [['px', 22, 14, 'pp'], ['px', 22, 15, 'pp'], ...dogR.ops] },
    },
  },
  lucertola: {
    breath: 18, blink: [['px', 26, 12, 'gg'], ['px', 26, 13, 'kk']],
    acts: [
      { name: 'lingua', ms: 90, seq: ['in', 'in', L, 'out', L, 'out', L, 'in', 'in'] },
      { name: 'coda', ms: 150, seq: ['tail1', 'tail2', 'tail2', 'tail1', L] },
    ],
    extra: {
      in: { ops: [['px', 29, 16, '..']] },
      out: { ops: [['px', 31, 15, 'r'], ['px', 31, 17, 'r'], ['px', 31, 16, '.']] },
      tail1: { ops: [['cs', 18, 23, 1, [-1, -1, -1, 0, 0]]] },
      tail2: { ops: [['cs', 17, 23, 1, [-3, -2, -2, -1, -1, 0]]] },
    },
  },
  foca: {
    breath: 17, blink: [['px', 21, 10, 'gg'], ['px', 21, 11, 'kk']],
    acts: [
      { name: 'batte la pinna', ms: 110, seq: ['fin', L, 'fin', L, 'fin', L] },
      { name: 'coda', ms: 130, seq: ['tail1', 'tail2', 'tail2', 'tail1', L] },
    ],
    extra: {
      fin: { ops: [['mv', 23, 22, 27, 25, 1, -2]] },
      tail1: { ops: [['cs', 20, 26, 0, [-1, -1, -1, 0]]] },
      tail2: { ops: [['cs', 19, 26, 0, [-2, -2, -1, -1, 0]]] },
    },
  },
  volpe: {
    breath: 18, blink: [['px', 21, 9, 'o'], ['px', 21, 10, 'kk'], ['px', 25, 9, 'kk']],
    acts: [
      { name: 'coda', ms: 130, seq: [foxL, foxL, L, foxR, foxR, L, foxL, L] },
      { name: 'annusa', ms: 100, seq: ['sniff', L, 'sniff', L, 'sniff'] },
    ],
    extra: { sniff: { ops: [['px', 31, 10, 'd'], ['px', 31, 11, 'k'], ['px', 29, 12, 'k..']] } },
  },
  procione: {
    breath: 19, blink: [['px', 18, 11, 'd'], ['px', 24, 11, 'd']],
    acts: [
      { name: 'si guarda intorno', ms: 260, seq: ['look', 'look', L, 'look', L] },
      { name: 'coda', ms: 140, seq: [racL, L, racR, racR, L, racL] },
    ],
    extra: { look: { ops: [['px', 18, 11, 'kw'], ['px', 24, 11, 'kw']] } },
  },
  capibara: {
    breath: 19, blink: [['px', 23, 11, 'bb'], ['px', 23, 12, 'kk']],
    acts: [
      { name: 'mastica', ms: 160, seq: ['chew', L, 'chew', L, 'chew', L, 'chew'] },
      { name: 'si appisola', ms: 420, seq: ['nap', 'nap', 'nap'] },
    ],
    extra: {
      chew: { ops: [['px', 27, 15, 'bbb'], ['px', 26, 16, 'BBB'], ['px', 29, 16, 'k'], ['px', 27, 17, 'bk']] },
      nap: { eyes: true, ops: [['mv', 18, 7, 31, 18, 0, 1]], hat: [0, 1] },
    },
  },
  furetto: {
    breath: 16, blink: [['px', 26, 12, 'd']],
    acts: [
      { name: 'annusa', ms: 90, seq: ['sniff', L, 'sniff', L, 'sniff', L] },
      { name: 'coda', ms: 110, seq: ['tail1', 'tail2', 'tail1', L, 'tail1', 'tail2', 'tail1'] },
    ],
    extra: {
      sniff: { ops: [['px', 30, 13, 'p'], ['px', 30, 14, 'c'], ['px', 31, 13, 'k']] },
      tail1: { ops: [['cs', 17, 22, 0, [-1, -1, 0]]] },
      tail2: { ops: [['cs', 16, 22, 0, [-2, -2, -1, 0]]] },
    },
  },
  axolotl: {
    breath: 18, blink: [['px', 19, 15, 'pp'], ['px', 25, 15, 'pp']],
    acts: [
      { name: 'branchie', ms: 130, seq: ['gillUp', L, 'gillDown', L, 'gillUp', L, 'gillDown', L] },
      { name: 'coda', ms: 140, seq: ['tail1', 'tail2', 'tail1', L] },
    ],
    extra: {
      gillUp: { ops: [['mv', 14, 14, 16, 16, 0, -1], ['mv', 29, 14, 31, 16, 0, -1], ['mv', 16, 11, 18, 11, -1, 0], ['mv', 27, 11, 28, 11, 1, 0]] },
      gillDown: { ops: [['mv', 14, 14, 16, 16, 0, 1], ['mv', 29, 14, 31, 16, 0, 1]] },
      tail1: { ops: [['cs', 19, 23, 0, [-1, -1, -1, 0]]] },
      tail2: { ops: [['cs', 17, 23, 0, [-2, -2, -2, -1, 0]]] },
    },
  },
  riccio: {
    breath: 22, blink: [['px', 21, 18, 'f'], ['px', 20, 19, 'kk']],
    acts: [
      { name: 'rizza gli aculei', ms: 110, seq: ['spike', 'spike', L, 'spike', 'spike', L] },
      { name: 'annusa', ms: 100, seq: ['sniff', L, 'sniff', L, 'sniff'] },
    ],
    extra: {
      spike: { ops: [['cp', 4, 9, 20, 13, 0, -1], ['cp', 2, 14, 5, 21, -1, 0]], hat: [0, -1] },
      sniff: { ops: [['px', 27, 19, 'k'], ['px', 27, 20, '.']] },
    },
  },
  tasso: {
    breath: 17, blink: [['px', 20, 9, 'd'], ['px', 27, 9, 'd']],
    acts: [
      { name: 'batte la zampa', ms: 110, seq: ['paw', 'paw', L, 'paw', 'paw', L] },
      { name: 'ringhia', ms: 90, seq: ['growl', L, 'growl', L, 'growl', L, 'growl'] },
    ],
    extra: {
      paw: { ops: [['mv', 17, 24, 21, 27, 1, -2]] },
      growl: { ops: [['px', 22, 14, 'kkkk']], hat: [0, 0] },
    },
  },
  corvo: {
    breath: 20, blink: [['px', 21, 8, 'bb'], ['px', 22, 9, 'b']],
    acts: [
      { name: 'la moneta brilla', ms: 110, seq: ['g1', 'g2', 'g3', L] },
      { name: 'coda', ms: 150, seq: ['tail', L, 'tail', L] },
    ],
    extra: {
      g1: { ops: [['px', 28, 12, 'y'], ['px', 27, 13, 'w']] },
      g2: { ops: [['px', 27, 12, 'www'], ['px', 28, 13, 'w']] },
      g3: { ops: [['px', 28, 12, 'y'], ['px', 29, 14, 'w']] },
      tail: { ops: [['cs', 18, 23, 0, [-1, -1, -1, 0]]] },
    },
  },
};

// Pose di battaglia, uguali per tutti gli animali. lean = quanto si inclina il corpo (pixel in cima alla testa);
// weapon = [dx, dy, gradi] dell'arma, per classe se serve.
export const BATTLE_POSES = {
  wind: { lean: -3, weapon: { guerriero: [-3, -2, -50], guardiano: [-3, 0, 0], arciere: [2, -2, 0], mago: [0, -4, -20], guaritore: [0, -4, -20], bardo: [0, -2, -15] } },
  strike: { lean: 4, weapon: { guerriero: [2, 1, 90], guardiano: [5, -1, 0], arciere: [4, -2, 0], mago: [3, -2, 45], guaritore: [3, -2, 45], bardo: [2, -1, 20] } },
  cast: { lean: -1, weapon: { guerriero: [0, -7, 0], guardiano: [0, -7, 0], arciere: [1, -5, 0], mago: [0, -7, 0], guaritore: [0, -7, 0], bardo: [0, -4, -15] } },
  hurt: { lean: -4, eyes: true, weapon: { guerriero: [-1, 0, -20], guardiano: [-1, 1, 0], arciere: [-1, 1, 0], mago: [-1, 0, -20], guaritore: [-1, 0, -20], bardo: [-1, 1, 0] } },
  // front = l'arma sta almeno tot pixel davanti alla testa, cosi' non copre il muso
  // solo guerriero: spada alzata dietro la testa, a meta' colpo, a colpo finito, piantata a terra, urlo
  raise: { lean: -2, front: 3, weapon: { guerriero: [4, -8, 12] } },
  cut1: { lean: 3, front: 3, weapon: { guerriero: [2, -5, 40] } },
  cut2: { lean: 5, weapon: { guerriero: [3, 1, 125] } },
  plant: { lean: 3, weapon: { guerriero: [4, -4, 180] } },
  roar: { lean: 5, eyes: true, weapon: { guerriero: [3, -4, 180] } },
  // mago: bastone alzato, puntato in avanti, battuto a terra
  aloft: { lean: -1, front: 5, weapon: { mago: [3, -8, 10] } },
  point: { lean: 3, front: 3, weapon: { mago: [2, -5, 70] } },
  tap: { lean: 2, eyes: true, front: 2, weapon: { mago: [2, 2, 0] } },
  // arciere: arco teso, rilascio, e gli stessi verso il cielo. drawn = si usa il disegno dell'arco teso
  draw: { lean: -2, front: 6, drawn: true, weapon: { arciere: [1, -4, 0] } },
  loose: { lean: 2, front: 6, weapon: { arciere: [1, -4, 0] } },
  drawUp: { lean: -4, front: 6, drawn: true, weapon: { arciere: [1, -5, -45] } },
  looseUp: { lean: -2, front: 6, weapon: { arciere: [1, -5, -45] } },
};
