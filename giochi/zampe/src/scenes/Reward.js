import { T, C, button, panel, coinLabel, cardFace, chooseCharacter, modal, hpBar, CARD_W } from '../ui/widgets.js';
import { ANIMALS } from '../data/animals.js';
import { CLASSES, CLASS_IDS } from '../data/classes.js';
import { WEAPONS, ECONOMY, MAX_TEAM } from '../data/items.js';
import { makeCharacter, charName, gainXp, xpForBattle, xpToNext, recruitLevel } from '../core/stats.js';
import { XP } from '../data/items.js';
import { rewardCoins, pick } from '../core/run.js';
import { G, goMap } from '../state.js';

export class Reward extends Phaser.Scene {
  constructor() { super('Reward'); }
  init(data) { this.data2 = data; this.stepLayer = null; }

  create() {
    const run = G.run;
    const { type, defeated } = this.data2;
    this.cameras.main.fadeIn(250, 20, 17, 30);
    this.add.image(0, 0, 'bg_map').setOrigin(0).setScale(3);
    this.add.rectangle(480, 270, 960, 540, 0x14111e, 0.5);
    T(this, 480, 14, 'Vittoria!', { size: 44, bold: true, ox: 0.5, color: C.yellow, stroke: '#2a1d2e', strokeW: 8 });

    if (ECONOMY.winHeal) T(this, 480, 69, `Chi è rimasto in piedi recupera il ${Math.round(ECONOMY.winHeal * 100)}% dei PV`, { size: 15, ox: 0.5, color: C.green });
    const lesto = run.team.some(c => c.animal === 'procione');
    const mult = (lesto ? 1.25 : 1) * (this.data2.terrain === 'citta' ? 1.25 : 1);
    const coins = Math.round(rewardCoins(type) * mult);
    run.coins += coins; run.log.coins += coins;
    panel(this, 40, 100, 270, 72);
    coinLabel(this, 66, 136, `+${coins}`);
    T(this, 150, 136, `Croccantini${mult > 1 ? ` +${Math.round((mult - 1) * 100)}%` : ''}\n(totale ${run.coins})`, { size: 14, oy: 0.5, color: C.dim });
    this.showXp(xpForBattle(defeated, this.data2.floor || 0, type, this.data2.xpScale || 1));

    this.queue = [];
    if (type === 'domatore') {
      const classes = [...new Set(run.team.map(c => c.cls))];
      const cls = pick(classes);
      const pool = Object.values(WEAPONS).filter(w => w.cls === cls && (Math.random() < 0.35 ? w.rarity === 'rara' : w.rarity === 'comune'));
      const w = pick(pool.length ? pool : Object.values(WEAPONS).filter(x => x.cls === cls));
      this.queue.push(() => this.offerWeapon(w));
    }
    if (type === 'duello') {
      // lo sfidante lascia sempre un'arma rara, di una classe della tua squadra
      const classes = [...new Set(run.team.map(c => c.cls))];
      const rares = Object.values(WEAPONS).filter(w => w.rarity === 'rara' && classes.includes(w.cls));
      if (rares.length) this.queue.push(() => this.offerWeapon(pick(rares), 'Lo sfidante ti consegna la sua arma'));
    }
    // uovo del nido: si schiude dopo due battaglie vinte
    if (run.egg) {
      run.egg.battles -= 1;
      if (run.egg.battles <= 0) { run.egg = null; this.queue.push(() => this.hatchEgg()); }
    }
    if (type === 'battaglia') {
      const recruitable = defeated.filter(c => ANIMALS[c.animal].recruitable);
      if (recruitable.length && Math.random() < ECONOMY.recruitChance) this.queue.push(() => this.offerRecruit(pick(recruitable)));
    }
    this.next();
  }

  // PE a tutta la squadra, con barra che si riempie e scritta se si sale di livello
  showXp(amount) {
    const run = G.run;
    panel(this, 326, 100, 594, 72);
    run.team.forEach((ch, i) => {
      const y = 108 + i * 21;
      const res = gainXp(ch, amount);
      T(this, 340, y, charName(ch), { size: 13, bold: true });
      const lv = T(this, 500, y, `Liv. ${res.from}`, { size: 13, bold: true, color: C.yellow });
      const g = hpBar(this, 120, 7); g.setPosition(700, y + 5);
      const bar = { set: r => g.set(r, 0, 0x9a7ae0) };
      const full = ch.level >= XP.maxLevel;
      const target = full ? 1 : ch.xp / xpToNext(ch.level);
      T(this, 560, y, `+${amount} PE`, { size: 13, color: C.green });
      if (res.to > res.from) {
        bar.set(0);
        this.tweens.addCounter({ from: 0, to: 1, duration: 500, delay: 300 + i * 150, onUpdate: tw => bar.set(tw.getValue()),
          onComplete: () => {
            lv.setText(`Liv. ${res.to}`);
            const up = T(this, 772, y, 'Sale di livello!', { size: 13, bold: true, color: C.yellow });
            this.tweens.add({ targets: up, scale: { from: 1.3, to: 1 }, duration: 250 });
            bar.set(0);
            this.tweens.addCounter({ from: 0, to: target, duration: 300, onUpdate: tw => bar.set(tw.getValue()) });
          } });
      } else {
        const start = Math.max(0, (ch.xp - amount) / xpToNext(ch.level));
        bar.set(start);
        this.tweens.addCounter({ from: start, to: target, duration: 500, delay: 300 + i * 150, onUpdate: tw => bar.set(tw.getValue()) });
      }
    });
  }

