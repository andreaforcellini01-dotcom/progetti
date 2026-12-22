// Motore del combattimento a turni. Non sa nulla di grafica:
// ogni azione restituisce una lista di "eventi" che la scena anima.
import { ANIMALS } from '../data/animals.js';
import { CLASSES } from '../data/classes.js';
import { TERRAINS, TERRAIN_ANIMAL_MOD, TERRAIN_CLASS_MOD } from '../data/terrains.js';
import { WEAPONS } from '../data/items.js';
import { computeStats, charName, movePowerMult, moveCooldown } from './stats.js';
import { talentFx, patchMove, NO_TALENTS } from './meta.js';

const rand = () => Math.random();
const ULT_MAX = 100;
const ultRate = (b, f) => (T(b).special === 'fastUlt' ? 1.5 : 1)
  * (1 + f.tal.ultRate + (f.tal.terrUlt.includes(b.terrain) ? 0.25 : 0));
const freshSt = () => ({ poison: 0, poisonDmg: 0, stun: 0, taunt: 0, defBuff: 0, shield: 0, critNext: false,
  buff: 0, buffAmt: 0, weak: 0, weakAmt: 0, harden: 0, hardenAmt: 0, guard: 0, guardBy: null });

export function createBattle(playerChars, enemyChars, terrainId) {
  const mk = (ch, side, pos) => {
    const stats = computeStats(ch);
    const tal = side === 'p' && !ch.title ? talentFx(ch.cls) : NO_TALENTS;
    return {
      id: `${side}${pos}`, side, pos, ref: ch,
      name: charName(ch), animal: ch.animal, cls: ch.cls, title: ch.title,
      stats, hp: Math.min(ch.hp, stats.hp),
      moveLevels: ch.moveLevels.slice(), weapon: ch.weapon,
      cooldowns: {}, charge: Math.min(ULT_MAX, tal.ultStart), ultUsed: false, ult2: false, tal,
      st: freshSt(),
      setteVite: false, grasso: false, lastStand: false, firstHitDone: false, ko: false,
    };
  };
  const b = {
    terrain: terrainId, round: 0,
    player: playerChars.map((c, i) => mk(c, 'p', i)),
    enemy: enemyChars.map((c, i) => mk(c, 'e', i)),
  };
  for (const f of all(b)) if (f.hp <= 0) f.ko = true;
  for (const f of b.player) if (f.tal.startShield && !f.ko) f.st.shield = Math.round(f.stats.hp * f.tal.startShield);
  return b;
}

export const all = b => [...b.player, ...b.enemy];
export const alive = list => list.filter(f => !f.ko);
export const allies = (b, f) => (f.side === 'p' ? b.player : b.enemy);
export const foes = (b, f) => (f.side === 'p' ? b.enemy : b.player);
export const byId = (b, id) => all(b).find(f => f.id === id);
const T = b => TERRAINS[b.terrain];

// ----- modificatori del terreno -----
// Talenti: "Veterano" e simili dimezzano i malus; alcuni danno +10% in terreni scelti.
export function animalTerrainMod(b, f) {
  const t = T(b);
  if (t.animalsUp.includes(f.animal)) return TERRAIN_ANIMAL_MOD;
  if (t.animalsDown.includes(f.animal)) return -TERRAIN_ANIMAL_MOD * (f.tal && f.tal.softMalus ? 0.5 : 1);
  return 0;
}
export function classTerrainMod(b, f) {
  const t = T(b);
  let m = 0;
  if (t.classesUp.includes(f.cls)) m = TERRAIN_CLASS_MOD;
  if (t.classesDown.includes(f.cls)) m = -TERRAIN_CLASS_MOD * (f.tal && f.tal.softMalus ? 0.5 : 1);
  if (f.tal && f.tal.terrUp.includes(b.terrain)) m += TERRAIN_CLASS_MOD;
  return m;
}

