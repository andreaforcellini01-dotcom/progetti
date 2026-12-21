// Stato di una run: squadra, monete, mappa, salvataggio.
import { makeCharacter } from './stats.js';
import { CLASS_IDS } from '../data/classes.js';
import { TERRAIN_IDS } from '../data/terrains.js';
import { RECRUITABLE } from '../data/animals.js';
import { ECONOMY, WEAPONS } from '../data/items.js';

const SAVE_KEY = 'zampe.run.v1';
export const FLOORS = 11;           // piani normali, poi il boss
export const BOSS_FLOOR = FLOORS;
export const SIGHT = 3;             // nebbia: si vedono solo i prossimi 3 piani
const BASE_FLOORS = 7;              // la forza dei nemici e' tarata su una mappa da 7 piani

// Piano del boss di questa mappa (i salvataggi vecchi hanno mappe da 7 piani).
export const bossFloorOf = run => (run.map.nodes.find(n => n.type === 'boss') || { floor: BOSS_FLOOR }).floor;
// Quanto si e' avanti nella mappa, espresso come piano di una mappa da 7: i nemici crescono allo stesso ritmo
// qualunque sia la lunghezza della mappa.
export const depthOf = (run, floor) => floor * (BASE_FLOORS - 1) / Math.max(1, bossFloorOf(run) - 1);
// PE di ogni battaglia: su una mappa lunga ce ne sono di piu', quindi ognuna ne da' un po' meno.
export const xpScaleOf = run => (BASE_FLOORS - 1) / Math.max(BASE_FLOORS - 1, bossFloorOf(run) - 1);

export const pick = arr => arr[Math.floor(Math.random() * arr.length)];
export const randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

export const NODE_TYPES = {
  battaglia: { name: 'Battaglia', desc: '1-2 animali selvatici' },
  domatore: { name: 'Élite', desc: 'Nemici forti, tanti quanti i tuoi. Premi migliori' },
  shop: { name: 'Shop', desc: 'Cure, potenziamenti, armi' },
  evento: { name: 'Evento', desc: 'Una scena con una scelta' },
  riposo: { name: 'Riposo', desc: 'Cura o potenzia una mossa' },
  boss: { name: 'Boss', desc: 'Tasso guerriero, terreno Foresta' },
};

export function newRun(starterAnimal, starterClass) {
  return {
    version: 1,
    act: 1,
    team: [makeCharacter(starterAnimal, starterClass)],
    coins: ECONOMY.startCoins,
    removedTerrains: [],
    removeCount: 0,
    map: generateMap(),
    position: null,
    visited: [],
    log: { battles: 0, coins: 0, recruits: 0, elites: 0 },
    over: null, // 'win' | 'lose'
  };
}

// Niente shop nei primi piani: si arriva con pochi Croccantini e non si compra nulla.
const SHOP_FROM = 3;

function weightedType(floor) {
  const opts = [['battaglia', 45], ['evento', 22]];
  if (floor >= 3) opts.push(['domatore', 13]);
  if (floor >= SHOP_FROM) opts.push(['shop', 10]);
  if (floor >= 3) opts.push(['riposo', 10]);
  const tot = opts.reduce((s, o) => s + o[1], 0);
  let r = Math.random() * tot;
  for (const [t, w] of opts) { r -= w; if (r <= 0) return t; }
  return 'battaglia';
}

// Battaglie e domatori contano entrambi come combattimento.
const cat = t => (t === 'battaglia' || t === 'domatore' ? 'lotta' : t);

// Regole lungo qualsiasi percorso: niente due shop o due riposi di fila,
// al massimo 2 combattimenti di fila e 2 eventi di fila.
function allowed(type, tails) {
  const c = cat(type);
  return tails.every(([a, b]) => {
    if ((c === 'shop' || c === 'riposo') && b === c) return false;
    if (a === c && b === c) return false;
    return true;
  });
}

export const LANES = 3;

