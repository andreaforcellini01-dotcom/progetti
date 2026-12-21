import { T, C, button, panel, tooltip, hpBar, floatText, cardFace, cardBack, CARD_W, CARD_H, modal } from '../ui/widgets.js';
import { fighterKey } from '../ui/textures.js';
import { TERRAINS } from '../data/terrains.js';
import { CLASSES } from '../data/classes.js';
import { ECONOMY } from '../data/items.js';
import * as B from '../core/battle.js';
import { moveCooldown, computeStats } from '../core/stats.js';
import { nodeById, enemiesFor, wheelTerrains, bossTerrain, pick, depthOf, xpScaleOf } from '../core/run.js';
import { G, go, wait, tweenP } from '../state.js';

const SCALE = 2.5;
const SLOTS_P = [{ x: 370, y: 408 }, { x: 236, y: 330 }, { x: 116, y: 434 }];
const SLOTS_E = SLOTS_P.map(s => ({ x: 960 - s.x, y: s.y }));
const STATUS_COL = { poison: '#9be05a', stun: '#f6d24a', taunt: '#ff8a6a', crit: '#f6d24a', buff: '#ff9ad0', weak: '#b0a0ff', harden: '#9cc4ff', guard: '#9cc4ff', cleanse: '#7fd65a' };

export class Battle extends Phaser.Scene {
  constructor() { super('Battle'); }

  init(data) {
    this.nodeId = data.nodeId;
    this.isDuel = !!data.duel; // sfida lanciata dall'evento "Lo sfidante solitario"
    // la scena viene riusata a ogni battaglia: azzera lo stato della precedente
    this.started = false; this.battle = null; this.order = [];
    this.targeting = null; this.tInfo = null; this.markers = null;
  }

  create() {
    const run = G.run;
    this.node = nodeById(run, this.nodeId);
    this.enemyChars = this.isDuel && run.duel ? [run.duel] : enemiesFor(run, this.node);
    if (this.isDuel) run.duel = null;
    this.isBoss = this.node.type === 'boss';
    this.terrain = this.isBoss ? bossTerrain() : pick(wheelTerrains(run));
    this.cameras.main.fadeIn(250, 20, 17, 30);
    this.add.rectangle(480, 270, 960, 540, 0x14111e).setDepth(-20);
    this.views = {};
    this.speed = 1;
    this.showWheel();
  }

  // ================= RUOTA DEI TERRENI =================
  showWheel() {
    const run = G.run;
    const ids = this.isBoss ? [this.terrain] : wheelTerrains(run);
    const cx = 480, cy = 282, R = 160;
    const layer = this.add.container(0, 0);
    this.add.image(0, 0, 'bg_map').setOrigin(0).setScale(3).setAlpha(0.5).setDepth(-1);
    layer.add(T(this, 480, 24, this.isBoss ? 'Il boss combatte sempre in Foresta' : 'La ruota dei terreni', { size: 28, bold: true, ox: 0.5, color: C.yellow, stroke: '#14111e', strokeW: 6 }));
    const typeName = this.isDuel ? 'Sfida: uno contro tutti' : { battaglia: 'Animali selvatici', domatore: 'Scontro élite', boss: 'Boss: il Tasso guerriero' }[this.node.type];
    layer.add(T(this, 480, 62, typeName, { size: 16, ox: 0.5, color: C.ink, stroke: '#14111e', strokeW: 4 }));

    const wheel = this.add.container(cx, cy);
    const g = this.add.graphics();
    const n = ids.length, a = (Math.PI * 2) / n;
    ids.forEach((id, i) => {
      const t = TERRAINS[id];
      const a0 = -Math.PI / 2 + i * a, a1 = a0 + a;
      g.fillStyle(t.colors.wheel, 1);
      g.slice(0, 0, R, a0, a1, false); g.fillPath();
      g.lineStyle(3, 0x14111e, 1); g.slice(0, 0, R, a0, a1, false); g.strokePath();
      const mid = a0 + a / 2;
      const lbl = T(this, Math.cos(mid) * R * 0.62, Math.sin(mid) * R * 0.62, t.short || t.name, { size: n > 6 ? 16 : 18, bold: true, ox: 0.5, oy: 0.5, stroke: '#14111e', strokeW: 5 });
      lbl.setRotation(mid + Math.PI / 2);
      wheel.add(lbl);
    });
    wheel.addAt(g, 0);
    const hub = this.add.graphics();
    hub.fillStyle(0x14111e, 1); hub.fillCircle(0, 0, 26); hub.lineStyle(3, 0xf6d24a, 1); hub.strokeCircle(0, 0, 26);
    wheel.add(hub);
    wheel.add(this.add.image(0, 0, 'i_paw').setScale(2.4).setTint(0xf6d24a));
    const rim = this.add.graphics(); rim.lineStyle(6, 0x14111e, 1); rim.strokeCircle(cx, cy, R + 2); rim.lineStyle(2, 0xf6d24a, 1); rim.strokeCircle(cx, cy, R + 6);
    const ptr = this.add.graphics();
    ptr.fillStyle(0xf6d24a, 1); ptr.lineStyle(3, 0x14111e, 1);
    ptr.fillTriangle(cx - 16, cy - R - 26, cx + 16, cy - R - 26, cx, cy - R + 8);
    ptr.strokeTriangle(cx - 16, cy - R - 26, cx + 16, cy - R - 26, cx, cy - R + 8);
    layer.add([wheel, rim, ptr]);

    const idx = ids.indexOf(this.terrain);
    const target = -(idx * a + a / 2) - Math.PI * 2 * (this.isBoss ? 1 : 5) + (Math.random() - 0.5) * a * 0.6;
    const spin = () => {
      spinBtn.destroy();
      this.tweens.add({
        targets: wheel, rotation: target, duration: this.isBoss ? 900 : 2800, ease: 'Cubic.easeOut',
        onComplete: () => this.wheelResult(layer),
      });
    };
    const spinBtn = button(this, 480, 500, 220, 44, this.isBoss ? 'Continua' : 'Gira la ruota', spin, { color: 0xc0463a, size: 19 });
    layer.add(spinBtn);
    this.wheelLayer = layer;
  }

