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
