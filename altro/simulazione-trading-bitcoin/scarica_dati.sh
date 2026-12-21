#!/usr/bin/env bash
# Scarica le candele giornaliere BTC/USDT dall'archivio pubblico di Binance
# (data.binance.vision), un file zip per mese, nella cartella dati/.
# Uso: ./scarica_dati.sh [ultimo mese AAAA-MM]   (predefinito: 2026-11)
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p dati
ultimo="${1:-2026-11}"
base="https://data.binance.vision/data/spot/monthly/klines/BTCUSDT/1d"
anno=2017; mese=8
while :; do
  m=$(printf "%04d-%02d" "$anno" "$mese")
  file="dati/BTCUSDT-1d-$m.zip"
  if [ ! -s "$file" ]; then
    curl -fsS --retry 3 -o "$file" "$base/BTCUSDT-1d-$m.zip" || { echo "manca $m"; rm -f "$file"; }
  fi
  [ "$m" = "$ultimo" ] && break
  mese=$((mese + 1)); if [ "$mese" -gt 12 ]; then mese=1; anno=$((anno + 1)); fi
done
echo "File scaricati: $(ls dati/*.zip | wc -l)"