  wheelResult(layer) {
    const t = TERRAINS[this.terrain];
    this.cameras.main.flash(250, 255, 246, 232);
    const lines = [];
    const fake = B.createBattle(G.run.team, this.enemyChars, this.terrain);
    for (const f of B.all(fake)) {
      const eff = B.terrainEffectsFor(fake, f);
      if (eff.length) lines.push({ who: `${f.side === 'p' ? 'Tu' : 'Nemico'} · ${f.name}`, eff });
    }
    const h = 160 + (lines.length ? lines.slice(0, 6).reduce((s, l) => s + 18 * Math.max(1, l.eff.length) + 8, 0) : 50);
    const m = modal(this, 620, h, `Terreno: ${t.name}`);
    m.ct.add(T(this, 480, m.y + 54, t.specialDesc, { size: 15, ox: 0.5, color: C.dim, wrap: 540, align: 'center' }));
    let y = m.y + 90;
    if (!lines.length) m.ct.add(T(this, 480, y + 8, 'Nessuno in campo ha bonus o malus qui.', { size: 15, ox: 0.5 }));
    for (const l of lines.slice(0, 6)) {
      m.ct.add(T(this, m.x + 30, y, l.who, { size: 14, bold: true, color: l.who.startsWith('Tu') ? '#9cc4ff' : '#ff9c9c' }));
      l.eff.forEach((e, k) => m.ct.add(T(this, m.x + 270, y + k * 18, (e.good ? '+ ' : '- ') + e.text, { size: 13, color: e.good ? C.green : C.red })));
      y += 18 * Math.max(1, l.eff.length) + 8;
    }
    m.ct.add(button(this, 480, m.y + m.h - 30, 220, 38, 'Alla battaglia!', () => {
      m.close(); layer.destroy(); this.startArena();
    }, { color: 0xc0463a, size: 17 }));
  }

  // ================= ARENA =================
  startArena() {
    this.children.list.filter(c => c.depth === -1).forEach(c => c.destroy());
    this.add.image(0, 0, `bg_${this.terrain}`).setOrigin(0).setScale(3).setDepth(-10);
    this.weather();
    // barra superiore
    const top = this.add.graphics().setDepth(50);
    top.fillStyle(0x14111e, 0.82); top.fillRect(0, 0, 960, 46);
    this.roundTxt = T(this, 14, 13, '', { size: 16, bold: true, color: C.yellow }).setDepth(51);
    this.banner = T(this, 480, 64, '', { size: 20, bold: true, ox: 0.5, stroke: '#14111e', strokeW: 6 }).setDepth(60);
    this.orderLayer = this.add.container(0, 0).setDepth(51);
    this.terrainButton();
    this.speedBtn = button(this, 566, 23, 84, 32, 'Veloce: no', () => {
      this.speed = this.speed === 1 ? 2.2 : 1;
      this.speedBtn.setLabel(this.speed === 1 ? 'Veloce: no' : 'Veloce: sì');
    }, { size: 13 });
    this.speedBtn.setDepth(52);
    // pannello mosse
    this.actPanel = this.add.container(0, 0).setDepth(70);
    this.cardIntro();
  }

  // In alto a destra: terreno e quanti bonus (frecce verdi) e malus (frecce rosse) hanno le due squadre.
  terrainButton() {
    const t = TERRAINS[this.terrain];
    const fake = B.createBattle(G.run.team, this.enemyChars, this.terrain);
    const count = side => {
      let up = 0, down = 0;
      for (const f of B.all(fake).filter(x => x.side === side)) for (const e of B.terrainEffectsFor(fake, f)) e.good ? up++ : down++;
      return { up, down };
    };
    const me = count('p'), foe = count('e');
    const tb = button(this, 790, 23, 320, 34, '', () => this.toggleTerrainInfo(), { color: t.colors.wheel }).setDepth(52);
    const name = T(this, -150, 0, t.name, { size: 15, bold: true, oy: 0.5, stroke: '#14111e', strokeW: 4 });
    tb.add(name);
    // le scritte si mettono una dopo l'altra, in base alla loro larghezza
    let x = -150 + Math.max(70, name.width + 16);
    const add = (str, o) => { const tx = T(this, x, 0, str, { oy: 0.5, stroke: '#14111e', strokeW: 3, ...o }); tb.add(tx); x += tx.width; return tx; };
    const g = this.add.graphics(); tb.add(g);
    const chip = (label, c) => {
      add(label, { size: 12 }); x += 12;
      arrow(g, x, -1, true, c.up > 0); x += 8;
      add(`${c.up}`, { size: 13, bold: true, color: c.up ? '#9cf07a' : '#8a809e' }); x += 12;
      arrow(g, x, -1, false, c.down > 0); x += 8;
      add(`${c.down}`, { size: 13, bold: true, color: c.down ? '#ff8a7a' : '#8a809e' }); x += 18;
    };
    chip('Tu', me);
    chip('Nemici', foe);
  }

