# Simulazione bot di trading su Bitcoin

Prova senza soldi veri: alcune strategie automatiche tipiche dei video
(golden cross, EMA 9/21, RSI, MACD, Bande di Bollinger) confrontate con il
semplice "compra e tieni" sui prezzi giornalieri reali di BTC/USDT
(agosto 2017 → novembre 2026), contando commissioni e slippage.

Pagina con grafici e risultati: https://claude.ai/artifact/6EHzMxRw6MCNpZP32CVWTd

## Rifare la simulazione

```bash
./scarica_dati.sh          # scarica i prezzi da data.binance.vision in dati/
python3 simula.py          # scrive risultati.json e i file in dataset/
python3 simula.py --prova  # prova il motore su prezzi finti
```

- `simula.py`: motore di simulazione, strategie, controlli (bot a caso,
  overfitting, anno di partenza, commissioni) ed esportazione dei dati.
- `pagina/index.html`: la pagina dei risultati (tipo "Data" di Claude).
- `risultati.json`, `dataset/`: risultati dell'ultima esecuzione.

## Bot in cui decide Claude

`claude_decide.py` chiede a Claude, una volta alla settimana, se stare investito o
in liquidità per i 7 giorni successivi (433 decisioni, da agosto 2018 a novembre
2026). Claude vede solo prezzi anonimi (niente date né nome dell'asset, prezzi
riportati a 100), così è più difficile che riconosca il periodo. Poi la
simulazione lo confronta con le altre strategie e con i bot a caso.

Serve una chiave API di Anthropic (account su platform.claude.com, a pagamento a
parte rispetto a Claude.ai). Costo previsto con la modalità batch: circa 3–10 $.
Da eseguire sul proprio computer, con Python 3.10 o più recente:

```bash
pip install anthropic pandas numpy
ant auth login             # oppure: export ANTHROPIC_API_KEY=...
./scarica_dati.sh
python3 claude_decide.py --pochi 3   # 3 richieste di prova, qualche centesimo
python3 claude_decide.py --invia     # invia le 433 richieste in un batch
python3 claude_decide.py --raccogli  # aspetta la fine (di solito meno di un'ora) e simula
```

Le decisioni, con il motivo di ognuna, finiscono in `claude_decisioni.json` e il
confronto in `claude_risultati.json`.
