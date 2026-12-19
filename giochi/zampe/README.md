# Zampe (titolo provvisorio)

Prototipo di un roguelite a turni in pixel art: una squadra di animali con classi
attraversa una mappa a bivi fino al boss. Prima di ogni battaglia una ruota sceglie
il terreno, che aiuta o penalizza animali e classi.

Si gioca nel browser: apri `index.html` da un server web (per esempio GitHub Pages).
Non serve nessun passaggio di build.

## Dove cambiare le cose

| Cosa | File |
| --- | --- |
| Animali (statistiche, tratti) | `src/data/animals.js` |
| Classi, mosse e ultimate | `src/data/classes.js` |
| Terreni della ruota | `src/data/terrains.js` |
| Armi, prezzi, ricompense | `src/data/items.js` |
| Sprite in pixel art | `src/data/sprites.js` |
| Eventi della mappa | `src/scenes/Event.js` |
| Regole del combattimento | `src/core/battle.js` |
| Mappa e nemici | `src/core/run.js` |

## Librerie

- [Phaser 3.90](https://phaser.io) (licenza MIT), in `vendor/`
- Font [Pixelify Sans](https://github.com/eifetx/Pixelify-Sans) (licenza SIL OFL), in `fonts/`