export function effStat(b, f, k) {
  let v = f.stats[k];
  const am = animalTerrainMod(b, f);
  if (k === 'def' || k === 'spi' || k === 'spd') v *= 1 + am;
  if (k === 'spd' && T(b).special === 'slow' && am <= 0) v *= 0.9;
  if (k === 'def' && f.st.taunt > 0) v *= 1 + f.st.defBuff;
  return v;
}

// Testo per il pannello "Chi guadagna e chi perde".
export function terrainEffectsFor(b, f) {
  const out = [];
  const am = animalTerrainMod(b, f), cm = classTerrainMod(b, f);
  const p = v => `${v > 0 ? '+' : '-'}${Math.round(Math.abs(v) * 100)}%`;
  if (am) out.push({ good: am > 0, text: `${ANIMALS[f.animal].name}: ${p(am)} Difesa, Spirito e Velocità` });
  if (cm) out.push({ good: cm > 0, text: `${CLASSES[f.cls].name}: ${p(cm)} danno e cure delle mosse` });
  if (f.tal && f.tal.terrUlt.includes(b.terrain)) out.push({ good: true, text: 'Talento: ultimate +25% di carica' });
  const t = T(b);
  if (t.special === 'slow' && am <= 0) out.push({ good: false, text: 'Neve: -10% Velocità' });
  if (t.special === 'burn' && f.animal !== 'lucertola') out.push({ good: false, text: 'Vulcano: -3% HP a fine round' });
  if (t.hot && f.animal === 'lucertola') out.push({ good: true, text: 'Sangue freddo: +5% HP a inizio turno' });
  if (t.special === 'bloom') out.push({ good: true, text: 'Giardino: +3% HP a fine round' });
  if (t.special === 'fastUlt') out.push({ good: true, text: 'Montagna: ultimate +50% di carica' });
  return out;
}

// ----- mosse -----
export function getMove(f, ref) {
  const base = ref === 'ult' ? CLASSES[f.cls].ultimate : CLASSES[f.cls].moves[ref];
  const m = patchMove(base, f.tal);
  // talento "Doppia tempesta": la seconda ultimate fa il 60%
  if (ref === 'ult' && f.ult2 && m.power) return { ...m, power: m.power * 0.6 };
  return m;
}

export function moveReady(f, ref) {
  if (ref === 'ult') return !f.ultUsed && f.charge >= ULT_MAX;
  return !(f.cooldowns[ref] > 0);
}

export function validTargets(b, actor, move) {
  if (move.target === 'self') return [actor];
  if (move.target === 'allAllies') return alive(allies(b, actor));
  if (move.target === 'ally') {
    const mates = alive(allies(b, actor));
    if (move.guard) { const others = mates.filter(x => x !== actor); return others.length ? others : [actor]; }
    return mates;
  }
  if (move.target === 'allEnemies' || move.target === 'randomEnemies') return alive(foes(b, actor));
  let list = alive(foes(b, actor));
  const taunters = list.filter(x => x.st.taunt > 0);
  if (taunters.length) return taunters;
  if (move.melee && list.length) {
    const front = Math.min(...list.map(x => x.pos));
    list = list.filter(x => x.pos === front);
  }
  return list;
}

export function turnOrder(b) {
  return alive(all(b))
    .map(f => ({ f, s: effStat(b, f, 'spd') * (0.9 + rand() * 0.2) }))
    .sort((x, y) => y.s - x.s)
    .map(x => x.f.id)
    .concat(alive(all(b)).filter(f => f.animal === 'furetto' && furettoAgile(b, f)).map(f => f.id));
}

// Furetto (Agilità): se è almeno il 40% più veloce di ogni avversario in piedi, agisce di nuovo a fine round.
export function furettoAgile(b, f) {
  const opp = alive(foes(b, f));
  if (!opp.length) return false;
  const fastest = Math.max(...opp.map(o => effStat(b, o, 'spd')));
  return effStat(b, f, 'spd') >= fastest * 1.4;
}

