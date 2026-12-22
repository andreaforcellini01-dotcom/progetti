import { T, C, button, panel, titlePlate, coinLabel, chooseCharacter, chooseMove, modal, floatText } from '../ui/widgets.js';
import { Idler } from '../ui/idle.js';
import { fighterKey } from '../ui/textures.js';
import { TERRAINS } from '../data/terrains.js';
import { CLASSES } from '../data/classes.js';
import { WEAPONS, WEAPON_PRICE, ECONOMY, MAX_TEAM, MAX_MOVE_LEVEL } from '../data/items.js';
import { computeStats, charName, recruitLevel } from '../core/stats.js';
import { wheelTerrains, randomRecruit, pick, saveRun } from '../core/run.js';
import { G, goMap } from '../state.js';
import { backdrop } from '../ui/scenery.js';

export class Shop extends Phaser.Scene {
  constructor() { super('Shop'); }
  init(data) { this.nodeId = data.nodeId; }

  create() {
    const run = G.run;
    this.cameras.main.fadeIn(250, 20, 17, 30);
    backdrop(this, 'foresta');
    this.add.rectangle(480, 270, 960, 540, 0x14111e, 0.45);

    if (!run.shop || run.shop.node !== this.nodeId) {
      run.shop = { node: this.nodeId, sold: [], rerolls: 0, ...this.newStock(run) };
      saveRun(run);
    }
    const shop = run.shop;
    shop.rerolls = shop.rerolls || 0;

    // il negoziante
    this.add.ellipse(130, 468, 110, 20, 0x000000, 0.3);
    const keeper = this.add.image(130, 470, 'f_corvo_none').setOrigin(0.5, 1).setScale(4);
    new Idler(this, keeper, 'corvo', null);
    panel(this, 24, 142, 224, 118, { frame: 'paper' });
    const tail = this.add.graphics(); // la punta del fumetto, verso il becco del corvo
    [[20, 0], [16, 1], [12, 2], [8, 3], [4, 4]].forEach(([tw, k]) => { tail.fillStyle(0x1a1018, 1); tail.fillRect(150, 256 + k * 4, tw + 4, 4); tail.fillStyle(0xfff6e0, 1); tail.fillRect(152, 256 + k * 4, tw - 2, 4); });

    T(this, 38, 152, 'Cra! Tutto ciò che luccica ha un prezzo. E io i prezzi li conosco tutti.', { size: 15, color: '#2a1d2e', wrap: 196 });

    titlePlate(this, 613, 33, 'Shop del corvo', { size: 27, minW: 330 });
    panel(this, 290, 16, 112, 36, { corners: false });
    this.coins = coinLabel(this, 304, 34, run.coins);

    const items = [];
    items.push({
      id: 'cura', name: 'Cura', price: ECONOMY.healPrice, desc: '+50% HP a un personaggio.',
      buy: done => chooseCharacter(this, run.team, 'Chi vuoi curare?', c => c.hp < computeStats(c).hp, ch => {
        const mx = computeStats(ch).hp; ch.hp = Math.min(mx, ch.hp + Math.round(mx * ECONOMY.healAmount)); done(true);
      }, { onCancel: () => done(false) }),
      repeat: true,
    });
    items.push({
      id: 'potenzia', name: 'Potenziamento mossa', price: null, desc: 'Porta una mossa al livello successivo. 60 per il livello 2, 80 per il 3.',
      buy: done => chooseCharacter(this, run.team, 'Chi si allena?', c => c.moveLevels.some(l => l < MAX_MOVE_LEVEL), ch => {
        chooseMove(this, ch, `${charName(ch)}: quale mossa?`, i => {
          const price = ECONOMY.upgradePrice[ch.moveLevels[i] - 1];
          if (run.coins < price) { floatText(this, 600, 300, `Servono ${price} Croccantini`, C.red); return done(false); }
          run.coins -= price; ch.moveLevels[i] += 1; done(true, true);
        }, { onCancel: () => done(false) });
      }, { onCancel: () => done(false) }),
      repeat: true, priceLabel: '60 / 80',
    });
    shop.weapons.forEach(wid => {
      const w = WEAPONS[wid];
      items.push({
        id: `w_${wid}`, name: `${w.name} (${w.rarity})`, price: WEAPON_PRICE[w.rarity], desc: `${CLASSES[w.cls].name}. ${w.desc}`, rare: w.rarity === 'rara', weapon: true,
        disabled: !run.team.some(c => c.cls === w.cls) ? 'Nessuno della squadra può usarla' : null,
        buy: done => chooseCharacter(this, run.team, `Chi prende ${w.name}?`, c => c.cls === w.cls, ch => { ch.weapon = wid; done(true); }, { onCancel: () => done(false) }),
      });
    });
    const removable = wheelTerrains(run);
    const rmPrice = ECONOMY.removeTerrainPrice + ECONOMY.removeTerrainStep * run.removeCount;
    items.push({
      id: 'terreno', name: 'Togli un terreno dalla ruota', price: rmPrice,
      desc: `Non uscirà più in questa run. Tolti ${run.removedTerrains.length}/${ECONOMY.removeTerrainMax}.`,
      disabled: run.removedTerrains.length >= ECONOMY.removeTerrainMax ? 'Hai già tolto 3 terreni' : removable.length <= 3 ? 'Devono restare almeno 3 terreni' : null,
      buy: done => this.chooseTerrain(removable, t => { if (!t) return done(false); run.removedTerrains.push(t); run.removeCount += 1; done(true); }),
    });
    const rc = shop.recruit;
    items.push({
      id: 'recluta', name: `Recluta: ${charName(rc)}`, price: ECONOMY.recruitPrice, desc: 'Un nuovo compagno con tutti gli HP.',
      disabled: run.team.length >= MAX_TEAM ? 'Squadra piena' : null, recruit: rc,
      buy: done => { run.team.push(rc); run.log.recruits += 1; done(true); },
    });

    items.forEach((it, i) => {
      const col = i % 2, row = Math.floor(i / 2);
      const x = 290 + col * 330, y = 74 + row * 128;
      const sold = shop.sold.includes(it.id) && !it.repeat;
      // cornice d'oro per le armi rare, di ferro per quelle comuni
      panel(this, x, y, 316, 116, { frame: it.rare ? 'gold' : it.weapon ? 'iron' : 'wood', fill: it.rare ? 0x33264e : undefined });
      T(this, x + 16, y + 11, it.name, { size: 16, bold: true, color: it.rare ? C.yellow : C.ink, wrap: 290 });
      T(this, x + 16, y + 36, it.desc, { size: 13, color: C.dim, wrap: it.recruit ? 220 : 290 });
      if (it.recruit) this.add.image(x + 270, y + 100, fighterKey(it.recruit.animal, it.recruit.cls)).setOrigin(0.5, 1).setScale(1.5);
      const label = sold ? 'Venduto' : it.disabled ? it.disabled : `${it.priceLabel || it.price}`;
      const b = button(this, x + 104, y + 89, 176, 34, label, () => {
        if (it.price && run.coins < it.price) { floatText(this, x + 158, y + 60, 'Croccantini insufficienti', C.red, 16); return; }
        it.buy((ok, paidInside) => {
          if (!ok) return;
          if (!paidInside && it.price) run.coins -= it.price;
          if (!it.repeat) shop.sold.push(it.id);
          saveRun(run);
          this.scene.restart({ nodeId: this.nodeId });
        });
      }, { disabled: sold || !!it.disabled, size: it.disabled && !sold ? 11 : 16, color: 0x3f9a4a, icon: sold || it.disabled ? null : 'i_coin' });
    });

    // cambia la merce (armi e recluta): ogni cambio costa di piu'
    const rerollPrice = ECONOMY.rerollPrice + ECONOMY.rerollStep * shop.rerolls;
    T(this, 130, 284, shop.rerolls ? `Merce cambiata ${shop.rerolls} ${shop.rerolls === 1 ? 'volta' : 'volte'}` : 'Non ti piace la merce?', { size: 13, ox: 0.5, color: C.dim, stroke: '#14111e', strokeW: 3 });
    button(this, 130, 324, 200, 38, `Cambia merce: ${rerollPrice}`, () => {
      if (run.coins < rerollPrice) { floatText(this, 130, 250, 'Croccantini insufficienti', C.red, 16); return; }
      run.coins -= rerollPrice;
      Object.assign(shop, this.newStock(run));
      shop.rerolls += 1;
      shop.sold = shop.sold.filter(id => !id.startsWith('w_') && id !== 'recluta');
      saveRun(run);
      this.scene.restart({ nodeId: this.nodeId });
    }, { color: 0x6a4bd1, size: 14, icon: 'i_coin' });

    button(this, 130, 516, 200, 40, 'Esci dallo shop', () => { run.shop = null; goMap(this); }, { color: 0xc0463a, size: 17 });
  }

  // armi (una comune e una rara, di solito per le classi della squadra) e un animale da reclutare
  newStock(run) {
    const ws = Object.values(WEAPONS);
    const common = ws.filter(w => w.rarity === 'comune'), rare = ws.filter(w => w.rarity === 'rara');
    const teamCls = run.team.map(c => c.cls);
    const prefer = list => { const fit = list.filter(w => teamCls.includes(w.cls)); return pick(fit.length && Math.random() < 0.7 ? fit : list); };
    return { weapons: [prefer(common).id, prefer(rare).id], recruit: randomRecruit(1, recruitLevel(run.team)) };
  }

  chooseTerrain(list, cb) {
    const m = modal(this, 540, 310, 'Quale terreno togli?');
    list.forEach((t, i) => {
      const col = i % 3, row = Math.floor(i / 3);
      m.ct.add(button(this, m.x + 95 + col * 165, m.y + 90 + row * 60, 150, 44, TERRAINS[t].name, () => { m.close(); cb(t); }, { color: TERRAINS[t].colors.wheel }));
    });
    m.ct.add(button(this, 480, m.y + m.h - 28, 140, 32, 'Annulla', () => { m.close(); cb(null); }));
  }
}
