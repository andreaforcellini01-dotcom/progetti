import { ANIMALS } from '../data/animals.js';
import { CLASSES } from '../data/classes.js';
import { WEAPONS, XP } from '../data/items.js';
import { talentFx } from './meta.js';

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
    level: opts.level || 1,
    xp: 0,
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
  // i talenti valgono solo per la tua squadra: i nemici hanno sempre un titolo (selvatico, élite, Boss)
  const t = ch.title ? {} : talentFx(ch.cls).stats;
  const out = {};
  for (const k of STAT_KEYS) {
    let v = ((a[k] || 0) + (c[k] || 0) + (w[k] || 0)) * (1 + (t[k] || 0));
    if (ch.scale !== 1) v = k === 'hp' ? v * ch.scale : v * (1 + (ch.scale - 1) * 0.5);
    v *= 1 + XP.statPerLevel * ((ch.level || 1) - 1);
    out[k] = Math.round(v);
  }
  return out;
}

// ----- livelli -----
export function xpToNext(level) {
  return XP.first + XP.step * (level - 1);
}

// Aggiunge PE e fa salire di livello; gli HP massimi guadagnati si aggiungono anche agli HP attuali.
export function gainXp(ch, amount) {
  const from = ch.level || 1;
  ch.level = from; ch.xp = (ch.xp || 0) + amount;
  while (ch.level < XP.maxLevel && ch.xp >= xpToNext(ch.level)) {
    ch.xp -= xpToNext(ch.level);
    const before = computeStats(ch).hp;
    ch.level += 1;
    ch.hp += computeStats(ch).hp - before;
  }
  if (ch.level >= XP.maxLevel) ch.xp = 0;
  return { from, to: ch.level };
}

// scale: su una mappa piu' lunga ogni battaglia vale meno PE, cosi' a fine run si arriva allo stesso livello.
export function xpForBattle(enemies, floor, type, scale = 1) {
  const mult = type === 'domatore' || type === 'duello' ? XP.domatoreMult : 1;
  return Math.max(1, Math.round(enemies.length * (XP.perEnemy + XP.perFloor * floor) * mult * scale));
}

// Chi si unisce alla squadra arriva un livello sotto la media del gruppo.
export function recruitLevel(team) {
  if (!team || !team.length) return 1;
  const avg = team.reduce((s, c) => s + (c.level || 1), 0) / team.length;
  return Math.max(1, Math.round(avg) - 1);
}

export function charName(ch) {
  // con una specializzazione dell'albero dei talenti il nome cambia (es. "Gatto mago di fuoco")
  const special = !ch.title && talentFx(ch.cls).special;
  return `${ANIMALS[ch.animal].name} ${(special || CLASSES[ch.cls].name).toLowerCase()}`;
}

export function movePowerMult(level) {
  return 1 + 0.2 * (level - 1);
}

export function moveCooldown(move, level) {
  if (!move.cooldown) return 0;
  return level >= 3 ? Math.max(1, move.cooldown - 1) : move.cooldown;
}