// Inizio del turno di un personaggio: ricariche, rigenerazione, stordimento.
export function startTurn(b, f) {
  const ev = [];
  for (const k of Object.keys(f.cooldowns)) if (f.cooldowns[k] > 0) f.cooldowns[k] -= 1;
  if (f.animal === 'lucertola' && T(b).hot && f.hp < f.stats.hp) {
    let amt = Math.round(f.stats.hp * 0.05 * (T(b).special === 'lowHeal' ? 0.85 : 1));
    amt = Math.min(amt, f.stats.hp - f.hp);
    if (amt > 0) { f.hp += amt; ev.push({ t: 'heal', target: f.id, hp: f.hp, amount: amt, note: 'Sangue freddo' }); }
  }
  if (f.animal === 'axolotl' && f.hp < f.stats.hp) {
    let amt = Math.round(f.stats.hp * 0.04 * (T(b).special === 'lowHeal' ? 0.85 : 1));
    amt = Math.min(Math.max(1, amt), f.stats.hp - f.hp);
    if (amt > 0) { f.hp += amt; ev.push({ t: 'heal', target: f.id, hp: f.hp, amount: amt, note: 'Rigenerazione' }); }
  }
  if (f.st.stun > 0) {
    f.st.stun -= 1;
    ev.push({ t: 'text', target: f.id, text: `${f.name} è stordito e salta il turno` });
    return { events: ev, skip: true };
  }
  return { events: ev, skip: false };
}

export function endTurn(b, f) {
  const ev = [];
  if (f.ko) return ev;
  if (f.st.poison > 0) {
    f.st.poison -= 1;
    const dmg = Math.max(1, f.st.poisonDmg);
    applyDamage(b, null, f, dmg, ev, { poison: true });
  }
  if (f.st.taunt > 0) f.st.taunt -= 1;
  for (const k of ['buff', 'weak', 'harden', 'guard']) if (f.st[k] > 0) f.st[k] -= 1;
  return ev;
}

export function endRound(b) {
  const ev = [];
  if (T(b).special === 'burn') {
    for (const f of alive(all(b))) {
      if (f.animal === 'lucertola') continue;
      applyDamage(b, null, f, Math.max(1, Math.round(f.stats.hp * 0.03)), ev, { burn: true });
    }
  }
  // talento del Druido: la sua squadra si cura un po' a fine round
  for (const side of [b.player, b.enemy]) {
    const regen = Math.max(0, ...alive(side).map(f => f.tal.teamRegen));
    if (!regen) continue;
    for (const f of alive(side)) {
      const amt = Math.min(Math.max(1, Math.round(f.stats.hp * regen)), f.stats.hp - f.hp);
      if (amt > 0) { f.hp += amt; ev.push({ t: 'heal', target: f.id, hp: f.hp, amount: amt, note: 'Druido' }); }
    }
  }
  if (T(b).special === 'bloom') {
    for (const f of alive(all(b))) {
      const amt = Math.min(Math.max(1, Math.round(f.stats.hp * 0.03)), f.stats.hp - f.hp);
      if (amt > 0) { f.hp += amt; ev.push({ t: 'heal', target: f.id, hp: f.hp, amount: amt, note: 'Giardino' }); }
    }
  }
  return ev;
}

export function outcome(b) {
  if (!alive(b.enemy).length) return 'win';
  if (!alive(b.player).length) return 'lose';
  return null;
}

