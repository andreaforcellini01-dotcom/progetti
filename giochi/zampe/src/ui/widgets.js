// Componenti di interfaccia riutilizzabili.
import { ANIMALS } from '../data/animals.js';
import { CLASSES } from '../data/classes.js';
import { WEAPONS, MAX_MOVE_LEVEL, XP } from '../data/items.js';
import { computeStats, charName, STAT_NAMES, xpToNext } from '../core/stats.js';
import { fighterKey } from './textures.js';
import * as SK from './skin.js';
import { CLASS_ICON } from '../data/icons.js';

export const FONT = '"Jersey 15", monospace';
// Jersey 15 e' stretto e un po' piu' piccolo di altri font pixel: le dimensioni scritte nel codice si moltiplicano per questo valore.
const FONT_SCALE = 1.25;
// I testi si disegnano a risoluzione piu' alta del gioco, cosi' restano nitidi quando il gioco viene ingrandito.
const TEXT_RES = Math.min(4, Math.max(2, Math.ceil((window.devicePixelRatio || 1) * Math.max(1, window.innerWidth / 960))));
export const C = {
  ink: '#fff6e8', dim: '#c9bfd8', dark: 0x1e1a2b, darker: 0x14111e, panel: 0x2a2440, line: 0x4b4170,
  yellow: '#f6d24a', yellowN: 0xf6d24a, red: '#ff6b5a', redN: 0xe2443a, green: '#7fd65a', greenN: 0x6cc04a, blueN: 0x4f8fd8,
};

export function T(scene, x, y, str, o = {}) {
  const color = o.color || C.ink;
  // il font ha un solo peso: il "grassetto" e' un contorno sottile dello stesso colore
  const stroke = o.stroke || (o.bold ? color : undefined);
  const t = scene.add.text(x, y, str, {
    fontFamily: FONT, fontSize: `${Math.round((o.size || 16) * FONT_SCALE)}px`, color,
    fontStyle: 'normal', align: o.align || 'left',
    wordWrap: o.wrap ? { width: o.wrap } : undefined,
    stroke, strokeThickness: o.stroke ? (o.strokeW || 4) : o.bold ? 0.6 : 0,
    lineSpacing: o.lineSpacing || 0,
    resolution: TEXT_RES,
  });
  t.setOrigin(o.ox ?? 0, o.oy ?? 0);
  // cambia colore anche al contorno del finto grassetto
  t.setInk = c => { t.setColor(c); if (o.bold && !o.stroke) t.setStroke(c, 0.6); return t; };
  return t;
}

// Riquadro con cornice di legno. o.frame: 'wood' (normale), 'iron', 'gold', 'paper' (fumetti)
export function panel(scene, x, y, w, h, o = {}) { return SK.frame(scene, x, y, w, h, o); }

// Titolo su una targhetta di legno, centrato in x, y.
export function titlePlate(scene, x, y, str, o = {}) {
  const t = T(scene, 0, -1, str, { size: o.size || 22, bold: true, ox: 0.5, oy: 0.5, color: o.color || '#ffe9a8' });
  t.setShadow(0, 2 * TEXT_RES, '#2a140c', 0, true, true);
  const h = o.h || Math.round(t.height / 2) * 2 + 8;
  const ct = scene.add.container(x, y);
  ct.add([SK.plaque(scene, 0, 0, Math.max(o.minW || 0, t.width + 68), h), t]);
  ct.label = t;
  return ct;
}

