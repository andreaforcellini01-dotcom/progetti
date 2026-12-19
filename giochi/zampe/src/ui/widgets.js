// Componenti di interfaccia riutilizzabili.
import { ANIMALS } from '../data/animals.js';
import { CLASSES } from '../data/classes.js';
import { WEAPONS, MAX_MOVE_LEVEL, XP } from '../data/items.js';
import { computeStats, charName, STAT_NAMES, xpToNext } from '../core/stats.js';
import { fighterKey } from './textures.js';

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

export function panel(scene, x, y, w, h, o = {}) {
  const g = scene.add.graphics();
  g.fillStyle(o.color ?? C.dark, o.alpha ?? 0.92);
  g.fillRoundedRect(x, y, w, h, o.r ?? 8);
  g.lineStyle(o.lineW ?? 2, o.line ?? C.line, 1);
  g.strokeRoundedRect(x, y, w, h, o.r ?? 8);
  return g;
}

export function button(scene, x, y, w, h, label, onClick, o = {}) {
  const ct = scene.add.container(x, y);
  const g = scene.add.graphics();
  const base = o.color ?? 0x3d3460;
  const txt = T(scene, 0, 0, label, { size: o.size || 16, bold: true, ox: 0.5, oy: 0.5, align: 'center', wrap: w - 12 });
  ct.add([g, txt]);
  let enabled = !o.disabled, hover = false;
  const draw = () => {
    g.clear();
    const col = !enabled ? 0x2a2638 : hover ? Phaser.Display.Color.IntegerToColor(base).brighten(18).color : base;
    g.fillStyle(0x0d0a14, 0.6); g.fillRoundedRect(-w / 2 + 2, -h / 2 + 3, w, h, 7);
    g.fillStyle(col, 1); g.fillRoundedRect(-w / 2, -h / 2, w, h, 7);
    g.lineStyle(2, enabled ? (o.line ?? 0xfff6e8) : 0x4b4170, enabled ? 0.85 : 1); g.strokeRoundedRect(-w / 2, -h / 2, w, h, 7);
    txt.setInk(enabled ? C.ink : '#6e6585');
  };
  draw();
  const zone = scene.add.zone(0, 0, w, h).setInteractive({ useHandCursor: true });
  ct.add(zone);
  zone.on('pointerover', () => { hover = true; draw(); if (o.tip) tooltip.show(scene, o.tip, x, y - h / 2 - 6); });
  zone.on('pointerout', () => { hover = false; draw(); tooltip.hide(scene); });
  // il clic parte appena Phaser ha finito di gestire l'evento: cosi' il pulsante puo' sparire senza problemi
  zone.on('pointerdown', () => { if (enabled) { tooltip.hide(scene); if (onClick) Promise.resolve().then(onClick); } });
  ct.setEnabled = v => { enabled = v; draw(); return ct; };
  ct.isEnabled = () => enabled;
  ct.setLabel = s => { txt.setText(s); return ct; };
  ct.label = txt; ct.zone = zone; ct.bw = w; ct.bh = h;
  return ct;
}

// Tooltip unico per scena.
export const tooltip = {
  show(scene, text, x, y) {
    this.hide(scene);
    const t = T(scene, 0, 0, text, { size: 14, wrap: 300, lineSpacing: 3 });
    const w = t.width + 20, h = t.height + 14;
    const px = Phaser.Math.Clamp(x - w / 2, 6, 960 - w - 6), py = Phaser.Math.Clamp(y - h, 6, 540 - h - 6);
    const g = panel(scene, 0, 0, w, h, { color: 0x14111e, alpha: 0.97, line: 0xf6d24a, r: 6 });
    t.setPosition(10, 7);
    scene._tip = scene.add.container(px, py, [g, t]).setDepth(1000);
  },
  hide(scene) { if (scene._tip) { scene._tip.destroy(); scene._tip = null; } },
};