function applyDamage(b, attacker, target, amount, ev, info = {}) {
  let dmg = Math.max(1, Math.round(amount));
  let absorbed = 0;
  if (target.st.shield > 0 && !info.poison && !info.burn) {
    absorbed = Math.min(target.st.shield, dmg);
    target.st.shield -= absorbed;
    dmg -= absorbed;
  }
  // le ultimate a piu' colpi (combo) valgono come un colpo solo per grasso, Sette vite e Ultimo baluardo:
  // l'effetto scatta una volta e protegge fino alla fine della mossa
  const same = k => info.combo && target[k] === info.combo;
  let fat = false;
  if (target.animal === 'foca' && (!target.grasso || same('grassoIn')) && !info.poison && !info.burn && dmg > 0) {
    fat = !target.grasso; target.grasso = true; target.grassoIn = info.combo;
    dmg = Math.max(1, Math.round(dmg / 2));
  }
  let survived = false;
  if (dmg >= target.hp && same('savedIn')) dmg = target.hp - 1;
  if (dmg >= target.hp && target.animal === 'gatto' && !target.setteVite) {
    target.setteVite = true; survived = true; target.savedIn = info.combo;
    dmg = target.hp - 1;
  }
  let stand = false;
  if (dmg >= target.hp && target.tal.flags.lastStand && !target.lastStand) {
    target.lastStand = true; stand = true; target.savedIn = info.combo;
    dmg = target.hp - 1;
  }
  target.hp = Math.max(0, target.hp - dmg);
  if (!info.poison && !info.burn) target.charge = Math.min(ULT_MAX, target.charge + (dmg / target.stats.hp) * 45 * ultRate(b, target));
  ev.push({ t: 'dmg', target: target.id, hp: target.hp, sh: target.st.shield, amount: dmg, absorbed, crit: !!info.crit, poison: !!info.poison, burn: !!info.burn });
  if (survived) ev.push({ t: 'survive', target: target.id, text: 'Sette vite!' });
  if (fat) ev.push({ t: 'survive', target: target.id, text: 'Strato di grasso!' });
  if (stand) ev.push({ t: 'survive', target: target.id, text: 'Ultimo baluardo!' });
  if (target.hp <= 0) { target.ko = true; target.st = freshSt(); ev.push({ t: 'ko', target: target.id }); }
  return dmg;
}

// Effetto a tempo (buff, weak, harden): vale il più forte tra quello attivo e il nuovo.
function setTimed(tg, k, turns, amt) {
  const active = tg.st[k] > 0 ? tg.st[k + 'Amt'] : 0;
  tg.st[k] = Math.max(tg.st[k], turns);
  tg.st[k + 'Amt'] = Math.max(active, amt);
}

function weaponMoveMult(actor, move) {
  const w = actor.weapon && WEAPONS[actor.weapon];
  return w && w.passive && w.passive.type === 'movePower' && w.passive.move === move.id ? 1 + w.passive.bonus : 1;
}

function damageRoll(b, actor, target, move, level, forceCrit) {
  const phys = move.kind === 'phys';
  const A = phys ? actor.stats.att : actor.stats.mag;
  let D = effStat(b, target, phys ? 'def' : 'spi');
  if (move.ignoreDef) D *= 1 - move.ignoreDef;
  let M = 1 + classTerrainMod(b, actor);
  M *= movePowerMult(level);
  M *= weaponMoveMult(actor, move);
  const w = actor.weapon && WEAPONS[actor.weapon];
  if (actor.animal === 'cane') M *= 1 + 0.05 * (alive(allies(b, actor)).length - 1);
  if (actor.animal === 'volpe' && !actor.firstHitDone) M *= 1.5;
  if (target.animal === 'tasso' && phys) M *= 0.8;
  if (actor.st.buff > 0) M *= 1 + actor.st.buffAmt;
  if (actor.st.weak > 0) M *= 1 - actor.st.weakAmt;
  if (target.st.harden > 0) M *= 1 - target.st.hardenAmt;
  // talenti
  if (actor.tal.flags.fury && actor.hp < actor.stats.hp / 2) M *= 1.25;
  if (actor.tal.flags.hunter && target.st.poison > 0) M *= 1.4;
  if (target.st.weak > 0 && alive(allies(b, actor)).some(x => x.tal.flags.dissonance)) M *= 1.15;
  M *= 1 + actor.tal.dmgUp;
  let critChance = 0.05 + actor.tal.crit + (T(b).id === 'notte' ? 0.05 : 0);
  if (w && w.passive && w.passive.type === 'crit') critChance += w.passive.bonus;
  const crit = forceCrit || rand() < critChance;
  if (crit) M *= actor.tal.flags.critBig ? 2 : 1.5;
  M *= 0.9 + rand() * 0.2;
  const dmg = move.power * A * 2.5 * (20 / (20 + D)) * M;
  return { dmg, crit };
}