// Pulsante a tavoletta: si abbassa quando lo premi. Senza colore e' di legno.
// o: color, size, icon (texture), disabled, tip, sel (bordo d'oro), dull (scelta non attiva),
//    fillTo 0-1 (se spento, quanto e' pieno: carica dell'ultimate)
let pressing = false; // un solo pulsante alla volta
export function button(scene, x, y, w, h, label, onClick, o = {}) {
  const ct = scene.add.container(x, y);
  const base = o.color ?? SK.WOOD;
  const lift = SK.lipOf(h); // il testo sta sulla faccia, non sullo spessore
  const img = scene.add.image(0, 0, '__DEFAULT').setScale(SK.PX);
  const icon = o.icon ? scene.add.image(0, -lift, o.icon).setScale(o.iconScale || 2) : null;
  const txt = T(scene, 0, -lift, label, { size: o.size || 16, bold: true, ox: 0.5, oy: 0.5, align: 'center', wrap: w - 16 - (icon ? icon.displayWidth + 8 : 0) });
  ct.add(icon ? [img, icon, txt] : [img, txt]);
  let enabled = !o.disabled, hover = false, down = false, sel = !!o.sel, dull = !!o.dull;
  const draw = () => {
    img.setTexture(SK.plankKey(scene, w, h, base, !enabled ? 'off' : down ? 'down' : hover ? 'over' : 'up', { sel, dull: dull && !hover, fillTo: enabled ? undefined : o.fillTo }));
    const dy = -lift + (down ? (lift - 1) * SK.PX : 0);
    txt.y = dy; if (icon) icon.y = dy;
    txt.setInk(!enabled ? '#a79fb4' : dull && !hover ? '#c9bdb4' : C.ink);
    txt.setShadow(0, enabled ? 2 * TEXT_RES : 0, 'rgba(26,12,20,0.75)', 0, true, true);
    if (icon) icon.setAlpha(enabled ? 1 : 0.45);
  };
  const place = () => {
    if (!icon) return;
    const tw = txt.width + icon.displayWidth + 7, x0 = Math.round(-tw / 2);
    icon.x = x0 + icon.displayWidth / 2; txt.x = Math.round(x0 + icon.displayWidth + 7 + txt.width / 2);
  };
  place(); draw();
  const zone = scene.add.zone(0, 0, w, h).setInteractive({ useHandCursor: true });
  ct.add(zone);
  zone.on('pointerover', () => { hover = true; draw(); if (o.tip) tooltip.show(scene, o.tip, x, y - h / 2 - 6); });
  zone.on('pointerout', () => { hover = false; draw(); tooltip.hide(scene); });
  // prima si vede il pulsante che scende, poi parte l'azione (se nel frattempo il pulsante non e' sparito)
  zone.on('pointerdown', () => {
    if (!enabled || pressing) return;
    pressing = true; down = true; draw(); tooltip.hide(scene);
    setTimeout(() => {
      pressing = false;
      if (!ct.scene) return;
      down = false; draw();
      if (onClick) onClick();
    }, 80);
  });
  ct.setEnabled = v => { enabled = v; draw(); return ct; };
  ct.isEnabled = () => enabled;
  ct.setLabel = s => { txt.setText(s); place(); return ct; };
  // scelta tra piu' pulsanti (schede, classi): quello attivo ha il bordo d'oro, gli altri sono spenti
  ct.setSel = v => { sel = v; dull = !v; draw(); return ct; };
  ct.label = txt; ct.zone = zone; ct.bw = w; ct.bh = h;
  return ct;
}

// Tooltip unico per scena.
export const tooltip = {
  show(scene, text, x, y) {
    this.hide(scene);
    const t = T(scene, 0, 0, text, { size: 14, wrap: 300, lineSpacing: 3 });
    const w = Math.ceil((t.width + 22) / 4) * 4, h = Math.ceil((t.height + 16) / 4) * 4;
    const px = Phaser.Math.Clamp(x - w / 2, 6, 960 - w - 6), py = Phaser.Math.Clamp(y - h, 6, 540 - h - 6);
    const g = SK.slot(scene, 0, 0, w, h, { fill: 0x1c1624, sel: true });
    t.setPosition(11, 8);
    scene._tip = scene.add.container(px, py, [g, t]).setDepth(1000);
  },
  hide(scene) { if (scene._tip) { scene._tip.destroy(); scene._tip = null; } },
};

