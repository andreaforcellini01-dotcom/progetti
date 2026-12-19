// Avvio del gioco: aspetta il font, poi crea il gioco Phaser.
import { Boot, Title } from './scenes/Title.js';
import { Starter } from './scenes/Starter.js';
import { MapScene } from './scenes/Map.js';
import { Battle } from './scenes/Battle.js';
import { Reward } from './scenes/Reward.js';
import { Shop } from './scenes/Shop.js';
import { EventScene, Rest, End } from './scenes/Event.js';
import { G } from './state.js';

window.zampe = { G }; // utile per provare il gioco dalla console

// Il font unisce "fi" e "fl" in un solo glifo che sembra un'altra lettera:
// un carattere invisibile tra le due lettere impedisce l'unione.
const noLig = v => (typeof v === 'string' ? v.replace(/f([il])/g, 'f\u200C$1') : Array.isArray(v) ? v.map(noLig) : v);
const origSetText = Phaser.GameObjects.Text.prototype.setText;
Phaser.GameObjects.Text.prototype.setText = function (v) { return origSetText.call(this, noLig(v)); };

async function start() {
  try {
    await Promise.all([document.fonts.load('16px "Pixelify Sans"'), document.fonts.load('bold 16px "Pixelify Sans"')]);
  } catch (e) { /* si parte comunque con il font di riserva */ }
  document.getElementById('loading')?.remove();
  window.game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: 960,
    height: 540,
    backgroundColor: '#14111e',
    pixelArt: true,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [Boot, Title, Starter, MapScene, Battle, Reward, Shop, EventScene, Rest, End],
  });
}

// Se la pagina viene ripubblicata mentre e' aperta, riprende la run da dove era.
const hot = window.claude?.hot;
if (hot?.ready) hot.ready(d => { window.zampeHotRun = d?.run || null; start(); });
else start();
