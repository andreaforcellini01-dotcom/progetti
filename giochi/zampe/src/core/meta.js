// Progressi permanenti tra una run e l'altra: Stelle e talenti comprati.
// Sta in un salvataggio a parte, che non si cancella a fine run.
import { TALENTS, TALENT_COST, TALENT_NEED, STARS } from '../data/talents.js';

const META_KEY = 'zampe.meta.v1';
const fresh = () => ({ version: 1, stars: 0, earned: 0, runs: 0, wins: 0, talents: {} });

let meta = null;
const cache = {};

function load() {
  try {
    const raw = globalThis.localStorage && localStorage.getItem(META_KEY);
    const m = raw ? JSON.parse(raw) : null;
    if (m && m.version === 1) return { ...fresh(), ...m, talents: m.talents || {} };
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
export const findTalent = (cls, id) => {
  const levels = TALENTS[cls] || [];
  for (let l = 0; l < levels.length; l++) {
    const t = levels[l].find(x => x.id === id);
    if (t) return { t, level: l };
  }
  return null;
};

// Stato di un talento: 'owned' | 'open' (si puo' comprare) | 'poor' (mancano stelle) | 'locked' | 'excluded'.
export function talentState(cls, id) {
  const owned = ownedOf(cls);
  if (owned.includes(id)) return 'owned';
  const f = findTalent(cls, id);
  if (!f) return 'locked';
  const levels = TALENTS[cls];
  if (f.level > 0) {
    const prev = levels[f.level - 1].filter(x => owned.includes(x.id)).length;
    if (prev < Math.min(TALENT_NEED, levels[f.level - 1].length)) return 'locked';
  }
  // ultimo livello: se ne sceglie uno solo
  if (f.level === levels.length - 1 && levels[f.level].some(x => owned.includes(x.id))) return 'excluded';
  return getMeta().stars >= TALENT_COST[f.level] ? 'open' : 'poor';
}

export function buyTalent(cls, id) {
  if (talentState(cls, id) !== 'open') return false;
  const m = getMeta();
  m.stars -= TALENT_COST[findTalent(cls, id).level];
  m.talents[cls] = [...ownedOf(cls), id];
  delete cache[cls];
  saveMeta();
  return true;
}

// Azzera l'albero di una classe e restituisce tutte le stelle spese.
export function resetTree(cls) {
  const owned = ownedOf(cls);
  if (!owned.length) return 0;
  const back = owned.reduce((s, id) => s + TALENT_COST[findTalent(cls, id)?.level ?? 0], 0);
  const m = getMeta();
  m.stars += back;
  m.talents[cls] = [];
  delete cache[cls];
  saveMeta();
  return back;
}

export const spentOn = cls => ownedOf(cls).reduce((s, id) => s + TALENT_COST[findTalent(cls, id)?.level ?? 0], 0);
export const treeCost = cls => (TALENTS[cls] || []).reduce((s, lv, l) => s + TALENT_COST[l] * (l === TALENTS[cls].length - 1 ? 1 : lv.length), 0);

// Effetti sommati dei talenti comprati per una classe.
const EMPTY = Object.freeze({ stats: {}, crit: 0, ultStart: 0, ultRate: 0, terrUp: [], terrUlt: [], softMalus: false, moves: {}, flags: {} });
export const NO_TALENTS = EMPTY;

export function talentFx(cls) {
  if (cache[cls]) return cache[cls];
  const owned = ownedOf(cls);
  if (!owned.length) return (cache[cls] = EMPTY);
  const out = { stats: {}, crit: 0, ultStart: 0, ultRate: 0, terrUp: [], terrUlt: [], softMalus: false, moves: {}, flags: {} };
  for (const id of owned) {
    const f = findTalent(cls, id);
    if (!f) continue;
    const { fx } = f.t;
    for (const [k, v] of Object.entries(fx.stats || {})) out.stats[k] = (out.stats[k] || 0) + v;
    out.crit += fx.crit || 0;
    out.ultStart += fx.ultStart || 0;
    out.ultRate += fx.ultRate || 0;
    if (fx.terrUp) out.terrUp.push(...fx.terrUp);
    if (fx.terrUlt) out.terrUlt.push(...fx.terrUlt);
    if (fx.softMalus) out.softMalus = true;
    if (fx.flag) out.flags[fx.flag] = true;
    if (fx.move) {
      const p = out.moves[fx.move.id] || (out.moves[fx.move.id] = { add: {}, set: {}, notes: [] });
      for (const [k, v] of Object.entries(fx.move.add || {})) p.add[k] = (p.add[k] || 0) + v;
      Object.assign(p.set, fx.move.set || {});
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