export function hpBar(scene, w = 80, h = 8) {
  const g = scene.add.graphics();
  g.set = (ratio, shield = 0, color) => {
    g.clear();
    g.fillStyle(0x14111e, 1); g.fillRect(-w / 2 - 1, -1, w + 2, h + 2);
    g.fillStyle(0x3a2f4a, 1); g.fillRect(-w / 2, 0, w, h);
    const r = Phaser.Math.Clamp(ratio, 0, 1);
    const col = color ?? (r > 0.5 ? 0x6cc04a : r > 0.25 ? 0xf6d24a : 0xe2443a);
    g.fillStyle(col, 1); g.fillRect(-w / 2, 0, Math.round(w * r), h);
    g.fillStyle(0xffffff, 0.25); g.fillRect(-w / 2, 0, Math.round(w * r), 2);
    if (shield > 0) { g.fillStyle(0x7fe3f0, 0.9); g.fillRect(-w / 2, h - 3, Math.round(w * Math.min(1, shield)), 3); }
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
  const g = scene.add.graphics();
  const w = CARD_W, h = CARD_H;
  g.fillStyle(0x0d0a14, 0.5); g.fillRoundedRect(-w / 2 + 3, -h / 2 + 4, w, h, 8);
  g.fillStyle(cls.color, 1); g.fillRoundedRect(-w / 2, -h / 2, w, h, 8);
  g.fillStyle(0xfff6e8, 1); g.fillRoundedRect(-w / 2 + 6, -h / 2 + 22, w - 12, 70, 4);
  g.fillStyle(0x000000, 0.18); g.fillRect(-w / 2 + 6, -h / 2 + 80, w - 12, 12);
  g.fillStyle(0x14111e, 0.85); g.fillRoundedRect(-w / 2 + 6, -h / 2 + 96, w - 12, 46, 4);
  g.lineStyle(2, 0xfff6e8, 0.9); g.strokeRoundedRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4, 7);
  const name = T(scene, 0, -h / 2 + 5, ANIMALS[ch.animal].name, { size: 13, bold: true, ox: 0.5 });
  const paw = scene.add.image(w / 2 - 12, -h / 2 + 12, 'i_paw').setScale(1).setAlpha(0.8);
  const spr = scene.add.image(0, -h / 2 + 92, fighterKey(ch.animal, ch.cls)).setOrigin(0.5, 1).setScale(1.5);
  const cl = T(scene, 0, -h / 2 + 98, cls.name, { size: 12, color: C.yellow, ox: 0.5, bold: true });
  const stats = T(scene, -w / 2 + 12, -h / 2 + 114, `HP ${st.hp}  ATT ${st.att}\nMAG ${st.mag}  VEL ${st.spd}`, { size: 11, lineSpacing: 1 });
  ct.add([g, name, paw, spr, cl, stats]);
  if (!ch.title) ct.add(T(scene, -w / 2 + 10, -h / 2 + 25, `Liv. ${ch.level || 1}`, { size: 11, bold: true, color: '#3b2a6b' }));
  return ct;
}

export function cardBack(scene) {
  const ct = scene.add.container(0, 0);
  const g = scene.add.graphics();
  const w = CARD_W, h = CARD_H;
  g.fillStyle(0x0d0a14, 0.5); g.fillRoundedRect(-w / 2 + 3, -h / 2 + 4, w, h, 8);
  g.fillStyle(0x3b2a6b, 1); g.fillRoundedRect(-w / 2, -h / 2, w, h, 8);
  g.fillStyle(0x4f3a8a, 1);
  for (let yy = -h / 2 + 10; yy < h / 2 - 8; yy += 12) for (let xx = -w / 2 + 10 + ((yy / 12) % 2 ? 6 : 0); xx < w / 2 - 8; xx += 12) g.fillRect(xx, yy, 4, 4);
  g.lineStyle(3, 0xf6d24a, 1); g.strokeRoundedRect(-w / 2 + 6, -h / 2 + 6, w - 12, h - 12, 6);
  g.fillStyle(0x2a1d4f, 1); g.fillCircle(0, 0, 24);
  g.lineStyle(2, 0xf6d24a, 1); g.strokeCircle(0, 0, 24);
  const paw = scene.add.image(0, 0, 'i_paw').setScale(3).setTint(0xf6d24a);
  ct.add([g, paw]);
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
  const g = panel(scene, x, y, w, h, { color: C.dark, alpha: 1, line: 0xf6d24a, lineW: 3, r: 10 });
  ct.add([shade, g]);
  if (title) ct.add(T(scene, 480, y + 16, title, { size: 22, bold: true, ox: 0.5, color: C.yellow }));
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
