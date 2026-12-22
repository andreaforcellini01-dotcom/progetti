import { T, C, button, panel, titlePlate, tooltip, hpBar, floatText, cardFace, cardBack, CARD_W, CARD_H, modal } from '../ui/widgets.js';
import { slot } from '../ui/skin.js';
import { fighterKey } from '../ui/textures.js';
import { Idler } from '../ui/idle.js';
import * as FX from '../ui/battleFx.js';
import { TERRAINS } from '../data/terrains.js';
import { CLASSES } from '../data/classes.js';
import { ECONOMY } from '../data/items.js';
import * as B from '../core/battle.js';
import { moveCooldown, computeStats } from '../core/stats.js';
import { nodeById, enemiesFor, wheelTerrains, bossTerrain, pick, depthOf, xpScaleOf } from '../core/run.js';
import { G, go, wait, tweenP } from '../state.js';
import { backdrop } from '../ui/scenery.js';

const { SCALE } = FX;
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
    this.playing = false; this.midCombo = false;
    this.targeting = null; this.tInfo = null; this.markers = null; this.tweens.timeScale = 1;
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
    layer.add(titlePlate(this, 480, 32, this.isBoss ? 'Il boss combatte sempre in Foresta' : 'La ruota dei terreni', { size: 24, minW: 360 }));
    const typeName = this.isDuel ? 'Sfida: uno contro tutti' : { battaglia: 'Animali selvatici', domatore: 'Scontro élite', boss: 'Boss: il Tasso guerriero' }[this.node.type];
    layer.add(T(this, 480, 58, typeName, { size: 16, ox: 0.5, color: C.ink, stroke: '#14111e', strokeW: 4 }));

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
    const rim = this.add.graphics(); rim.lineStyle(18, 0x1a1018, 1); rim.strokeCircle(cx, cy, R + 7); rim.lineStyle(12, 0x8f5c34, 1); rim.strokeCircle(cx, cy, R + 7); rim.lineStyle(3, 0xdca868, 1); rim.strokeCircle(cx, cy, R + 11);
    for (let i = 0; i < 12; i++) { rim.fillStyle(0xf3cc58, 1); rim.fillRect(Math.round(cx + Math.cos(i * Math.PI / 6 + 0.26) * (R + 7)) - 2, Math.round(cy + Math.sin(i * Math.PI / 6 + 0.26) * (R + 7)) - 2, 4, 4); }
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
    backdrop(this, this.terrain);
    // barra superiore
    this.roundTxt = T(this, 20, 25, '', { size: 16, bold: true, color: C.yellow, oy: 0.5 }).setDepth(52);
    this.banner = T(this, 480, 64, '', { size: 20, bold: true, ox: 0.5, stroke: '#14111e', strokeW: 6 }).setDepth(60);
    this.orderLayer = this.add.container(0, 0).setDepth(51);
    this.terrainButton();
    this.speedBtn = button(this, 574, 25, 88, 36, 'Veloce: no', () => {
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
    const tb = button(this, 788, 25, 324, 36, '', () => this.toggleTerrainInfo(), { color: t.colors.wheel }).setDepth(52);
    const name = T(this, -148, -2, t.short || t.name, { size: 15, bold: true, oy: 0.5, stroke: '#14111e', strokeW: 4 });
    tb.add(name);
    // le scritte si mettono una dopo l'altra, in base alla loro larghezza
    let x = -148 + Math.max(70, name.width + 16);
    const add = (str, o) => { const tx = T(this, x, -2, str, { oy: 0.5, stroke: '#14111e', strokeW: 3, ...o }); tb.add(tx); x += tx.width; return tx; };
    const g = this.add.graphics(); tb.add(g);
    const chip = (label, c) => {
      add(label, { size: 12 }); x += 12;
      arrow(g, x, -3, true, c.up > 0); x += 8;
      add(`${c.up}`, { size: 13, bold: true, color: c.up ? '#9cf07a' : '#8a809e' }); x += 12;
      arrow(g, x, -3, false, c.down > 0); x += 8;
      add(`${c.down}`, { size: 13, bold: true, color: c.down ? '#ff8a7a' : '#8a809e' }); x += 18;
    };
    chip('Tu', me);
    chip('Nemici', foe);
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
    const idler = new Idler(this, spr, ch.animal, ch.cls);
    const ui = this.add.container(s.x, s.y - 128).setDepth(300).setAlpha(0);
    const name = T(this, 0, -23, ch.title === 'Boss' ? 'BOSS · Tasso guerriero' : side === 'p' ? `${chShort(ch)} · Liv. ${ch.level || 1}` : chShort(ch), { size: 13, bold: true, ox: 0.5, stroke: '#14111e', strokeW: 4 });
    const bar = hpBar(this, 92, 8, side === 'p' ? 0x5a9ae8 : 0xe0564a);
    const hpT = T(this, 54, -4, '', { size: 12, bold: true, stroke: '#14111e', strokeW: 3 });
    const charge = this.add.graphics();
    const stT = T(this, 0, 22, '', { size: 11, bold: true, ox: 0.5, stroke: '#14111e', strokeW: 3, align: 'center' });
    ui.add([name, bar, hpT, charge, stT]);
    const v = { id, ch, side, pos, spr, idler, dead: false, away: false, ui, bar, hpT, charge, stT, shadow, x: s.x, y: s.y };
    this.views[id] = v;
    v.drawCharge = (r, ready) => {
      charge.clear();
      charge.fillStyle(0x140d16, 1); charge.fillRect(-46, 12, 92, 6); charge.fillStyle(0x2c2030, 1); charge.fillRect(-44, 12, 88, 4);
      charge.fillStyle(ready ? 0xf6d24a : 0x9a7ae0, 1); charge.fillRect(-44, 12, Math.round(44 * r) * 2, 4);
    };
    const st = this.statsPreview(ch);
    bar.set(ch.hp / st); hpT.setText(`${ch.hp}`);
    v.drawCharge(0, false);
    return v;
  }

  // l'ombra segue l'animale a terra (nei salti resta giu')
  update() {
    for (const v of Object.values(this.views || {})) if (v.spr.active) {
      v.shadow.setPosition(v.spr.x, (v.gy ?? (v.away ? v.spr.y : v.y)) - 2);
      v.dome?.setPosition(v.spr.x, v.spr.y + 6).setDepth(v.spr.depth + 1);
      if (v.mark?.visible) v.mark.setPosition(v.spr.x - (v.side === 'p' ? 1 : -1) * 42, v.spr.y - 74 + Math.round(Math.sin(this.time.now / 160)) * 2).setDepth(v.spr.depth + 1);
    }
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
          FX.turnHop(this, v);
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
    for (const v of Object.values(this.views)) if (v.side === 'p' && B.outcome(b) === 'win') FX.cheer(this, v);
    await wait(this, 1000);
    this.finish(B.outcome(b));
  }

  drawOrder(order, current) {
    this.orderLayer.removeAll(true);
    const list = order.map(id => B.byId(this.battle, id));
    const x0 = 122;
    // la tavola di legno e' lunga quanto la fila dei turni
    this.orderLayer.add(panel(this, 8, 4, x0 + list.length * 40 - 8, 42, { corners: false }));
    list.forEach((f, i) => {
      const x = x0 + i * 40 + 14;
      const done = i < current, now = i === current, off = f.ko || done;
      const s = slot(this, x - 18, now ? 5 : 7, 36, now ? 40 : 36, { fill: f.side === 'p' ? 0x3564b0 : 0xa8382f, line: f.side === 'p' ? 0x7fb0f0 : 0xf08a78, sel: now });
      const im = this.add.image(x, 41, fighterKey(f.animal, f.cls)).setOrigin(0.5, 1).setScale(0.75).setFlipX(f.side === 'e');
      if (off) { s.setTint(0x6a6070); im.setTint(0x6a6070); }
      this.orderLayer.add([s, im]);
    });
  }

  refreshAll() {
    for (const f of B.all(this.battle)) {
      const v = this.views[f.id]; if (!v) continue;
      if (!this.playing) { v.hp = f.hp; v.sh = f.st.shield; }
      v.bar.set(v.hp / f.stats.hp, v.sh / f.stats.hp);
      v.hpT.setText(`${v.hp}`);
      this.syncDome(v);
      v.drawCharge(f.ultUsed ? 0 : f.charge / 100, B.moveReady(f, 'ult'));
      const tags = [];
      if (v.sh > 0) tags.push(`Scudo ${v.sh}`);
      if (f.st.poison > 0) tags.push(`Veleno ${f.st.poison}`);
      if (f.st.stun > 0) tags.push('Stordito');
      if (f.st.taunt > 0) tags.push('Provoca');
      if (f.st.critNext) tags.push('Mira');
      if (f.st.buff > 0) tags.push(`Danno +${Math.round(f.st.buffAmt * 100)}%`);
      if (f.st.weak > 0) tags.push('Indebolito');
      if (f.st.harden > 0) tags.push('Pietra');
      if (f.st.guard > 0) tags.push('Protetto');
      // chi provoca porta un bersaglio finche' dura, chi ha preso la mira un mirino d'oro
      if (!this.playing) v.aimed = f.st.critNext;
      const mark = f.st.taunt > 0 ? 'fx_target' : v.aimed ? 'fx_aim' : null;
      if (mark && !v.mark) v.mark = this.add.image(v.x, v.y, mark).setScale(2);
      if (mark) v.mark.setTexture(mark);
      v.mark?.setVisible(!!mark && !v.dead);
      if (!this.midCombo) v.stT.setText(tags.join(' · '));
      // la caduta la disegna l'evento 'ko': qui lo sprite non si tocca
      v.ui.setAlpha(v.dead ? 0.35 : 1);
      if (!this.midCombo) v.idler.sleepy = f.st.stun > 0;
    }
  }

  // la cupola di Barriera si vede finche' lo scudo tiene
  syncDome(v) {
    const on = v.sh > 0 && !v.dead;
    if (on && !v.dome) FX.domeUp(this, v, this.speed);
    if (!on && v.dome) FX.domeDown(this, v, this.speed);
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
    z.on('pointerout', () => { if (!v.dead) v.spr.clearTint(); tooltip.hide(this); });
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
      p.add(panel(this, 8, 450, 944, 86));
      p.add(titlePlate(this, 480, 450, `Tocca a: ${f.name}`, { size: 15, h: 28 }));
      [0, 1, 2, 'ult'].forEach((ref, i) => p.add(this.moveTile(f, ref, 131 + i * 233, 498, () => this.pickTarget(f, ref, resolve))));
    });
  }

  // Tessera di una mossa: icona, nome, tipo e bersaglio, livello; se e' in ricarica, i turni che mancano.
  moveTile(f, ref, x, y, onClick) {
    const mv = B.getMove(f, ref), ready = B.moveReady(f, ref), ult = ref === 'ult', w = 228, h = 58;
    const lvl = ult ? '' : `\nLivello ${f.moveLevels[ref]}. Ricarica: ${moveCooldown(mv, f.moveLevels[ref]) || 'nessuna'}.`;
    const once = f.tal.flags.ultTwice ? '\nDue volte per battaglia (la seconda al 60%), quando la barra viola è piena.' : '\nUna volta per battaglia, quando la barra viola è piena.';
    const part = Math.floor(f.charge);
    const b = button(this, x, y, w, h, '', onClick, { disabled: !ready, tip: `${mv.desc}${ult ? once : lvl}`, color: ult ? 0xb8801c : CLASSES[f.cls].color, fillTo: ult && !f.ultUsed ? part / 100 : undefined });
    const L = -w / 2, face = this.add.container(0, 0);
    const box = slot(this, L + 8, -26, 44, 44, { fill: ready ? 0x2a2032 : 0x35303e, line: ready ? 0x7a5a48 : 0x5a5266 });
    const icon = this.add.image(L + 30, -4, `m_${mv.id}`).setScale(3);
    const name = T(this, L + 60, -25, mv.name, { size: 16, bold: true, color: ready ? C.ink : '#cfc8d8' });
    if (name.width > w - 72) name.setScale((w - 72) / name.width, 1);
    let sub = moveKind(mv);
    if (ult && f.ultUsed) sub = 'Già usata'; else if (ult && !ready) sub = `Carica ${part}%`; else if (!ready) sub = f.cooldowns[ref] === 1 ? 'Pronta al prossimo turno' : `Pronta tra ${f.cooldowns[ref]} turni`;
    const info = T(this, L + 60, -2, sub, { size: 12, color: ready ? '#ffeccc' : '#bdb4c8' });
    face.add([box, icon, name, info]);
    if (!ready) {
      icon.setTint(0x77707f);
      if (!ult) face.add(T(this, L + 30, -5, `${f.cooldowns[ref]}`, { size: 28, bold: true, ox: 0.5, oy: 0.5, color: C.yellow, stroke: '#1a1018', strokeW: 6 }));
    } else if (!ult) {
      // livello: tre tacche
      const g = this.add.graphics();
      for (let k = 0; k < 3; k++) { g.fillStyle(0x1a1018, 1); g.fillRect(w / 2 - 40 + k * 10, 8, 8, 8); g.fillStyle(k < f.moveLevels[ref] ? 0xf3cc58 : 0x5a4650, 1); g.fillRect(w / 2 - 38 + k * 10, 10, 4, 4); }
      face.add(g);
    } else {
      // ultimate pronta: brilla
      const glow = this.add.graphics(); glow.lineStyle(4, 0xfff2b0, 1); glow.strokeRect(L + 2, -h / 2 + 2, w - 4, h - 10);
      face.add(glow); this.tweens.add({ targets: glow, alpha: { from: 0.95, to: 0.1 }, duration: 520, yoyo: true, repeat: -1 });
    }
    b.addAt(face, b.list.length - 1); // sotto alla zona cliccabile
    // il contenuto scende insieme alla tavoletta
    b.zone.on('pointerdown', () => { if (b.isEnabled()) { face.y = 4; this.time.delayedCall(80, () => { if (face.active) face.y = 0; }); } });
    return b;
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
    this.actPanel.add(panel(this, 180, 470, 600, 62));
    this.actPanel.add(this.add.image(214, 501, `m_${move.id}`).setScale(2.5));
    this.actPanel.add(T(this, 244, 487, move.target === 'ally' ? `${move.name}: scegli un alleato` : `${move.name}: scegli il bersaglio`, { size: 18, bold: true, color: C.yellow }));
    this.actPanel.add(button(this, 702, 501, 128, 36, 'Indietro', () => { this.clearTargeting(); this.actPanel.removeAll(true); this.playerChoose(f).then(resolve); }, { size: 14, icon: 'u_back', iconScale: 1.5 }));
    const ids = valid.map(x => x.id);
    this.targeting = { ids, resolve: done };
    this.markers = ids.map(id => {
      const v = this.views[id];
      const mk = this.add.triangle(v.x, v.y - 170, 0, 0, 20, 0, 10, 14, 0xf6d24a).setStrokeStyle(2, 0x14111e).setDepth(320);
      this.tweens.add({ targets: mk, y: v.y - 160, duration: 350, yoyo: true, repeat: -1 });
      return mk;
    });
  }

  clearTargeting() {
    this.targeting = null;
    (this.markers || []).forEach(m => m.destroy());
    this.markers = [];
    for (const v of Object.values(this.views)) if (!v.dead) v.spr.clearTint();
  }

  // ================= ANIMAZIONE DEGLI EVENTI =================
  // Il motore calcola tutta la mossa in un colpo: durante l'animazione le barre seguono gli HP scritti
  // negli eventi (e.hp, e.sh), cosi' scendono a ogni colpo e non tutte insieme al primo.
  async play(events) {
    this.playing = true;
    const done = new Set();
    for (let i = 0; i < events.length; i++) {
      if (done.has(i)) continue;
      try {
        if (events[i].t === 'wave') await this.playWave(events, i, done);
        else await this.playOne(events, i, -1, done);
      } catch (err) { console.error(err); window.zampeError?.(err.stack || err); }
      this.refreshAll();
    }
    this.playing = false; this.midCombo = false;
    this.refreshAll();
  }

  // Un colpo di un'ultimate a piu' colpi: l'animazione, poi i danni di tutti i bersagli insieme.
  async playWave(events, i, done) {
    const e = events[i], next = events.findIndex((x, j) => j > i && x.t === 'wave');
    const hits = [];
    for (let j = i + 1; j < (next < 0 ? events.length : next); j++) if (events[j].t === 'miss' || (events[j].t === 'dmg' && !events[j].burn && !events[j].poison)) hits.push(j);
    const av = this.views[e.actor], last = next < 0;
    await FX.playWave(this, av, hits.map(j => this.views[events[j].target]).filter(Boolean), { cls: this.lastCls, i: e.i, last, evs: hits.map(j => events[j]) }, this.speed);
    this.midCombo = !last; // gli stati (es. Stordito) si mostrano solo dopo l'ultimo colpo
    if (last) FX.endWaves(this, av, this.speed);
    hits.forEach(j => done.add(j));
    await Promise.all(hits.map(j => this.playOne(events, j, e.i)));
  }

  // Mosse su tutti i nemici: Fendente li colpisce uno dopo l'altro mentre passa la mezzaluna, Esplosione tutti insieme.
  async sweepHits(events, i, done) {
    const next = events.findIndex((x, j) => j > i && x.t === 'move'), x0 = this.views[events[i].actor].x, hits = [];
    for (let j = i + 1; j < (next < 0 ? events.length : next); j++) if (events[j].t === 'miss' || (events[j].t === 'dmg' && !events[j].burn && !events[j].poison)) hits.push(j);
    const dist = j => Math.abs(this.views[events[j].target].x - x0), near = Math.min(...hits.map(dist));
    hits.forEach(j => done?.add(j));
    await Promise.all(hits.map(async j => { await wait(this, ((dist(j) - near) * (events[i].cls === 'mago' ? 0 : 0.75)) / this.speed); await this.playOne(events, j); }));
  }

  async playOne(events, i, wave = -1, done = null) {
    {
      const e = events[i];
      const sp = this.speed;
      const seen = this.views[e.target];
      if (seen) { if (e.hp != null) seen.hp = e.hp; if (e.sh != null) seen.sh = e.sh; if (e.t === 'ko') { seen.hp = 0; seen.sh = 0; } }
      if (e.t === 'move') {
        const targets = [];
        for (let j = i + 1; j < events.length && events[j].t !== 'move'; j++) if (events[j].target && !targets.includes(events[j].target) && ['dmg', 'miss', 'shield', 'status', 'heal'].includes(events[j].t)) targets.push(events[j].target);
        // com'e' andata per ognuno (preso, schivato, parato): le frecce si comportano di conseguenza
        const out = {};
        for (let j = i + 1; j < events.length && events[j].t !== 'move'; j++) if (events[j].t === 'miss' || events[j].t === 'dmg') out[events[j].target] ??= events[j];
        await this.animMove({ ...e, out }, targets);
        if (e.target === 'allEnemies' && !e.ult && (e.cls === 'guerriero' || e.cls === 'mago')) await this.sweepHits(events, i, done);
      } else if (e.t === 'dmg') {
        const v = this.views[e.target];
        const f = B.byId(this.battle, e.target);
        const spikes = e.burn && /Aculei|Spine/.test(events[i - 1]?.text || '');
        if (e.poison || e.burn) FX.shiver(this, v, spikes ? 'fx_hit' : e.poison && !v.onFire ? 'fx_bubble' : 'fx_flame', sp);
        if (e.absorbed > 0) { FX.domeHit(this, v, sp); this.syncDome(v); }
        if (!e.poison && !e.burn) FX.hurt(this, v, { sp, crit: e.crit, cls: this.lastCls, above: wave >= 0 && this.lastCls === 'arciere', absorbed: !e.amount && e.absorbed > 0 });
        const col = e.poison ? '#9be05a' : e.burn ? '#ff9a4a' : e.crit ? C.yellow : C.ink;
        // nelle ultimate a piu' colpi i numeri si mettono uno accanto all'altro invece che sovrapposti
        const dx = wave < 0 ? (Math.random() - 0.5) * 20 : ((wave % 3) - 1) * 40;
        floatText(this, v.x + dx, v.y - 120, `${e.crit ? 'Critico! ' : ''}-${e.amount}${e.absorbed ? ` (scudo ${e.absorbed})` : ''}`, col, e.crit ? 24 : 20);
        v.bar.set(v.hp / f.stats.hp, v.sh / f.stats.hp); v.hpT.setText(`${v.hp}`);
        await wait(this, (e.crit ? 330 : 250) / sp);
      } else if (e.t === 'miss') {
        const v = this.views[e.target];
        FX.dodge(this, v, sp);
        floatText(this, v.x, v.y - 120, 'Schivato!', C.dim);
        await wait(this, 260 / sp);
      } else if (e.t === 'heal') {
        const v = this.views[e.target];
        FX.rise(this, v, 'fx_plus', { tint: [0x9cf07a, 0xd8ffc0] });
        floatText(this, v.x, v.y - 120, `+${e.amount}`, C.green);
        await wait(this, 260 / sp);
      } else if (e.t === 'shield') {
        const v = this.views[e.target];
        this.syncDome(v);
        floatText(this, v.x, v.y - 120, `Scudo +${e.amount}`, '#7fe3f0');
        await wait(this, 300 / sp);
      } else if (e.t === 'status') {
        const v = this.views[e.target];
        FX.statusFx(this, v, e);
        if (e.status === 'crit') v.aimed = true;
        if (e.status === 'poison') v.onFire = /Bruci/.test(e.text);
        floatText(this, v.x, v.y - 140, e.text, STATUS_COL[e.status] || C.ink, 17);
        await wait(this, 240 / sp);
      } else if (e.t === 'ko') {
        const v = this.views[e.target];
        floatText(this, v.x, v.y - 150, 'KO', C.red, 26);
        v.ui.setAlpha(0.35);
        await FX.knockOut(this, v, sp);
      } else if (e.t === 'revive') {
        const v = this.views[e.target];
        v.ui.setAlpha(1);
        await FX.standUp(this, v, sp);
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
    const av = this.views[e.actor];
    this.lastCls = e.cls;
    this.banner.setText(`${av.f ? av.f.name : chShort(av.ch)}: ${e.move}${e.ult ? '!' : ''}`).setColor(e.ult ? C.yellow : C.ink).setAlpha(1);
    await FX.playMove(this, av, targets.map(id => this.views[id]).filter(Boolean), e, this.speed);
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

// tipo e bersaglio di una mossa, in due parole
function moveKind(m) {
  const kind = m.kind === 'phys' ? 'Fisico' : m.kind === 'mag' ? 'Magia' : m.shield || m.guard || m.harden || m.taunt ? 'Difesa' : m.heal || m.healPct || m.revive ? 'Cura' : 'Aiuto';
  const to = { enemy: m.melee ? 'prima linea' : 'un nemico', allEnemies: 'tutti i nemici', randomEnemies: 'nemici a caso', ally: 'un alleato', allAllies: 'la squadra', self: 'su di sé' }[m.target];
  return `${kind} · ${to}`;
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
