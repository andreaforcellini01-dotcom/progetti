// Progressi permanenti tra una run e l'altra: Stelle e talenti comprati.
// Sta in un salvataggio a parte, che non si cancella a fine run.
import { TALENTS, SPECIAL_MIN, STARS, talentList } from '../data/talents.js';

const META_KEY = 'zampe.meta.v1';
const TREE_VERSION = 2; // forma dell'albero: se cambia, i talenti vecchi si rimborsano
const fresh = () => ({ version: 1, tree: TREE_VERSION, stars: 0, earned: 0, runs: 0, wins: 0, talents: {} });

let meta = null;
const cache = {};

function load() {
  try {
    const raw = globalThis.localStorage && localStorage.getItem(META_KEY);
    const m = raw ? JSON.parse(raw) : null;
    if (m && m.version === 1) {
      const out = { ...fresh(), ...m, talents: m.talents || {} };
      // albero cambiato: tutte le stelle spese tornano disponibili
      if (m.tree !== TREE_VERSION) { out.tree = TREE_VERSION; out.talents = {}; out.stars = Math.max(out.stars, out.earned); }
      return out;
    }
  } catch (e) { /* storage non disponibile o salvataggio rovinato */ }
  return fresh();
}

export function getMeta() {
  if (!meta) meta = load();
  return meta;
}

export function saveMeta() {
  try { globalThis.localStorage && localStorage.setItem(META_KEY, JSON.stringify(getMeta())); } catch (e) { /* ok */ }
}

// Per le simulazioni: imposta talenti e stelle senza toccare il salvataggio.
export function setMeta(m) {
  meta = { ...fresh(), ...m };
  for (const k of Object.keys(cache)) delete cache[k];
}

export const ownedOf = cls => getMeta().talents[cls] || [];
export const findTalent = (cls, id) => talentList(cls).find(x => x.t.id === id) || null;
export const specialOf = cls => { const s = talentList(cls).find(x => x.kind === 'special' && ownedOf(cls).includes(x.t.id)); return s ? s.t : null; };

// Stato di un talento: 'owned' | 'open' (si puo' comprare) | 'poor' (mancano stelle) | 'locked' | 'needMore' | 'excluded'.
export function talentState(cls, id) {
  const owned = ownedOf(cls);
  if (owned.includes(id)) return 'owned';
  const f = findTalent(cls, id);
  if (!f) return 'locked';
  if (f.parent && !owned.includes(f.parent)) return 'locked';
  if (f.kind === 'special') {
    if (specialOf(cls)) return 'excluded';
    if (owned.length < SPECIAL_MIN) return 'needMore';
  }
  return getMeta().stars >= f.t.cost ? 'open' : 'poor';
}

export function buyTalent(cls, id) {
  if (talentState(cls, id) !== 'open') return false;
  const m = getMeta();
  m.stars -= findTalent(cls, id).t.cost;
  m.talents[cls] = [...ownedOf(cls), id];
  delete cache[cls];
  saveMeta();
  return true;
}

const costOf = (cls, id) => { const f = findTalent(cls, id); return f ? f.t.cost : 0; };
export const spentOn = cls => ownedOf(cls).reduce((s, id) => s + costOf(cls, id), 0);
// costo dell'albero completo (una sola specializzazione)
export const treeCost = cls => {
  const list = talentList(cls);
  return list.filter(x => x.kind !== 'special').reduce((s, x) => s + x.t.cost, 0) + Math.max(0, ...list.filter(x => x.kind === 'special').map(x => x.t.cost));
};

// Azzera l'albero di una classe e restituisce tutte le stelle spese.
export function resetTree(cls) {
  const back = spentOn(cls);
  if (!ownedOf(cls).length) return 0;
  const m = getMeta();
  m.stars += back;
  m.talents[cls] = [];
  delete cache[cls];
  saveMeta();
  return back;
}

// Effetti sommati dei talenti comprati per una classe.
const NUMS = ['crit', 'ultStart', 'ultRate', 'dmgUp', 'lifesteal', 'dodge', 'teamRegen', 'postHeal', 'startShield'];
const blank = () => ({ stats: {}, crit: 0, ultStart: 0, ultRate: 0, dmgUp: 0, lifesteal: 0, dodge: 0, teamRegen: 0, postHeal: 0, startShield: 0,
  terrUp: [], terrUlt: [], softMalus: false, moves: {}, flags: {}, special: null });
const EMPTY = Object.freeze(blank());
export const NO_TALENTS = EMPTY;

export function talentFx(cls) {
  if (cache[cls]) return cache[cls];
  const owned = ownedOf(cls);
  if (!owned.length) return (cache[cls] = EMPTY);
  const out = blank();
  for (const id of owned) {
    const f = findTalent(cls, id);
    if (!f) continue;
    const { fx } = f.t;
    for (const [k, v] of Object.entries(fx.stats || {})) out.stats[k] = (out.stats[k] || 0) + v;
    for (const k of NUMS) out[k] += fx[k] || 0;
    if (fx.terrUp) out.terrUp.push(...fx.terrUp);
    if (fx.terrUlt) out.terrUlt.push(...fx.terrUlt);
    if (fx.softMalus) out.softMalus = true;
    for (const fl of fx.flags || []) out.flags[fl] = true;
    if (fx.special) out.special = fx.special;
    for (const m of fx.moves || []) {
      const p = out.moves[m.id] || (out.moves[m.id] = { add: {}, set: {}, notes: [] });
      for (const [k, v] of Object.entries(m.add)) p.add[k] = (p.add[k] || 0) + v;
      Object.assign(p.set, m.set);
      p.notes.push(f.t.name);
    }
  }
  return (cache[cls] = out);
}

// Applica i potenziamenti dei talenti a una mossa (restituisce una copia).
export function patchMove(move, fx) {
  const p = fx && fx.moves[move.id];
  if (!p) return move;
  const m = { ...move, ...p.set };
  for (const [k, v] of Object.entries(p.add)) m[k] = Math.max(k === 'cooldown' && move.cooldown ? 1 : 0, (m[k] || 0) + v);
  m.desc = `${move.desc} Talento: ${p.notes.join(', ')}.`;
  return m;
}

// Stelle guadagnate in una run. completed = piani superati.
export function starsForRun({ completed, elites, win }) {
  const parts = [];
  const fl = Math.floor(completed / STARS.perFloors);
  if (fl) parts.push([`Piani superati (${completed})`, fl]);
  if (elites) parts.push([`Élite battute (${elites})`, elites * STARS.elite]);
  if (win) { parts.push(['Boss sconfitto', STARS.boss]); parts.push(['Vittoria', STARS.win]); }
  return { parts, total: parts.reduce((s, p) => s + p[1], 0) };
}

export function awardStars(n, win) {
  const m = getMeta();
  m.stars += n; m.earned += n; m.runs += 1;
  if (win) m.wins += 1;
  saveMeta();
}