  weather() {
    const id = this.terrain;
    if (id === 'neve') this.add.particles(0, 0, 'px', { x: { min: 0, max: 960 }, y: -10, lifespan: 7000, speedY: { min: 30, max: 70 }, speedX: { min: -20, max: 10 }, scale: { min: 1, max: 2 }, alpha: 0.9, frequency: 60 }).setDepth(-5);
    if (id === 'vulcano') this.add.particles(0, 0, 'px', { x: { min: 0, max: 960 }, y: 560, lifespan: 4000, speedY: { min: -80, max: -40 }, speedX: { min: -15, max: 15 }, tint: [0xff7a2a, 0xffb84a, 0xe2443a], scale: { min: 1, max: 2 }, alpha: { start: 1, end: 0 }, frequency: 90 }).setDepth(-5);
    if (id === 'foresta') this.add.particles(0, 0, 'px', { x: { min: 0, max: 960 }, y: -10, lifespan: 9000, speedY: { min: 20, max: 40 }, speedX: { min: -30, max: 30 }, tint: [0x6cc04a, 0xd8b04a], scale: 2, alpha: 0.8, frequency: 400 }).setDepth(-5);
    if (id === 'deserto') this.add.particles(0, 0, 'px', { x: -10, y: { min: 300, max: 540 }, lifespan: 5000, speedX: { min: 120, max: 220 }, tint: 0xf2cf8a, scale: 1, alpha: 0.6, frequency: 120 }).setDepth(-5);
    if (id === 'giardino') this.add.particles(0, 0, 'px', { x: { min: 0, max: 960 }, y: -10, lifespan: 9000, speedY: { min: 20, max: 40 }, speedX: { min: -30, max: 30 }, tint: [0xf09aa8, 0xffffff, 0xf6d24a], scale: 2, alpha: 0.85, frequency: 300 }).setDepth(-5);
    if (id === 'montagna') this.add.particles(0, 0, 'px', { x: -10, y: { min: 60, max: 400 }, lifespan: 6000, speedX: { min: 140, max: 240 }, speedY: { min: -6, max: 6 }, tint: 0xffffff, scale: { min: 1, max: 2 }, alpha: 0.5, frequency: 160 }).setDepth(-5);
  }

  slotOf(side, pos) { return (side === 'p' ? SLOTS_P : SLOTS_E)[pos]; }

  // ================= ENTRATA DELLE CARTE =================
  async cardIntro() {
    // nemici: le carte scendono dall'alto e si trasformano
    this.enemyCards = [];
    const eAnims = this.enemyChars.map((ch, i) => (async () => {
      const s = SLOTS_E[i];
      const card = cardFace(this, ch); card.setPosition(s.x, -100).setDepth(80);
      await wait(this, i * 160);
      await tweenP(this, { targets: card, y: s.y - 70, duration: 420, ease: 'Back.easeOut' });
      await wait(this, 220);
      await this.transform(card, s, ch, 'e', i);
    })());
    await Promise.all(eAnims);

    // giocatore: scegli l'ordine cliccando le carte coperte
    const team = G.run.team;
    if (team.length === 1) {
      const card = cardBack(this); card.setPosition(480, 610).setDepth(80);
      await tweenP(this, { targets: card, y: 470, duration: 300, ease: 'Back.easeOut' });
      await this.placeCard(card, team[0], 0);
      this.order = [team[0]];
      return this.beginBattle();
    }
    const hint = T(this, 480, 96, 'Clicca le carte nell\'ordine di schieramento:\nla prima va in prima linea.', { size: 17, bold: true, ox: 0.5, align: 'center', stroke: '#14111e', strokeW: 6 }).setDepth(90);
    this.order = [];
    let placed = 0;
    const cards = team.map((ch, i) => {
      const card = cardBack(this); const x = 480 + (i - (team.length - 1) / 2) * 124;
      card.setPosition(x, 640).setDepth(80);
      this.tweens.add({ targets: card, y: 466, duration: 380, delay: i * 90, ease: 'Back.easeOut' });
      const z = this.add.zone(x, 466, CARD_W, CARD_H).setInteractive({ useHandCursor: true }).setDepth(81);
      z.on('pointerover', () => { if (!card.used) card.y = 456; });
      z.on('pointerout', () => { if (!card.used) card.y = 466; });
      z.on('pointerdown', () => {
        if (card.used) return;
        card.used = true; z.destroy();
        const pos = this.order.length; this.order.push(ch);
        // la battaglia parte solo quando TUTTE le carte hanno finito di trasformarsi
        this.placeCard(card, ch, pos).then(() => { placed++; if (placed === team.length && !this.started) { hint.destroy(); skip.destroy(); this.beginBattle(); } });
      });
      return { card, z, ch };
    });
    const skip = button(this, 880, 500, 120, 34, 'Automatico', () => {
      cards.forEach(c => { if (!c.card.used) c.z.emit('pointerdown'); });
    }, { size: 14 }).setDepth(90);
  }