// Esegue una mossa. ref = 0, 1, 2 oppure 'ult'.
export function act(b, actor, ref, targetId) {
  const move = getMove(actor, ref);
  const level = ref === 'ult' ? 1 : actor.moveLevels[ref];
  const ev = [{ t: 'move', actor: actor.id, move: move.name, ult: ref === 'ult', kind: move.kind, target: move.target, cls: actor.cls }];

  if (ref === 'ult') {
    actor.charge = 0;
    // talento "Doppia tempesta": la prima volta l'ultimate resta disponibile (si ricarica da zero)
    if (actor.tal.flags.ultTwice && !actor.ult2) actor.ult2 = true;
    else actor.ultUsed = true;
  } else {
    const cd = moveCooldown(move, level);
    if (cd) actor.cooldowns[ref] = cd + 1; // +1 perche' scala all'inizio del prossimo turno
    actor.charge = Math.min(ULT_MAX, actor.charge + 15 * ultRate(b, actor));
  }

  const valid = validTargets(b, actor, move);
  let targets;
  if (move.target === 'allEnemies') targets = valid;
  else if (move.target === 'randomEnemies') targets = [];
  else targets = [valid.find(x => x.id === targetId) || valid[0]].filter(Boolean);

  // mosse di supporto
  if (move.kind === 'support') {
    const group = move.target === 'allAllies' || move.target === 'allEnemies';
    const tgs = group ? valid : [targets[0] || actor];
    const turnsFor = tg => (move.turns || 0) + (tg === actor ? 1 : 0); // chi agisce scala un turno subito
    const healMult = (1 + classTerrainMod(b, actor)) * movePowerMult(level) * weaponMoveMult(actor, move) * (T(b).special === 'lowHeal' ? 0.85 : 1);
    const heal = (tg, amt, note) => {
      const raw = Math.max(1, Math.round(amt));
      amt = Math.min(raw, tg.stats.hp - tg.hp);
      if (amt > 0) { tg.hp += amt; ev.push({ t: 'heal', target: tg.id, hp: tg.hp, amount: amt, note }); }
      // talento "Cura traboccante": quello che avanza diventa scudo
      const extra = Math.round((raw - Math.max(0, amt)) * 0.5);
      if (actor.tal.flags.overheal && extra > 0) { tg.st.shield += extra; ev.push({ t: 'shield', target: tg.id, sh: tg.st.shield, amount: extra }); }
    };
    if (move.taunt) { actor.st.taunt = move.taunt + 1; actor.st.defBuff = move.defBuff || 0; ev.push({ t: 'status', target: actor.id, status: 'taunt', text: 'Provocazione' }); }
    if (move.revive) {
      const downs = allies(b, actor).filter(x => x.ko);
      if (downs.length) {
        // talento "Miracolo": rianima tutti
        for (const down of move.reviveAll ? downs : downs.slice(0, 1)) {
          down.ko = false; down.st = freshSt(); down.hp = Math.max(1, Math.round(down.stats.hp * move.revive));
          ev.push({ t: 'revive', target: down.id, hp: down.hp, amount: down.hp });
        }
        return ev;
      }
    }
    for (const tg of tgs) {
      if (move.cleanse && (tg.st.poison || tg.st.stun || tg.st.weak)) {
        tg.st.poison = 0; tg.st.stun = 0; tg.st.weak = 0;
        ev.push({ t: 'status', target: tg.id, status: 'cleanse', text: 'Purificato' });
      }
      if (move.heal) heal(tg, move.heal * actor.stats.mag * healMult, move.name);
      if (move.healPct) heal(tg, move.healPct * tg.stats.hp * (T(b).special === 'lowHeal' ? 0.85 : 1), move.name);
      if (move.buff) { setTimed(tg, 'buff', turnsFor(tg), move.buff); ev.push({ t: 'status', target: tg.id, status: 'buff', text: `Danno +${Math.round(move.buff * 100)}%` }); }
      if (move.weaken) {
        setTimed(tg, 'weak', move.turns, move.weaken);
        ev.push({ t: 'status', target: tg.id, status: 'weak', text: `Danno -${Math.round(move.weaken * 100)}%` });
      }
      if (move.harden) { setTimed(tg, 'harden', turnsFor(tg), move.harden); ev.push({ t: 'status', target: tg.id, status: 'harden', text: 'Pelle di pietra' }); }
      if (move.guard && tg !== actor) { tg.st.guard = move.guard; tg.st.guardBy = actor.id; ev.push({ t: 'status', target: tg.id, status: 'guard', text: 'Protetto' }); }
      if (move.shield) {
        let amt = Math.round(move.shield * actor.stats.mag * (1 + classTerrainMod(b, actor)) * movePowerMult(level));
        if (T(b).special === 'lowHeal') amt = Math.round(amt * 0.85);
        tg.st.shield += amt; ev.push({ t: 'shield', target: tg.id, sh: tg.st.shield, amount: amt });
      }
      if (move.critNext) { tg.st.critNext = true; ev.push({ t: 'status', target: tg.id, status: 'crit', text: 'Mira!' }); }
      if (move.chargeAll && tg !== actor && !tg.ultUsed) tg.charge = Math.min(ULT_MAX, tg.charge + move.chargeAll);
    }
    return ev;
  }

  // part (solo per le combo) = { first, last }: primo o ultimo colpo della serie
  const sum = {}; // danno totale fatto a ognuno durante la combo
  const hitOne = (tg, mv = move, part = null) => {
    if (tg.ko) return;
    // Proteggi: il guardiano prende i colpi singoli diretti all'alleato
    if (tg.st.guard > 0 && mv.target !== 'allEnemies') {
      const gd = byId(b, tg.st.guardBy);
      if (gd && !gd.ko && gd !== tg && gd.side === tg.side) { if (!part || part.first) ev.push({ t: 'status', target: gd.id, status: 'guard', text: 'Para il colpo!' }); tg = gd; }
    }
    if (T(b).special === 'dodge' && rand() < 0.1) { ev.push({ t: 'miss', target: tg.id }); return; }
    if (tg.tal.dodge && rand() < tg.tal.dodge) { ev.push({ t: 'miss', target: tg.id }); return; }
    const forceCrit = actor.st.critNext;
    const { dmg, crit } = damageRoll(b, actor, tg, mv, level, forceCrit);
    let dealt = applyDamage(b, actor, tg, dmg, ev, { crit, combo: part && sum });
    if (part) {
      sum[tg.id] = (sum[tg.id] || 0) + dealt;
      if (!part.last && !tg.ko) return; // spine, cure, stordimento... arrivano una volta sola, a fine combo
      dealt = sum[tg.id];
    }
    // talento del Paladino: si cura di una parte del danno fatto
    if (actor.tal.lifesteal && dealt > 0 && !actor.ko) {
      const amt = Math.min(Math.round(dealt * actor.tal.lifesteal), actor.stats.hp - actor.hp);
      if (amt > 0) { actor.hp += amt; ev.push({ t: 'heal', target: actor.id, hp: actor.hp, amount: amt, note: 'Paladino' }); }
    }
    if (mv.melee && tg.animal === 'riccio' && !actor.ko) {
      ev.push({ t: 'text', target: actor.id, text: 'Aculei!' });
      applyDamage(b, null, actor, Math.max(1, dealt * 0.15), ev, { burn: true });
    }
    if ((mv.kind === 'phys' || tg.tal.flags.thornsAll) && tg.tal.flags.thorns && !actor.ko && dealt > 0) {
      ev.push({ t: 'text', target: actor.id, text: 'Spine!' });
      applyDamage(b, null, actor, Math.max(1, dealt * 0.25), ev, { burn: true });
    }
    const calm = tg.animal === 'capibara';
    if (!tg.ko && calm && (mv.poison || mv.stun)) ev.push({ t: 'status', target: tg.id, status: 'immune', text: 'Calma: immune' });
    if (!tg.ko && !calm && mv.poison) {
      let turns = mv.poison;
      const w = actor.weapon && WEAPONS[actor.weapon];
      if (w && w.passive && w.passive.type === 'poisonTerrain' && w.passive.terrain === b.terrain) turns += w.passive.bonus;
      const dmgPerTurn = Math.round(tg.stats.hp * (mv.poisonPct || 0.05));
      tg.st.poisonDmg = tg.st.poison > 0 ? Math.max(tg.st.poisonDmg, dmgPerTurn) : dmgPerTurn;
      tg.st.poison = Math.max(tg.st.poison, turns);
      ev.push({ t: 'status', target: tg.id, status: 'poison', text: mv.poisonName || 'Avvelenato' });
    }
    const still = !tg.ko && !calm && !tg.tal.flags.stunImmune;
    if (still && mv.stun) { tg.st.stun = mv.stun; ev.push({ t: 'status', target: tg.id, status: 'stun', text: 'Stordito' }); }
    else if (still && mv.stunChance && rand() < mv.stunChance) { tg.st.stun = Math.max(tg.st.stun, 1); ev.push({ t: 'status', target: tg.id, status: 'stun', text: mv.stunName || 'Stordito' }); }
    if (!tg.ko && mv.weaken) {
      setTimed(tg, 'weak', mv.turns, mv.weaken);
      ev.push({ t: 'status', target: tg.id, status: 'weak', text: `Danno -${Math.round(mv.weaken * 100)}%` });
    }
  };

  if (move.target === 'randomEnemies') {
    for (let i = 0; i < (move.hits || 1); i++) {
      const pool = alive(foes(b, actor));
      if (!pool.length) break;
      ev.push({ t: 'wave', i, actor: actor.id });
      hitOne(pool[Math.floor(rand() * pool.length)]);
    }
  } else if (move.combo) { // la potenza della mossa e' divisa in piu' colpi
    const tot = move.combo.reduce((s, x) => s + x, 0);
    move.combo.forEach((w, i) => {
      const up = targets.filter(t => !t.ko);
      if (!up.length || actor.ko) return;
      ev.push({ t: 'wave', i, actor: actor.id });
      for (const tg of up) hitOne(tg, { ...move, power: (move.power * w) / tot }, { first: i === 0, last: i === move.combo.length - 1 });
    });
  } else {
    for (const tg of targets) hitOne(tg);
    // talento "Eco arcano": un secondo colpo piu' debole su un altro nemico
    if (move.echo && targets.length === 1) {
      const others = alive(foes(b, actor)).filter(x => x !== targets[0]);
      if (others.length) hitOne(others[Math.floor(rand() * others.length)], { ...move, power: move.power * move.echo, stun: 0, stunChance: 0, poison: 0, weaken: 0 });
    }
  }
  // talento del Paladino: l'ultimate cura anche la squadra
  if (move.teamHeal) {
    for (const tg of alive(allies(b, actor))) {
      const amt = Math.min(Math.max(1, Math.round(tg.stats.hp * move.teamHeal)), tg.stats.hp - tg.hp);
      if (amt > 0) { tg.hp += amt; ev.push({ t: 'heal', target: tg.id, hp: tg.hp, amount: amt, note: move.name }); }
    }
  }
  actor.st.critNext = false;
  actor.firstHitDone = true;
  return ev;
}

