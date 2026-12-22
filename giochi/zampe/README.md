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
| Albero dei talenti e Stelle | `src/data/talents.js` |
| Sprite in pixel art | `src/data/sprites.js` |
| Pose e gesti degli animali (respiro, occhi, coda, attacco, KO) | `src/data/poses.js` |
| Animazioni di battaglia ed effetti | `src/ui/battleFx.js`, `src/ui/idle.js`, `src/data/fx.js` |
| Animazioni delle mosse, un file per classe (per ora guerriero, mago e arciere) | `src/ui/fx/` |
| Sfondi dei terreni (pittura pixel per pixel, acqua, lava e mulino animati, nuvole, particelle) | `src/ui/scenery.js` |
| Aspetto dell'interfaccia (cornici di legno, pulsanti, carte) e icone delle mosse | `src/ui/skin.js`, `src/ui/widgets.js`, `src/data/icons.js` |
| Eventi della mappa | `src/scenes/Event.js` |
| Regole del combattimento | `src/core/battle.js` |
| Mappa e nemici | `src/core/run.js` |
| Salvataggio di Stelle e talenti | `src/core/meta.js` |

## Librerie

- [Phaser 3.90](https://phaser.io) (licenza MIT), in `vendor/`
- Font [Jersey 15](https://github.com/scfried/soft-type-jersey) (licenza SIL OFL), in `fonts/`