  async placeCard(card, ch, pos) {
    const s = SLOTS_P[pos];
    await tweenP(this, { targets: card, scaleX: 0, duration: 110 });
    const face = cardFace(this, ch); face.setPosition(card.x, card.y).setDepth(80).setScale(0, 1);
    card.destroy();
    await tweenP(this, { targets: face, scaleX: 1, duration: 110 });
    await tweenP(this, { targets: face, x: s.x, y: s.y - 70, duration: 380, ease: 'Cubic.easeInOut' });
    await this.transform(face, s, ch, 'p', pos);
  }

  // la carta si illumina, si scompone in pixel e appare lo sprite
  async transform(card, s, ch, side, pos) {
    await tweenP(this, { targets: card, scale: 1.12, duration: 120, yoyo: true });
    const color = CLASSES[ch.cls].color;
    for (let i = 0; i < 46; i++) {
      const p = this.add.image(card.x + (Math.random() - 0.5) * CARD_W, card.y + (Math.random() - 0.5) * CARD_H, 'px')
        .setTint(i % 3 ? color : 0xfff6e8).setScale(2 + Math.random() * 2).setDepth(85);
      this.tweens.add({ targets: p, x: s.x + (Math.random() - 0.5) * 60, y: s.y - 50 + (Math.random() - 0.5) * 60, alpha: 0, scale: 0.5, duration: 420 + Math.random() * 200, ease: 'Cubic.easeIn', onComplete: () => p.destroy() });
    }
    card.destroy();
    const v = this.makeView(ch, side, pos);
    v.spr.setScale(0);
    await tweenP(this, { targets: v.spr, scale: SCALE, duration: 300, ease: 'Back.easeOut' });
    this.tweens.add({ targets: v.ui, alpha: 1, duration: 200 });
  }

  makeView(ch, side, pos) {
    const s = this.slotOf(side, pos);
    const id = `${side}${pos}`;
    const shadow = this.add.ellipse(s.x, s.y - 2, 80, 16, 0x000000, 0.28).setDepth(s.y - 1);
    const spr = this.add.image(s.x, s.y, fighterKey(ch.animal, ch.cls)).setOrigin(0.5, 1).setScale(SCALE).setDepth(s.y);
    if (side === 'e') spr.setFlipX(true);
    const ui = this.add.container(s.x, s.y - 128).setDepth(300).setAlpha(0);
    const name = T(this, 0, -18, ch.title === 'Boss' ? 'BOSS · Tasso guerriero' : side === 'p' ? `${chShort(ch)} · Liv. ${ch.level || 1}` : chShort(ch), { size: 13, bold: true, ox: 0.5, stroke: '#14111e', strokeW: 4 });
    const bar = hpBar(this, 92, 9);
    const hpT = T(this, 50, -3, '', { size: 12, bold: true, stroke: '#14111e', strokeW: 3 });
    const charge = this.add.graphics();
    const stT = T(this, 0, 22, '', { size: 11, bold: true, ox: 0.5, stroke: '#14111e', strokeW: 3, align: 'center' });
    ui.add([name, bar, hpT, charge, stT]);
    const v = { id, ch, side, pos, spr, ui, bar, hpT, charge, stT, shadow, x: s.x, y: s.y };
    this.views[id] = v;
    v.drawCharge = (r, ready) => {
      charge.clear();
      charge.fillStyle(0x14111e, 1); charge.fillRect(-47, 12, 94, 5);
      charge.fillStyle(ready ? 0xf6d24a : 0x9a7ae0, 1); charge.fillRect(-46, 13, Math.round(92 * r), 3);
    };
    const st = this.statsPreview(ch);
    bar.set(ch.hp / st); hpT.setText(`${ch.hp}`);
    v.drawCharge(0, false);
    return v;
  }

  statsPreview(ch) {
    return computeStats(ch).hp;
  }

