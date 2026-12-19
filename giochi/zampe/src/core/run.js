// Stato di una run: squadra, monete, mappa, salvataggio.
import { makeCharacter } from './stats.js';
import { CLASS_IDS } from '../data/classes.js';
import { TERRAIN_IDS } from '../data/terrains.js';
import { RECRUITABLE } from '../data/animals.js';
import { ECONOMY, WEAPONS } from '../data/items.js';

const SAVE_KEY = 'zampe.run.v1';
export const FLOORS = 7;            // piani normali, poi il boss
export const BOSS_FLOOR = FLOORS;

export const pick = arr => arr[Math.floor(Math.random() * arr.length)];
export const randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

export const NODE_TYPES = {
  battaglia: { name: 'Battaglia', desc: '1-2 animali selvatici' },
  domatore: { name: 'Domatore', desc: 'Una squadra di 3 animali, più forte' },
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
    log: { battles: 0, coins: 0, recruits: 0 },
    over: null, // 'win' | 'lose'
  };
}

function weightedType(floor) {
  const opts = [['battaglia', 45], ['evento', 22]];
  if (floor >= 2) opts.push(['domatore', 13], ['shop', 10]);
  if (floor >= 3) opts.push(['riposo', 10]);
  const tot = opts.reduce((s, o) => s + o[1], 0);
  let r = Math.random() * tot;
  for (const [t, w] of opts) { r -= w; if (r <= 0) return t; }
  return 'battaglia';
}

export function generateMap() {
  const nodes = [], edges = [];
  const floors = [];
  for (let f = 0; f < FLOORS; f++) {
    const n = f === 0 ? 3 : randInt(2, 4);
    const row = [];
    for (let i = 0; i < n; i++) {
      let type = f === 0 ? 'battaglia' : weightedType(f);
      if (f === FLOORS - 1) type = i === 0 || Math.random() < 0.7 ? 'riposo' : 'shop';
      const node = { id: `n${f}_${i}`, floor: f, p: (i + 0.5) / n, type };
      nodes.push(node); row.push(node);
    }
    floors.push(row);
  }
  // almeno uno shop al piano 3, niente piani tutti uguali
  if (!floors[3].some(n => n.type === 'shop')) pick(floors[3]).type = 'shop';
  if (!floors[2].some(n => n.type === 'battaglia' || n.type === 'domatore')) floors[2][0].type = 'battaglia';
  const boss = { id: 'boss', floor: BOSS_FLOOR, p: 0.5, type: 'boss' };
  nodes.push(boss);

  for (let f = 0; f < FLOORS - 1; f++) {
    const next = floors[f + 1];
    for (const a of floors[f]) {
      const sorted = next.slice().sort((x, y) => Math.abs(x.p - a.p) - Math.abs(y.p - a.p));
      edges.push([a.id, sorted[0].id]);
      if (sorted[1] && Math.abs(sorted[1].p - a.p) < 0.4 && Math.random() < 0.6) edges.push([a.id, sorted[1].id]);
    }
    for (const b of next) {
      if (!edges.some(e => e[1] === b.id)) {
        const nearest = floors[f].slice().sort((x, y) => Math.abs(x.p - b.p) - Math.abs(y.p - b.p))[0];
        edges.push([nearest.id, b.id]);
      }
    }
  }
  for (const a of floors[FLOORS - 1]) edges.push([a.id, boss.id]);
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
  const f = node.floor;
  if (node.type === 'boss') {
    return [makeCharacter('tasso', 'guerriero', { title: 'Boss' })];
  }
  if (node.type === 'domatore') {
    const scale = 0.72 + 0.04 * f;
    const pool = ['gatto', 'cane', 'lucertola', 'riccio'];
    // il domatore porta tanti animali quanti ne hai tu (massimo 3)
    const size = Math.min(3, (run.team && run.team.length) || 2);
    return Array.from({ length: size }, () => {
      const cls = pick(CLASS_IDS);
      const common = Object.values(WEAPONS).filter(w => w.cls === cls && w.rarity === 'comune');
      return makeCharacter(pick(pool), cls, { scale, weapon: pick(common).id, title: 'del domatore' });
    });
  }
  // due selvatici solo dal piano 2 con almeno due compagni, o dal piano 4 in poi
  const teamSize = (run.team && run.team.length) || 1;
  const canTwo = (f >= 2 && teamSize >= 2) || f >= 4;
  const count = canTwo && Math.random() < 0.55 ? 2 : 1;
  const scale = 0.66 + 0.05 * f + (count === 1 && f >= 2 ? 0.12 : 0);
  return Array.from({ length: count }, () =>
    makeCharacter(pick(['gatto', 'cane', 'lucertola', 'riccio']), pick(CLASS_IDS), { scale, title: 'selvatico' }));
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
    return run && run.version === 1 && !run.over ? run : null;
  } catch (e) { return null; }
}

export function clearRun() {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ok */ }
}