// Barra con cornice in pixel. rim = colore del bordo (in battaglia: blu i tuoi, rosso i nemici)
export function hpBar(scene, w = 80, h = 8, rim = 0x6a5a70) {
  const g = scene.add.graphics();
  const x0 = -w / 2;
  // 'lag' e' la vita appena persa: resta bianca un attimo e poi si consuma, cosi' ogni colpo si vede
  let cur = null, lag = 0, sh = 0, tint, tw = null;
  const px = r => (r > 0 ? Math.max(2, Math.round((w * r) / 2) * 2) : 0);
  const draw = () => {
    g.clear();
    g.fillStyle(0x140d16, 1); g.fillRect(x0 - 4, -2, w + 8, h + 4); g.fillRect(x0 - 2, -4, w + 4, h + 8);
    g.fillStyle(rim, 1); g.fillRect(x0 - 2, -2, w + 4, h + 4);
    g.fillStyle(0x2c2030, 1); g.fillRect(x0, 0, w, h);
    const f = px(cur), l = px(lag);
    if (l > f) { g.fillStyle(0xfff0d8, 1); g.fillRect(x0 + f, 0, l - f, h); }
    g.fillStyle(tint ?? (cur > 0.5 ? 0x5fbf45 : cur > 0.25 ? 0xf0b93a : 0xe2443a), 1); g.fillRect(x0, 0, f, h);
    g.fillStyle(0xffffff, 0.38); g.fillRect(x0, 0, f, 2);
    g.fillStyle(0x140d16, 0.28); g.fillRect(x0, h - 2, f, 2);
    if (sh > 0) { g.fillStyle(0x8fe9ff, 1); g.fillRect(x0, h - 4, Math.round(w * Math.min(1, sh)), 4); }
  };
  g.set = (ratio, shield = 0, color) => {
    const r = Phaser.Math.Clamp(ratio, 0, 1), before = cur;
    cur = r; sh = shield; tint = color;
    if (before != null && r < before) {
      tw?.remove();
      tw = scene.tweens.addCounter({ from: lag, to: r, delay: 130, duration: 180, ease: 'Quad.easeIn', onUpdate: t => { if (g.active) { lag = Math.max(cur, t.getValue()); draw(); } } });
    } else if (before == null || r > lag) lag = r;
    draw();
  };
  return g;
}

export function fighterSprite(scene, ch, x, y, scale = 3) {
  return scene.add.image(x, y, fighterKey(ch.animal, ch.cls)).setOrigin(0.5, 1).setScale(scale);
}

// ----- carte -----
export const CARD_W = 104, CARD_H = 148;

export function cardFace(scene, ch, o = {}) {
  const ct = scene.add.container(0, 0);
  const cls = CLASSES[ch.cls];
  const st = computeStats(ch);
  const w = CARD_W, h = CARD_H, L = -w / 2, U = -h / 2;
  const back = scene.add.image(1, 2, SK.cardKey(scene, w, h, cls.color)).setScale(SK.PX);
  const name = T(scene, L + 8, U + 3, ANIMALS[ch.animal].name, { size: 13, bold: true });
  name.setShadow(0, 2 * TEXT_RES, 'rgba(26,12,20,0.7)', 0, true, true);
  const mark = scene.add.image(w / 2 - 15, U + 14, `m_${CLASS_ICON[ch.cls]}`).setScale(1.5);
  const spr = scene.add.image(0, U + 90, fighterKey(ch.animal, ch.cls)).setOrigin(0.5, 1).setScale(1.5);
  const cl = T(scene, 0, U + 97, cls.name, { size: 12, color: C.yellow, ox: 0.5, bold: true });
  ct.add([back, name, spr, cl, mark]);
  [['hp', st.hp], ['att', st.att], ['mag', st.mag], ['spd', st.spd]].forEach(([k, v], i) => {
    const x = L + 12 + (i % 2) * 44, y = U + 119 + Math.floor(i / 2) * 14;
    ct.add([scene.add.image(x + 6, y, `u_${k}`).setScale(1.5), T(scene, x + 16, y, `${v}`, { size: 11, oy: 0.5 })]);
  });
  if (!ch.title) ct.add(T(scene, L + 10, U + 23, `Liv. ${ch.level || 1}`, { size: 11, bold: true, color: '#3b2a4b' }));
  return ct;
}

export function cardBack(scene) {
  const ct = scene.add.container(0, 0);
  ct.add([scene.add.image(1, 2, SK.cardBackKey(scene, CARD_W, CARD_H)).setScale(SK.PX), scene.add.image(0, 0, 'i_paw').setScale(3).setTint(0xf6d24a)]);
  return ct;
}

// Testo descrittivo di un personaggio (tooltip o pannello dettagli).
export function charDetails(ch) {
  const st = computeStats(ch);
  const a = ANIMALS[ch.animal], cls = CLASSES[ch.cls];
  const lines = [
    `${charName(ch)}   Livello ${ch.level || 1}${(ch.level || 1) >= XP.maxLevel ? ' (massimo)' : ` (PE ${ch.xp || 0}/${xpToNext(ch.level || 1)})`}   HP ${ch.hp}/${st.hp}`,
    `ATT ${st.att}  MAG ${st.mag}  DIF ${st.def}  SPI ${st.spi}  VEL ${st.spd}`,
    `Tratto: ${a.trait.name}. ${a.trait.desc}`,
  ];
  cls.moves.forEach((m, i) => lines.push(`${m.name} (liv. ${ch.moveLevels[i]}/${MAX_MOVE_LEVEL}): ${m.desc}`));
  lines.push(`Ultimate: ${cls.ultimate.name}. ${cls.ultimate.desc}`);
  if (ch.weapon) lines.push(`Arma: ${WEAPONS[ch.weapon].name}. ${WEAPONS[ch.weapon].desc}`);
  return lines.join('\n');
}