  // ================= BATTAGLIA =================
  async beginBattle() {
    this.started = true;
    G.run.team = this.order.slice();
    this.battle = B.createBattle(this.order, this.enemyChars, this.terrain);
    // bacche blu dell'evento: la squadra parte con l'ultimate gia' carica a meta'
    if (G.run.nextBattle && G.run.nextBattle.charge) {
      for (const f of this.battle.player) f.charge = Math.max(f.charge, G.run.nextBattle.charge);
      G.run.nextBattle = null;
    }
    for (const f of B.all(this.battle)) {
      const v = this.views[f.id];
      if (v) {
        v.f = f; this.attachTargetZone(v);
        const eff = B.terrainEffectsFor(this.battle, f);
        const g = this.add.graphics();
        if (eff.some(e => e.good)) arrow(g, -62, 3, true, true);
        if (eff.some(e => !e.good)) arrow(g, -62, eff.some(e => e.good) ? 14 : 3, false, true);
        v.ui.add(g);
      }
    }
    this.refreshAll();
    const b = this.battle;
    while (!B.outcome(b)) {
      b.round += 1;
      this.roundTxt.setText(`Round ${b.round}`);
      const order = B.turnOrder(b);
      for (let i = 0; i < order.length; i++) {
        const f = B.byId(b, order[i]);
        this.drawOrder(order, i);
        if (f.ko || B.outcome(b)) continue;
        // un errore in un turno non deve fermare la battaglia: lo si mostra e si va avanti
        try {
          const v = this.views[f.id];
          this.tweens.add({ targets: v.spr, y: v.y - 8, duration: 120, yoyo: true });
          const st = B.startTurn(b, f);
          await this.play(st.events);
          if (!st.skip && !f.ko) {
            let choice;
            if (f.side === 'p') choice = await this.playerChoose(f);
            else { await wait(this, 380 / this.speed); choice = B.aiChoose(b, f); }
            const ev = B.act(b, f, choice.ref, choice.target);
            await this.play(ev);
          }
          await this.play(B.endTurn(b, f));
        } catch (err) {
          console.error(err); window.zampeError?.(err.stack || err);
          this.actPanel.removeAll(true); this.clearTargeting();
        }
        this.refreshAll();
      }
      await this.play(B.endRound(b));
      this.refreshAll();
    }
    await wait(this, 500);
    this.finish(B.outcome(b));
  }

  drawOrder(order, current) {
    this.orderLayer.removeAll(true);
    const list = order.map(id => B.byId(this.battle, id));
    const x0 = 120;
    this.orderLayer.add(T(this, x0, 13, 'Turni:', { size: 14, color: C.dim }));
    list.forEach((f, i) => {
      const x = x0 + 76 + i * 44;
      const g = this.add.graphics();
      const done = i < current, now = i === current;
      g.fillStyle(f.side === 'p' ? 0x2f5aa8 : 0xa8322f, f.ko ? 0.25 : done ? 0.45 : 1); g.fillRoundedRect(x - 18, 4, 36, 38, 5);
      if (now) { g.lineStyle(3, 0xf6d24a, 1); g.strokeRoundedRect(x - 18, 4, 36, 38, 5); }
      const im = this.add.image(x, 42, fighterKey(f.animal, f.cls)).setOrigin(0.5, 1).setScale(0.8).setFlipX(f.side === 'e').setAlpha(f.ko || done ? 0.45 : 1);
      this.orderLayer.add([g, im]);
    });
  }

  refreshAll() {
    for (const f of B.all(this.battle)) {
      const v = this.views[f.id]; if (!v) continue;
      v.bar.set(f.hp / f.stats.hp, f.st.shield / f.stats.hp);
      v.hpT.setText(`${f.hp}`);
      v.drawCharge(f.ultUsed ? 0 : f.charge / 100, B.moveReady(f, 'ult'));
      const tags = [];
      if (f.st.shield > 0) tags.push(`Scudo ${f.st.shield}`);
      if (f.st.poison > 0) tags.push(`Veleno ${f.st.poison}`);
      if (f.st.stun > 0) tags.push('Stordito');
      if (f.st.taunt > 0) tags.push('Provoca');
      if (f.st.critNext) tags.push('Mira');
      if (f.st.buff > 0) tags.push(`Danno +${Math.round(f.st.buffAmt * 100)}%`);
      if (f.st.weak > 0) tags.push('Indebolito');
      if (f.st.harden > 0) tags.push('Pietra');
      if (f.st.guard > 0) tags.push('Protetto');
      v.stT.setText(tags.join(' · '));
      if (f.ko) { v.spr.setAlpha(0.3).setTint(0x555566); v.ui.setAlpha(0.35); }
    }
  }

  attachTargetZone(v) {
    const z = this.add.zone(v.x, v.y - 60, 100, 130).setInteractive({ useHandCursor: false }).setDepth(250);
    v.zone = z;
    z.on('pointerdown', () => {
      if (!this.targeting) return;
      if (this.targeting.ids.includes(v.id)) this.targeting.resolve(v.id);
      else floatText(this, v.x, v.y - 150, 'Non è un bersaglio valido', C.dim, 15);
    });
    z.on('pointerover', () => {
      if (this.targeting && this.targeting.ids.includes(v.id)) v.spr.setTint(0xfff1a8);
      else if (!this.targeting && v.f) tooltip.show(this, this.fighterTip(v.f), v.x, v.y - 140);
    });
    z.on('pointerout', () => { if (!v.f || !v.f.ko) v.spr.clearTint(); tooltip.hide(this); });
  }

  fighterTip(f) {
    const eff = B.terrainEffectsFor(this.battle, f).map(e => (e.good ? '+ ' : '- ') + e.text);
    return [`${f.name}${f.side === 'e' ? ' (nemico)' : ''}`, `HP ${f.hp}/${f.stats.hp} · ATT ${f.stats.att} · MAG ${f.stats.mag} · DIF ${f.stats.def} · SPI ${f.stats.spi} · VEL ${f.stats.spd}`,
      ...(eff.length ? eff : ['Nessun effetto del terreno'])].join('\n');
  }