// ----- intelligenza artificiale dei nemici -----
export function aiChoose(b, f) {
  const pick = arr => arr[Math.floor(rand() * arr.length)];
  const lowest = arr => arr.slice().sort((x, y) => x.hp / x.stats.hp - y.hp / y.stats.hp)[0];
  const opp = alive(foes(b, f));
  const mates = alive(allies(b, f));
  const tgtFor = move => {
    const v = validTargets(b, f, move);
    if (!v.length) return null;
    return rand() < 0.6 ? lowest(v).id : pick(v).id;
  };
  if (moveReady(f, 'ult')) return { ref: 'ult', target: tgtFor(getMove(f, 'ult')) };
  const moves = CLASSES[f.cls].moves;
  const options = [];
  moves.forEach((m, i) => {
    if (!moveReady(f, i) || i === 0) return;
    if (m.target === 'allEnemies' && opp.length >= 2) options.push({ ref: i, w: 3 });
    else if (m.target === 'allEnemies') options.push({ ref: i, w: 1 });
    if (m.poison && opp.some(o => o.st.poison === 0)) options.push({ ref: i, w: 2 });
    if (m.taunt && mates.length > 1 && f.hp / f.stats.hp > 0.5) options.push({ ref: i, w: 1.5 });
    if (m.shield && mates.some(x => x.hp / x.stats.hp < 0.6)) options.push({ ref: i, w: 2.5 });
    if (m.critNext) options.push({ ref: i, w: 1 });
    const hurt = mates.filter(x => x.hp / x.stats.hp < 0.6);
    if (m.heal && m.target === 'ally' && hurt.length) options.push({ ref: i, w: 4 });
    if (m.heal && m.target === 'allAllies' && (hurt.length >= 2 || mates.some(x => x.st.poison || x.st.stun || x.st.weak))) options.push({ ref: i, w: 3 });
    if (m.buff && !mates.some(x => x.st.buff > 0)) options.push({ ref: i, w: 2.5 });
    if (m.weaken && !opp.some(x => x.st.weak > 0)) options.push({ ref: i, w: opp.length >= 2 ? 2.5 : 1.5 });
    if (m.harden && f.hp / f.stats.hp < 0.75) options.push({ ref: i, w: 2 });
    if (m.guard && mates.length > 1 && !mates.some(x => x.st.guard > 0)) options.push({ ref: i, w: hurt.some(x => x !== f) ? 3 : 1.5 });
  });
  options.push({ ref: 0, w: 2.5 });
  const total = options.reduce((s, o) => s + o.w, 0);
  let r = rand() * total, choice = options[options.length - 1];
  for (const o of options) { r -= o.w; if (r <= 0) { choice = o; break; } }
  const move = moves[choice.ref];
  let target = null;
  if (move.shield || move.heal) target = lowest(mates).id;
  else if (move.guard) { const o = mates.filter(x => x !== f); target = (o.length ? lowest(o) : f).id; }
  else if (move.poison) { const v = validTargets(b, f, move).filter(o => o.st.poison === 0); target = (v.length ? pick(v) : pick(validTargets(b, f, move))).id; }
  else target = tgtFor(move);
  return { ref: choice.ref, target };
}

// Riporta HP e stato nella squadra a fine battaglia.
export function writeBack(b, koReviveRatio, winHealRatio = 0) {
  for (const f of b.player) {
    f.ref.hp = f.ko ? Math.max(1, Math.round(f.stats.hp * koReviveRatio))
      : Math.min(f.stats.hp, f.hp + Math.round(f.stats.hp * (winHealRatio + (winHealRatio > 0 ? f.tal.postHeal : 0))));
  }
}