// Mappa a reticolo (ispirata a Pokelike): file da 3 e da 2 tappe alternate e sfalsate.
// Ogni tappa e' collegata alle vicine del piano sopra, quindi si hanno quasi sempre
// 2 strade e si puo' arrivare a qualsiasi colonna. I sentieri non si incrociano.
export function generateMap() {
  const nodes = [], edges = [];
  const grid = [];
  for (let f = 0; f < FLOORS; f++) {
    const wide = f % 2 === 0, n = wide ? LANES : LANES - 1;
    const row = [];
    for (let l = 0; l < n; l++) {
      const col = wide ? l : l + 0.5; // posizione in colonne (0..2)
      const p = (col + 0.5) / LANES + (Math.random() - 0.5) * 0.04;
      const node = { id: `n${f}_${l}`, floor: f, lane: col, p, type: null };
      nodes.push(node); row.push(node);
    }
    grid.push(row);
  }
  for (let f = 0; f < FLOORS - 1; f++) {
    const up = grid[f + 1];
    for (const node of grid[f]) {
      for (const m of up) if (Math.abs(m.lane - node.lane) === 0.5) edges.push([node.id, m.id]);
    }
  }
  const parents = id => edges.filter(e => e[1] === id).map(e => nodes.find(n => n.id === e[0]));

  // tipi, piano per piano, rispettando le regole per ogni percorso che arriva al nodo
  for (let f = 0; f < FLOORS; f++) {
    for (const node of grid[f]) {
      const ps = parents(node.id);
      node.tails = f === 0 ? [[null, null]]
        : ps.flatMap(pn => pn.tails.map(([, b]) => [b, cat(pn.type)]));
      let type;
      if (f === 0) type = 'battaglia';
      else if (f === FLOORS - 1) {
        // ultima fila prima del boss: due tappe vicine non sono mai dello stesso tipo
        const left = grid[f][grid[f].indexOf(node) - 1]?.type;
        const ok = t => allowed(t, node.tails) && t !== left;
        const calm = ['riposo', 'shop', 'evento'].filter(ok);
        type = calm.length ? pick(calm) : ['battaglia'].find(ok) || ['riposo', 'shop', 'evento', 'battaglia'].find(t => allowed(t, node.tails)) || 'evento';
      }
      else {
        for (let k = 0; k < 40 && !type; k++) { const t = weightedType(f); if (allowed(t, node.tails)) type = t; }
        type = type || ['evento', 'battaglia', 'riposo', 'shop'].find(t => (t !== 'shop' || f >= SHOP_FROM) && allowed(t, node.tails)) || 'evento';
      }
      node.type = type;
    }
  }
  // almeno uno shop nella prima meta' (piani 4-6) e uno nella seconda (piani 7-9), se le regole lo permettono
  for (const floors of [[4, 5, 3], [8, 7, 9]]) {
    if (floors.some(f => grid[f] && grid[f].some(n => n.type === 'shop'))) continue;
    for (const f of floors.filter(f => grid[f] && f < FLOORS - 1)) {
      const ok = grid[f].filter(n => n.type !== 'riposo' && n.type !== 'domatore' && allowed('shop', n.tails)
        && !edges.some(e => (e[0] === n.id || e[1] === n.id) && ['shop'].includes(nodes.find(m => m.id === (e[0] === n.id ? e[1] : e[0])).type)));
      if (ok.length) { pick(ok).type = 'shop'; break; }
    }
  }
  for (const n of nodes) delete n.tails;
  const boss = { id: 'boss', floor: BOSS_FLOOR, p: 0.5, type: 'boss' };
  nodes.push(boss);
  for (const a of grid[FLOORS - 1]) edges.push([a.id, boss.id]);
  return { nodes, edges };
}

export function reachableNodes(run) {
  if (!run.position) return run.map.nodes.filter(n => n.floor === 0).map(n => n.id);
  return run.map.edges.filter(e => e[0] === run.position).map(e => e[1]);
}

export function nodeById(run, id) {
  return run.map.nodes.find(n => n.id === id);
}

// ----- nemici -----
export function enemiesFor(run, node) {
  const f = depthOf(run, node.floor);
  if (node.type === 'boss') {
    return [makeCharacter('tasso', 'guerriero', { title: 'Boss' })];
  }
  if (node.type === 'domatore') {
    const scale = 0.72 + 0.04 * f;
    const pool = RECRUITABLE;
    // lo scontro élite porta tanti animali quanti ne hai tu (massimo 3)
    const size = Math.min(3, (run.team && run.team.length) || 2);
    return Array.from({ length: size }, () => {
      const cls = pick(CLASS_IDS);
      const common = Object.values(WEAPONS).filter(w => w.cls === cls && w.rarity === 'comune');
      return makeCharacter(pick(pool), cls, { scale, weapon: pick(common).id, title: 'élite' });
    });
  }
  // due selvatici solo dal piano 2 con almeno due compagni, o dal piano 4 in poi
  const teamSize = (run.team && run.team.length) || 1;
  const canTwo = (f >= 2 && teamSize >= 2) || f >= 4;
  const count = canTwo && Math.random() < 0.55 ? 2 : 1;
  // i primi due piani sono piu' facili: si parte da soli e senza ancora nessuna scelta fatta
  const early = node.floor === 0 ? 0.8 : node.floor === 1 ? 0.9 : 1;
  const scale = (0.62 + 0.055 * f + (count === 1 && f >= 2 ? 0.12 : 0)) * early;
  return Array.from({ length: count }, () =>
    makeCharacter(pick(RECRUITABLE), pick(CLASS_IDS), { scale, title: 'selvatico' }));
}

export function bossTerrain() { return 'foresta'; }

export function wheelTerrains(run) {
  return TERRAIN_IDS.filter(t => !run.removedTerrains.includes(t));
}

export function rewardCoins(type) {
  const [a, b] = ECONOMY.reward[type] || [0, 0];
  return randInt(a, b);
}

export function randomRecruit(hpRatio = 1, level = 1) {
  return makeCharacter(pick(RECRUITABLE), pick(CLASS_IDS), { hpRatio, level });
}

// ----- salvataggio -----
export function saveRun(run) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(run)); } catch (e) { /* storage non disponibile */ }
  try { window.claude?.hot?.snapshot?.(() => ({ run })); } catch (e) { /* ok */ }
}

export function loadRun() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const run = JSON.parse(raw);
    if (!run || run.version !== 1 || run.over) return null;
    // terreni non più esistenti (es. il Lago) spariscono dai salvataggi vecchi
    run.removedTerrains = (run.removedTerrains || []).filter(t => TERRAIN_IDS.includes(t));
    return run;
  } catch (e) { return null; }
}

export function clearRun() {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ok */ }
}