  // Il giocatore sceglie mossa e bersaglio.
  playerChoose(f) {
    return new Promise(resolve => {
      const p = this.actPanel; p.removeAll(true);
      const g = this.add.graphics();
      g.fillStyle(0x14111e, 0.9); g.fillRoundedRect(8, 458, 944, 76, 10);
      g.lineStyle(2, 0xf6d24a, 0.9); g.strokeRoundedRect(8, 458, 944, 76, 10);
      p.add(g);
      p.add(T(this, 22, 466, `Tocca a: ${f.name}`, { size: 14, bold: true, color: C.yellow }));
      const cls = CLASSES[f.cls];
      const refs = [0, 1, 2, 'ult'];
      refs.forEach((ref, i) => {
        const mv = B.getMove(f, ref);
        const ready = B.moveReady(f, ref);
        let label = mv.name;
        if (ref === 'ult') label = f.ultUsed ? `${mv.name} (usata)` : ready ? `★ ${mv.name}` : `${mv.name} ${Math.floor(f.charge)}%`;
        else if (!ready) label = `${mv.name} (tra ${f.cooldowns[ref]})`;
        const lvl = ref === 'ult' ? '' : `\nLivello ${f.moveLevels[ref]}. Ricarica: ${moveCooldown(mv, f.moveLevels[ref]) || 'nessuna'}.`;
        const once = f.tal.flags.ultTwice ? '\nDue volte per battaglia (la seconda al 60%), quando la barra viola è piena.' : '\nUna volta per battaglia, quando la barra viola è piena.';
        const tip = `${mv.desc}${lvl}${ref === 'ult' ? once : ''}`;
        const b = button(this, 128 + i * 236, 506, 224, 40, label, () => this.pickTarget(f, ref, resolve), {
          disabled: !ready, tip, size: 15, color: ref === 'ult' ? 0x8a5a1a : cls.color,
        });
        p.add(b);
      });
    });
  }

  pickTarget(f, ref, resolve) {
    try { this.pickTargetInner(f, ref, resolve); } catch (err) {
      console.error(err); window.zampeError?.(err.stack || err);
      this.clearTargeting(); this.actPanel.removeAll(true);
      const t = B.validTargets(this.battle, f, B.getMove(f, ref))[0];
      resolve({ ref, target: t && t.id });
    }
  }

  pickTargetInner(f, ref, resolve) {
    const move = B.getMove(f, ref);
    const valid = B.validTargets(this.battle, f, move);
    const done = target => {
      this.actPanel.removeAll(true);
      this.clearTargeting();
      resolve({ ref, target });
    };
    if (move.target === 'self' || move.target === 'allAllies' || move.target === 'allEnemies' || move.target === 'randomEnemies' || valid.length === 1) return done(valid[0] && valid[0].id);
    // modalita' bersaglio
    this.actPanel.removeAll(true);
    const g = this.add.graphics();
    g.fillStyle(0x14111e, 0.9); g.fillRoundedRect(8, 458, 944, 76, 10);
    this.actPanel.add(g);
    this.actPanel.add(T(this, 480, 482, move.target === 'ally' ? `${move.name}: scegli un alleato` : `${move.name}: scegli il bersaglio`, { size: 18, bold: true, ox: 0.5, color: C.yellow }));
    this.actPanel.add(button(this, 860, 496, 140, 36, 'Indietro', () => { this.clearTargeting(); this.actPanel.removeAll(true); this.playerChoose(f).then(resolve); }, { size: 14 }));
    const ids = valid.map(x => x.id);
    this.targeting = { ids, resolve: done };
    this.markers = ids.map(id => {
      const v = this.views[id];
      const mk = this.add.triangle(v.x, v.y - 150, 0, 0, 20, 0, 10, 14, 0xf6d24a).setStrokeStyle(2, 0x14111e).setDepth(320);
      this.tweens.add({ targets: mk, y: v.y - 140, duration: 350, yoyo: true, repeat: -1 });
      return mk;
    });
  }

  clearTargeting() {
    this.targeting = null;
    (this.markers || []).forEach(m => m.destroy());
    this.markers = [];
    for (const v of Object.values(this.views)) if (v.f && !v.f.ko) v.spr.clearTint();
  }

  // ================= ANIMAZIONE DEGLI EVENTI =================
  async play(events) {
    for (let i = 0; i < events.length; i++) {
      try { await this.playOne(events, i); } catch (err) { console.error(err); window.zampeError?.(err.stack || err); }
      this.refreshAll();
    }
  }

