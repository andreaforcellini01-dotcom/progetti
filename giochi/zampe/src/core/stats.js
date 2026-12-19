import { ANIMALS } from '../data/animals.js';
import { CLASSES } from '../data/classes.js';
import { WEAPONS } from '../data/items.js';

let uidCounter = 0;
export function newUid(prefix = 'c') {
  uidCounter += 1;
  return `${prefix}${Date.now().toString(36)}${uidCounter}${Math.floor(Math.random() * 1e4)}`;
}

export const STAT_KEYS = ['hp', 'att', 'mag', 'def', 'spi', 'spd'];
export const STAT_NAMES = { hp: 'HP', att: 'Attacco', mag: 'Magia', def: 'Difesa', spi: 'Spirito', spd: 'Velocità' };

// Un personaggio della squadra (o un nemico): animale + classe + arma + livelli delle mosse.
export function makeCharacter(animal, cls, opts = {}) {
  const ch = {
    uid: opts.uid || newUid(),
    animal, cls,
    weapon: opts.weapon || null,
    moveLevels: opts.moveLevels || [1, 1, 1],
    scale: opts.scale || 1,        // moltiplicatore per i nemici piu' forti
    title: opts.title || null,     // es. "selvatico", "Boss"
    hp: 0,
  };
  ch.hp = computeStats(ch).hp;
  if (opts.hpRatio != null) ch.hp = Math.max(1, Math.round(ch.hp * opts.hpRatio));
  return ch;
}

export function computeStats(ch) {
  const a = ANIMALS[ch.animal].stats;
  const c = CLASSES[ch.cls].bonus;
  const w = ch.weapon ? WEAPONS[ch.weapon].stats : {};
  const out = {};
  for (const k of STAT_KEYS) {
    let v = (a[k] || 0) + (c[k] || 0) + (w[k] || 0);
    if (ch.scale !== 1) v = k === 'hp' ? v * ch.scale : v * (1 + (ch.scale - 1) * 0.5);
    out[k] = Math.round(v);
  }
  return out;
}

export function charName(ch) {
  return `${ANIMALS[ch.animal].name} ${CLASSES[ch.cls].name.toLowerCase()}`;
}

export function movePowerMult(level) {
  return 1 + 0.2 * (level - 1);
}

export function moveCooldown(move, level) {
  if (!move.cooldown) return 0;
  return level >= 3 ? Math.max(1, move.cooldown - 1) : move.cooldown;
}
