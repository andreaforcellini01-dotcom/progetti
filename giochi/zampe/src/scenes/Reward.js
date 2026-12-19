import { T, C, button, panel, coinLabel, cardFace, chooseCharacter, modal, CARD_W } from '../ui/widgets.js';
import { ANIMALS } from '../data/animals.js';
import { CLASSES, CLASS_IDS } from '../data/classes.js';
import { WEAPONS, ECONOMY, MAX_TEAM } from '../data/items.js';
import { makeCharacter, charName } from '../core/stats.js';
import { rewardCoins, pick } from '../core/run.js';
import { G, goMap } from '../state.js';

export class Reward extends Phaser.Scene {
  constructor() { super('Reward'); }
  init(data) { this.data2 = data; }

  create() {
    const run = G.run;
    const { type, defeated } = this.data2;
    this.cameras.main.fadeIn(250, 20, 17, 30);
    this.add.image(0, 0, 'bg_map').setOrigin(0).setScale(3);
    this.add.rectangle(480, 270, 960, 540, 0x14111e, 0.5);
    T(this, 480, 30, 'Vittoria!', { size: 44, bold: true, ox: 0.5, color: C.yellow, stroke: '#2a1d2e', strokeW: 8 });

    if (ECONOMY.winHeal) T(this, 480, 80, `Chi è rimasto in piedi recupera il ${Math.round(ECONOMY.winHeal * 100)}% dei PV`, { size: 15, ox: 0.5, color: C.green });
    const coins = rewardCoins(type);
    run.coins += coins; run.log.coins += coins;
    panel(this, 330, 100, 300, 64);
    coinLabel(this, 360, 132, `+${coins}`);
    T(this, 452, 132, `Croccantini (totale ${run.coins})`, { size: 15, oy: 0.5, color: C.dim });

    this.queue = [];
    if (type === 'domatore') {
      const classes = [...new Set(run.team.map(c => c.cls))];
      const cls = pick(classes);
      const pool = Object.values(WEAPONS).filter(w => w.cls === cls && (Math.random() < 0.35 ? w.rarity === 'rara' : w.rarity === 'comune'));
      const w = pick(pool.length ? pool : Object.values(WEAPONS).filter(x => x.cls === cls));
      this.queue.push(() => this.offerWeapon(w));
    }
    if (type === 'battaglia') {
      const recruitable = defeated.filter(c => ANIMALS[c.animal].recruitable);
      if (recruitable.length && Math.random() < ECONOMY.recruitChance) this.queue.push(() => this.offerRecruit(pick(recruitable)));
    }
    this.next();
  }

  next() {
    if (this.stepLayer) this.stepLayer.destroy();
    const step = this.queue.shift();
    if (step) { step(); return; }
    this.stepLayer = this.add.container(0, 0);
    this.stepLayer.add(button(this, 480, 470, 220, 44, 'Torna alla mappa', () => goMap(this), { color: 0xc0463a, size: 18 }));
  }

  offerWeapon(w) {
    const run = G.run;
    const L = this.stepLayer = this.add.container(0, 0);
    L.add(panel(this, 230, 190, 500, 220));
    L.add(T(this, 480, 204, 'Il domatore ti lascia un\'arma', { size: 20, bold: true, ox: 0.5 }));
    L.add(T(this, 480, 244, `${w.name} (${w.rarity})`, { size: 22, bold: true, ox: 0.5, color: w.rarity === 'rara' ? '#b8a0ff' : C.yellow }));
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
      const ch = makeCharacter(foe.animal, cls, { hpRatio: 0.6 });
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