  async playOne(events, i) {
    {
      const e = events[i];
      const sp = this.speed;
      if (e.t === 'move') {
        const targets = [];
        for (let j = i + 1; j < events.length && events[j].t !== 'move'; j++) if (events[j].target && !targets.includes(events[j].target) && ['dmg', 'miss', 'shield', 'status'].includes(events[j].t)) targets.push(events[j].target);
        await this.animMove(e, targets);
      } else if (e.t === 'dmg') {
        const v = this.views[e.target];
        const f = B.byId(this.battle, e.target);
        if (!e.poison && !e.burn) {
          v.spr.setTintFill(0xffffff);
          this.time.delayedCall(80 / sp, () => { if (!f.ko) v.spr.clearTint(); });
          this.tweens.add({ targets: v.spr, x: v.x + (v.side === 'p' ? -8 : 8), duration: 50 / sp, yoyo: true, repeat: 1 });
          if (e.crit) this.cameras.main.shake(120, 0.006);
        }
        const col = e.poison ? '#9be05a' : e.burn ? '#ff9a4a' : e.crit ? C.yellow : C.ink;
        floatText(this, v.x + (Math.random() - 0.5) * 20, v.y - 120, `${e.crit ? 'Critico! ' : ''}-${e.amount}${e.absorbed ? ` (scudo ${e.absorbed})` : ''}`, col, e.crit ? 24 : 20);
        v.bar.set(f.hp / f.stats.hp, f.st.shield / f.stats.hp); v.hpT.setText(`${f.hp}`);
        await wait(this, 220 / sp);
      } else if (e.t === 'miss') {
        const v = this.views[e.target];
        this.tweens.add({ targets: v.spr, x: v.x + (v.side === 'p' ? -24 : 24), duration: 120 / sp, yoyo: true });
        floatText(this, v.x, v.y - 120, 'Schivato!', C.dim);
        await wait(this, 260 / sp);
      } else if (e.t === 'heal') {
        const v = this.views[e.target];
        floatText(this, v.x, v.y - 120, `+${e.amount}`, C.green);
        await wait(this, 260 / sp);
      } else if (e.t === 'shield') {
        const v = this.views[e.target];
        const ring = this.add.circle(v.x, v.y - 55, 60, 0x7fe3f0, 0.25).setStrokeStyle(3, 0x7fe3f0).setDepth(v.y + 1);
        this.tweens.add({ targets: ring, alpha: 0, scale: 1.3, duration: 600 / sp, onComplete: () => ring.destroy() });
        floatText(this, v.x, v.y - 120, `Scudo +${e.amount}`, '#7fe3f0');
        await wait(this, 300 / sp);
      } else if (e.t === 'status') {
        const v = this.views[e.target];
        floatText(this, v.x, v.y - 140, e.text, STATUS_COL[e.status] || C.ink, 17);
        await wait(this, 240 / sp);
      } else if (e.t === 'ko') {
        const v = this.views[e.target];
        floatText(this, v.x, v.y - 150, 'KO', C.red, 26);
        await tweenP(this, { targets: v.spr, alpha: 0.3, angle: v.side === 'p' ? -12 : 12, duration: 380 / sp });
        v.spr.setTint(0x555566); v.ui.setAlpha(0.35);
      } else if (e.t === 'revive') {
        const v = this.views[e.target];
        v.spr.clearTint(); v.ui.setAlpha(1);
        await tweenP(this, { targets: v.spr, alpha: 1, angle: 0, duration: 380 / sp });
        floatText(this, v.x, v.y - 150, `Rianimato! +${e.amount}`, C.green, 22);
        this.cameras.main.flash(150, 200, 255, 200);
        await wait(this, 420 / sp);
      } else if (e.t === 'survive') {
        const v = this.views[e.target];
        floatText(this, v.x, v.y - 150, e.text, C.yellow, 22);
        this.cameras.main.flash(150, 255, 230, 120);
        await wait(this, 420 / sp);
      } else if (e.t === 'text') {
        this.banner.setText(e.text).setAlpha(1);
        await wait(this, 650 / sp);
      }
    }
  }

  async animMove(e, targets) {
    const sp = this.speed;
    const av = this.views[e.actor];
    this.banner.setText(`${av.f ? av.f.name : chShort(av.ch)}: ${e.move}${e.ult ? '!' : ''}`).setColor(e.ult ? C.yellow : C.ink).setAlpha(1);
    if (e.ult) {
      this.cameras.main.flash(200, 246, 210, 74);
      const glow = this.add.circle(av.x, av.y - 55, 30, 0xf6d24a, 0.5).setDepth(av.y - 1);
      await tweenP(this, { targets: glow, scale: 3, alpha: 0, duration: 450 / sp });
      glow.destroy();
    }
    const tv = targets.map(id => this.views[id]).filter(Boolean);
    if (e.kind === 'support') {
      await tweenP(this, { targets: av.spr, scaleY: SCALE * 1.08, duration: 140 / sp, yoyo: true });
      return;
    }
    const melee = (e.cls === 'guerriero' || e.cls === 'guardiano') && e.target !== 'allEnemies';
    if (melee && tv[0]) {
      const dx = tv[0].x - av.x, dir = Math.sign(dx);
      await tweenP(this, { targets: av.spr, x: tv[0].x - dir * 80, y: tv[0].y, duration: 200 / sp, ease: 'Cubic.easeIn' });
      this.tweens.add({ targets: av.spr, x: av.x, y: av.y, duration: 260 / sp, delay: 120 / sp, ease: 'Cubic.easeOut' });
      return;
    }
    if (e.cls === 'guerriero') { // fendente: un'onda d'urto verso tutti
      await tweenP(this, { targets: av.spr, x: av.x + (av.side === 'p' ? 40 : -40), duration: 140 / sp, yoyo: true });
      for (const t of tv) this.slash(t);
      await wait(this, 160 / sp);
      return;
    }
    // proiettili: frecce (arciere) o globi magici (mago)
    await tweenP(this, { targets: av.spr, x: av.x + (av.side === 'p' ? -10 : 10), duration: 90 / sp, yoyo: true });
    const shots = (e.target === 'randomEnemies' ? tv : tv).map((t, k) => new Promise(res => {
      const isArrow = e.cls === 'arciere';
      const proj = isArrow
        ? this.add.rectangle(av.x, av.y - 60, 22, 3, 0xfff6e8).setDepth(350)
        : this.add.circle(av.x, av.y - 60, 8, { guaritore: 0xffe08a, bardo: 0xff8ad0 }[e.cls] || 0xb08aff).setStrokeStyle(2, 0xfff6e8).setDepth(350);
      proj.setRotation(Math.atan2(t.y - av.y, t.x - av.x));
      if (!isArrow) {
        const trail = this.add.particles(0, 0, 'px', { follow: proj, lifespan: 300, scale: { start: 2, end: 0 }, tint: [0xb08aff, 0x7fe3f0], frequency: 20 }).setDepth(349);
        this.time.delayedCall(700, () => trail.destroy());
      }
      this.tweens.add({ targets: proj, x: t.x, y: t.y - 60, duration: 260 / sp, delay: k * 70 / sp, ease: 'Quad.easeIn', onComplete: () => { proj.destroy(); res(); } });
    }));
    await Promise.all(shots);
  }

