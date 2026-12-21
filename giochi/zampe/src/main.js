// Avvio del gioco: aspetta il font, poi crea il gioco Phaser.
import { Boot, Title } from './scenes/Title.js';
import { Starter } from './scenes/Starter.js';
import { MapScene } from './scenes/Map.js';
import { Battle } from './scenes/Battle.js';
import { Reward } from './scenes/Reward.js';
import { Shop } from './scenes/Shop.js';
import { EventScene, Rest, End } from './scenes/Event.js';
import { Guide } from './scenes/Guide.js';
import { Talents } from './scenes/Talents.js';
import { G } from './state.js';

window.zampe = { G }; // utile per provare il gioco dalla console

// Se qualcosa va storto, un riquadro in basso mostra l'errore: uno screenshot basta per capire cosa e' successo.
const shortStack = s => String(s).replace(/\(?(?:https?|blob):[^\s)]*\/([^/\s)?#]+)(?:[?#][^\s):]*)?/g, '$1').split('\n').slice(0, 4).join('\n');
function showError(msg) {
  let el = document.getElementById('zampe-error');
  if (!el) {
    el = document.createElement('div');
    el.id = 'zampe-error';
    el.style.cssText = 'position:fixed;left:8px;right:8px;bottom:8px;padding:10px 14px;background:#2a1020;color:#ffd6d6;border:2px solid #e2443a;border-radius:6px;font:13px/1.4 monospace;white-space:pre-wrap;z-index:9999';
    el.onclick = () => el.remove();
    document.body.appendChild(el);
  }
  el.textContent = 'Errore nel gioco (fai uno screenshot e mandalo; clic per chiudere):\n' + shortStack(msg);
}
window.zampeError = showError;
window.addEventListener('error', e => showError(e.error ? (e.error.stack || e.message) : `${e.message} ${(e.filename || '').split('/').pop()}:${e.lineno}`));
window.addEventListener('unhandledrejection', e => showError(e.reason ? (e.reason.stack || e.reason.message || e.reason) : 'promessa rifiutata'));

// Il font unisce "fi" e "fl" in un solo glifo che sembra un'altra lettera:
// un carattere invisibile tra le due lettere impedisce l'unione.
const noLig = v => (typeof v === 'string' ? v.replace(/f([il])/g, 'f\u200C$1') : Array.isArray(v) ? v.map(noLig) : v);
const origSetText = Phaser.GameObjects.Text.prototype.setText;
Phaser.GameObjects.Text.prototype.setText = function (v) { return origSetText.call(this, noLig(v)); };

async function start() {
  try {
    await document.fonts.load('16px "Jersey 15"');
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
    scene: [Boot, Title, Starter, MapScene, Battle, Reward, Shop, EventScene, Rest, End, Guide, Talents],
  });
}

// Se la pagina viene ripubblicata mentre e' aperta, riprende la run da dove era.
const hot = window.claude?.hot;
if (hot?.ready) hot.ready(d => { window.zampeHotRun = d?.run || null; start(); });
else start();