  next() {
    if (this.stepLayer) this.stepLayer.destroy();
    const step = this.queue.shift();
    if (step) { step(); return; }
    this.stepLayer = this.add.container(0, 0);
    this.stepLayer.add(button(this, 480, 470, 220, 44, 'Torna alla mappa', () => goMap(this), { color: 0xc0463a, size: 18 }));
  }

  offerWeapon(w, title = 'L\'élite lascia cadere un\'arma') {
    const run = G.run;
    const L = this.stepLayer = this.add.container(0, 0);
    L.add(panel(this, 230, 190, 500, 220, { frame: w.rarity === 'rara' ? 'gold' : 'iron' }));
    L.add(T(this, 480, 204, title, { size: 20, bold: true, ox: 0.5 }));
    L.add(T(this, 480, 244, `${w.name} (${w.rarity})`, { size: 22, bold: true, ox: 0.5, color: w.rarity === 'rara' ? C.yellow : '#dde1ee' }));
    L.add(T(this, 480, 280, `Per la classe: ${CLASSES[w.cls].name}\n${w.desc}`, { size: 15, ox: 0.5, align: 'center', color: C.dim }));
    const can = run.team.filter(c => c.cls === w.cls);
    L.add(button(this, 390, 370, 180, 40, 'Equipaggia', () => {
      chooseCharacter(this, run.team, `Chi prende ${w.name}?`, c => c.cls === w.cls, ch => { ch.weapon = w.id; this.next(); });
    }, { disabled: !can.length, color: 0x3f9a4a }));
    L.add(button(this, 580, 370, 180, 40, can.length ? 'Lascia stare' : 'Vendi (+30)', () => {
      if (!can.length) { run.coins += 30; }
      this.next();
    }));
  }

  offerRecruit(foe) {
    const run = G.run;
    const L = this.stepLayer = this.add.container(0, 0);
    const other = pick(CLASS_IDS.filter(c => c !== foe.cls));
    const options = [foe.cls, other];
    L.add(panel(this, 180, 180, 600, 290));
    L.add(T(this, 480, 192, `${ANIMALS[foe.animal].wild} vuole unirsi a te!`, { size: 20, bold: true, ox: 0.5 }));
    L.add(T(this, 480, 222, 'Scegli la sua classe. Arriva con il 60% degli HP.', { size: 14, ox: 0.5, color: C.dim }));
    options.forEach((cls, i) => {
      const ch = makeCharacter(foe.animal, cls, { hpRatio: 0.6, level: recruitLevel(run.team) });
      const x = 380 + i * 200;
      const card = cardFace(this, ch); card.setPosition(x, 330);
      L.add(card);
      const z = this.add.zone(x, 330, CARD_W, 148).setInteractive({ useHandCursor: true });
      z.on('pointerover', () => card.setScale(1.06)); z.on('pointerout', () => card.setScale(1));
      z.on('pointerdown', () => this.addRecruit(ch));
      L.add(z);
    });
    L.add(button(this, 480, 440, 160, 34, 'No, grazie', () => this.next(), { size: 14 }));
  }

  hatchEgg() {
    const run = G.run;
    const L = this.stepLayer = this.add.container(0, 0);
    L.add(panel(this, 230, 190, 500, 250));
    L.add(T(this, 480, 204, 'L\'uovo si schiude!', { size: 22, bold: true, ox: 0.5, color: C.yellow }));
    if (run.team.length < MAX_TEAM) {
      const ch = makeCharacter(pick(Object.keys(ANIMALS).filter(a => ANIMALS[a].recruitable)), pick(CLASS_IDS), { level: recruitLevel(run.team) });
      run.team.push(ch); run.log.recruits += 1;
      L.add(this.add.image(480, 350, `f_${ch.animal}_${ch.cls}`).setOrigin(0.5, 1).setScale(3));
      L.add(T(this, 480, 360, `${charName(ch)} si unisce alla squadra!`, { size: 17, bold: true, ox: 0.5, color: C.green }));
    } else {
      run.coins += 60; run.log.coins += 60;
      L.add(T(this, 480, 280, 'La squadra è al completo: il piccolo torna nel bosco\ne ti lascia 60 Croccantini per ringraziarti.', { size: 16, ox: 0.5, align: 'center', color: C.green }));
    }
    L.add(button(this, 480, 410, 160, 34, 'Continua', () => this.next(), { size: 15 }));
  }

  addRecruit(ch) {
    const run = G.run;
    if (run.team.length < MAX_TEAM) {
      run.team.push(ch); run.log.recruits += 1; this.next(); return;
    }
    chooseCharacter(this, run.team, `Squadra piena: chi lascia il posto a ${charName(ch)}?`, null, (old, i) => {
      run.team[i] = ch; run.log.recruits += 1; this.next();
    }, { cancelLabel: 'Non reclutare', onCancel: () => this.next() });
  }
}