export function statLine(st) {
  return ['hp', 'att', 'mag', 'def', 'spi', 'spd'].map(k => `${STAT_NAMES[k]} ${st[k]}`).join('   ');
}

// Finestra modale con contenuto libero. Ritorna { ct, close }.
export function modal(scene, w, h, title) {
  const ct = scene.add.container(0, 0).setDepth(500);
  const shade = scene.add.rectangle(480, 270, 960, 540, 0x0d0a14, 0.72).setInteractive();
  const x = 480 - w / 2, y = 270 - h / 2;
  const g = panel(scene, x, y, w, h);
  ct.add([shade, g]);
  if (title) ct.add(titlePlate(scene, 480, y + 12, title, { size: 21, minW: 220 }));
  const close = () => { tooltip.hide(scene); ct.destroy(); };
  return { ct, close, x, y, w, h };
}

// Scegli un personaggio della squadra. filter(ch) -> true se selezionabile.
export function chooseCharacter(scene, team, title, filter, onPick, opts = {}) {
  const n = team.length;
  const m = modal(scene, Math.max(420, n * 150 + 60), 300, title);
  team.forEach((ch, i) => {
    const cx = 480 + (i - (n - 1) / 2) * 150, cy = m.y + 150;
    const ok = !filter || filter(ch);
    const card = cardFace(scene, ch); card.setPosition(cx, cy); card.setAlpha(ok ? 1 : 0.35);
    const hp = T(scene, cx, cy + 80, `HP ${ch.hp}/${computeStats(ch).hp}`, { size: 13, ox: 0.5, color: C.dim });
    m.ct.add([card, hp]);
    if (ok) {
      const z = scene.add.zone(cx, cy, CARD_W, CARD_H).setInteractive({ useHandCursor: true });
      z.on('pointerover', () => card.setScale(1.06));
      z.on('pointerout', () => card.setScale(1));
      z.on('pointerdown', () => { m.close(); onPick(ch, i); });
      m.ct.add(z);
    }
  });
  m.ct.add(button(scene, 480, m.y + m.h - 26, 140, 32, opts.cancelLabel || 'Annulla', () => { m.close(); opts.onCancel && opts.onCancel(); }));
  return m;
}

export function chooseMove(scene, ch, title, onPick, opts = {}) {
  const m = modal(scene, 560, 280, title);
  const cls = CLASSES[ch.cls];
  cls.moves.forEach((mv, i) => {
    const lvl = ch.moveLevels[i];
    const maxed = lvl >= MAX_MOVE_LEVEL;
    const next = lvl === 1 ? '+20% potenza' : '+20% potenza, -1 turno di ricarica';
    const b = button(scene, 480, m.y + 70 + i * 52, 500, 44, `${mv.name}  ·  liv. ${lvl} → ${maxed ? 'massimo' : lvl + 1}`, () => { m.close(); onPick(i); },
      { disabled: maxed, tip: maxed ? 'Livello massimo raggiunto' : `${mv.desc}\nProssimo livello: ${next}` });
    m.ct.add(b);
  });
  m.ct.add(button(scene, 480, m.y + m.h - 26, 140, 32, 'Annulla', () => { m.close(); opts.onCancel && opts.onCancel(); }));
  return m;
}

// Piccolo messaggio che sale e svanisce.
export function floatText(scene, x, y, str, color = C.ink, size = 20) {
  const t = T(scene, x, y, str, { size, bold: true, color, ox: 0.5, oy: 1, stroke: '#14111e', strokeW: 5 }).setDepth(400);
  scene.tweens.add({ targets: t, y: y - 40, alpha: { from: 1, to: 0 }, duration: 1100, ease: 'Cubic.easeOut', onComplete: () => t.destroy() });
  return t;
}

export function coinLabel(scene, x, y, amount) {
  const ct = scene.add.container(x, y);
  const ic = scene.add.image(0, 0, 'i_coin').setScale(3).setOrigin(0, 0.5);
  const t = T(scene, 30, 0, `${amount}`, { size: 20, bold: true, color: C.yellow, oy: 0.5 });
  ct.add([ic, t]);
  ct.setAmount = v => t.setText(`${v}`);
  return ct;
}
