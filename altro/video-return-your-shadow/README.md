# Return Your Shadow

Video verticale (1080x1920, 34 s) nello stile del trend TikTok "in this town".

- `return-your-shadow.mp4`: versione completa, con musica originale
- `return-your-shadow-senza-musica.mp4`: solo voce ed effetti, per aggiungere l'audio del trend da TikTok

I due mp4 (circa 18 MB l’uno) non sono nel repository: si rigenerano con gli script.

## Come è fatto (`src/`)

1. `voce.py`: voce narrante con Kokoro-82M (Apache-2.0) e tempi delle parole (`timeline.json`)
2. `scena.js`: personaggi, città e 12 scene in three.js, più i sottotitoli
3. `musica.py`: musica ed effetti sintetizzati, mix finale
4. `render.js`: disegna i fotogrammi in Chromium e li passa a ffmpeg

La cartella di lavoro deve contenere `three/` (pacchetto npm `three`), `font.woff2`
(Lilita One, `@fontsource/lilita-one`), `timeline.json` e `voce.wav`. I pesi della voce
vengono da npm: `kokoro-q8-shards` (parti da unire) e le voci di `kokoro-js`.