  slash(t) {
    const g = this.add.graphics().setDepth(360);
    g.lineStyle(4, 0xfff6e8, 1);
    g.beginPath(); g.arc(t.x, t.y - 60, 40, -2.4, -0.6); g.strokePath();
    this.tweens.add({ targets: g, alpha: 0, duration: 300, onComplete: () => g.destroy() });
  }

  // ================= FINE =================
  finish(result) {
    const run = G.run;
    B.writeBack(this.battle, ECONOMY.koReviveHp, result === 'win' ? ECONOMY.winHeal : 0);
    this.actPanel.removeAll(true);
    if (result === 'win') {
      run.log.battles += 1;
      if (this.isDuel || this.node.type === 'domatore') run.log.elites = (run.log.elites || 0) + 1;
      if (this.isBoss) { run.over = 'win'; go(this, 'End', { result: 'win' }); return; }
      const defeated = this.enemyChars;
      go(this, 'Reward', { type: this.isDuel ? 'duello' : this.node.type, defeated, floor: depthOf(G.run, this.node.floor), xpScale: xpScaleOf(G.run), terrain: this.terrain });
    } else {
      run.over = 'lose';
      go(this, 'End', { result: 'lose' });
    }
  }

  toggleTerrainInfo() {
    if (this.tInfo) { this.tInfo.close(); this.tInfo = null; return; }
    const t = TERRAINS[this.terrain];
    const m = modal(this, 620, 400, `${t.name}: bonus e malus`);
    this.tInfo = m;
    m.ct.add(T(this, 480, m.y + 52, t.specialDesc, { size: 14, ox: 0.5, color: C.dim, wrap: 560, align: 'center' }));
    let y = m.y + 86;
    const list = this.battle ? B.all(this.battle).filter(f => !f.ko) : [];
    for (const f of list) {
      const eff = B.terrainEffectsFor(this.battle, f);
      m.ct.add(T(this, m.x + 26, y, `${f.side === 'p' ? 'Tu' : 'Nemico'} · ${f.name}`, { size: 14, bold: true, color: f.side === 'p' ? '#9cc4ff' : '#ff9c9c' }));
      if (!eff.length) m.ct.add(T(this, m.x + 270, y, 'Nessun effetto', { size: 13, color: C.dim }));
      eff.forEach((e, k) => m.ct.add(T(this, m.x + 270, y + k * 18, (e.good ? '+ ' : '- ') + e.text, { size: 13, color: e.good ? C.green : C.red })));
      y += 18 * Math.max(1, eff.length) + 8;
    }
    m.ct.add(button(this, 480, m.y + m.h - 28, 140, 34, 'Chiudi', () => { m.close(); this.tInfo = null; }));
  }
}

// freccetta pixel: su (verde) per un bonus, giu' (rossa) per un malus
function arrow(g, x, y, up, active) {
  const col = !active ? 0x5a5070 : up ? 0x6cd04a : 0xe2443a;
  g.fillStyle(0x14111e, 1);
  if (up) g.fillTriangle(x - 6, y + 4, x + 6, y + 4, x, y - 5); else g.fillTriangle(x - 6, y - 4, x + 6, y - 4, x, y + 5);
  g.fillStyle(col, 1);
  if (up) g.fillTriangle(x - 4, y + 3, x + 4, y + 3, x, y - 3); else g.fillTriangle(x - 4, y - 3, x + 4, y - 3, x, y + 3);
}

function chShort(ch) {
  const base = `${ch.animal[0].toUpperCase()}${ch.animal.slice(1)} ${CLASSES[ch.cls].name.toLowerCase()}`;
  return base;
}
