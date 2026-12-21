"""Simulazione di bot di trading su Bitcoin con dati storici reali (senza soldi veri).

Confronta alcune strategie tipiche dei video con il semplice "compra e tieni",
contando commissioni e slippage. Regole della simulazione:

- capitale iniziale: 1.000 $ (in USDT), tutto dentro o tutto fuori;
- il segnale si calcola sulla chiusura del giorno e l'ordine si esegue
  all'apertura del giorno dopo (niente "sbirciare il futuro");
- ogni operazione paga 0,10% di commissione (tariffa base Binance spot)
  e 0,05% di slippage.

Uso:
    python3 simula.py            # legge i dati da dati/ e scrive risultati.json
    python3 simula.py --prova    # prova il motore su prezzi finti
"""

from __future__ import annotations

import argparse
import glob
import io
import json
import os
import zipfile

import numpy as np
import pandas as pd

QUI = os.path.dirname(os.path.abspath(__file__))
CAPITALE = 1000.0
COMMISSIONE = 0.001
SLIPPAGE = 0.0005
DCA_MENSILE = 100.0

# Periodo usato per "allenare" la strategia ottimizzata e periodo di verifica.
FINE_ALLENAMENTO = "2021-12-31"


# --------------------------------------------------------------------------
# Dati
# --------------------------------------------------------------------------

def carica_binance(cartella: str) -> pd.DataFrame:
    """Legge i file mensili BTCUSDT-1d-AAAA-MM.zip scaricati da data.binance.vision."""
    righe = []
    for percorso in sorted(glob.glob(os.path.join(cartella, "BTCUSDT-1d-*.zip"))):
        with zipfile.ZipFile(percorso) as z:
            for nome in z.namelist():
                testo = z.read(nome).decode()
                df = pd.read_csv(io.StringIO(testo), header=None)
                if not str(df.iloc[0, 0]).isdigit():  # alcuni file hanno l'intestazione
                    df = df.iloc[1:]
                righe.append(df.iloc[:, :6])
    if not righe:
        raise SystemExit(f"Nessun file di dati in {cartella}: esegui prima scarica_dati.sh")
    df = pd.concat(righe, ignore_index=True)
    df.columns = ["t", "open", "high", "low", "close", "volume"]
    df = df.astype(float)
    # Dal 2025 Binance scrive i tempi in microsecondi invece che in millisecondi.
    t = df["t"].where(df["t"] < 1e14, df["t"] / 1000)
    df.index = pd.to_datetime(t, unit="ms").dt.normalize()
    df = df[~df.index.duplicated()].sort_index()
    return df[["open", "high", "low", "close", "volume"]]


def prezzi_finti(giorni: int = 3000, seme: int = 1) -> pd.DataFrame:
    rng = np.random.default_rng(seme)
    ritorni = rng.normal(0.0008, 0.035, giorni)
    close = 4000 * np.exp(np.cumsum(ritorni))
    open_ = np.concatenate([[4000], close[:-1]]) * (1 + rng.normal(0, 0.003, giorni))
    idx = pd.date_range("2017-08-17", periods=giorni, freq="D")
    return pd.DataFrame({"open": open_, "high": np.maximum(open_, close) * 1.01,
                         "low": np.minimum(open_, close) * 0.99, "close": close,
                         "volume": 1.0}, index=idx)


# --------------------------------------------------------------------------
# Indicatori
# --------------------------------------------------------------------------

def rsi(close: pd.Series, n: int = 14) -> pd.Series:
    delta = close.diff()
    su = delta.clip(lower=0).ewm(alpha=1 / n, adjust=False).mean()
    giu = (-delta.clip(upper=0)).ewm(alpha=1 / n, adjust=False).mean()
    return 100 - 100 / (1 + su / giu)


def da_eventi(entra: pd.Series, esci: pd.Series) -> pd.Series:
    """Trasforma segnali di entrata/uscita in una posizione 0/1 che resta finché non cambia."""
    pos = pd.Series(np.nan, index=entra.index)
    pos[entra] = 1.0
    pos[esci & ~entra] = 0.0
    return pos.ffill().fillna(0.0)


# --------------------------------------------------------------------------
# Strategie: ognuna restituisce la posizione voluta (1 = dentro, 0 = fuori)
# decisa alla chiusura di ogni giorno.
# --------------------------------------------------------------------------

def compra_e_tieni(df):
    return pd.Series(1.0, index=df.index)


def incrocio_medie(df, veloce=50, lenta=200, esponenziali=False):
    c = df["close"]
    if esponenziali:
        mv, ml = c.ewm(span=veloce, adjust=False).mean(), c.ewm(span=lenta, adjust=False).mean()
    else:
        mv, ml = c.rolling(veloce).mean(), c.rolling(lenta).mean()
    return (mv > ml).astype(float).where(ml.notna(), 0.0)


def rsi_30_70(df):
    r = rsi(df["close"])
    return da_eventi(r < 30, r > 70)


def macd(df):
    c = df["close"]
    linea = c.ewm(span=12, adjust=False).mean() - c.ewm(span=26, adjust=False).mean()
    segnale = linea.ewm(span=9, adjust=False).mean()
    return (linea > segnale).astype(float)


def bollinger(df, n=20, k=2.0):
    c = df["close"]
    media = c.rolling(n).mean()
    dev = c.rolling(n).std()
    return da_eventi(c < media - k * dev, c > media)


def moneta(df, seme, ogni=7):
    """Bot "a caso": ogni settimana lancia una moneta e decide se stare dentro o fuori."""
    rng = np.random.default_rng(seme)
    lanci = rng.integers(0, 2, len(df) // ogni + 1).astype(float)
    return pd.Series(np.repeat(lanci, ogni)[: len(df)], index=df.index)


# --------------------------------------------------------------------------
# Motore di simulazione
# --------------------------------------------------------------------------

def simula(df: pd.DataFrame, posizione: pd.Series, capitale: float = CAPITALE) -> dict:
    o = df["open"].to_numpy()
    c = df["close"].to_numpy()
    voluta = posizione.to_numpy()
    cassa, btc, commissioni = capitale, 0.0, 0.0
    valore = np.empty(len(df))
    operazioni = []  # (prezzo effettivo di entrata, prezzo effettivo di uscita)
    entrata = None
    for i in range(len(df)):
        if i > 0:  # esegue all'apertura di oggi la decisione presa ieri sera
            if voluta[i - 1] >= 0.5 and btc == 0.0:
                prezzo = o[i] * (1 + SLIPPAGE)
                costo = cassa * COMMISSIONE
                btc = (cassa - costo) / prezzo
                commissioni += costo
                cassa = 0.0
                entrata = prezzo
            elif voluta[i - 1] < 0.5 and btc > 0.0:
                prezzo = o[i] * (1 - SLIPPAGE)
                lordo = btc * prezzo
                costo = lordo * COMMISSIONE
                cassa = lordo - costo
                commissioni += costo
                btc = 0.0
                operazioni.append((entrata, prezzo))
                entrata = None
        valore[i] = cassa + btc * c[i]
    if entrata is not None:  # posizione ancora aperta: la conta al prezzo di chiusura
        operazioni.append((entrata, c[-1]))
    serie = pd.Series(valore, index=df.index)
    return {"valore": serie, "operazioni": operazioni, "commissioni": commissioni,
            "giorni_dentro": float((posizione.shift(1).fillna(0) >= 0.5).mean())}


def statistiche(ris: dict, capitale: float = CAPITALE) -> dict:
    v = ris["valore"]
    anni = (v.index[-1] - v.index[0]).days / 365.25
    finale = float(v.iloc[-1])
    massimo = v.cummax()
    drawdown = float((v / massimo - 1).min())
    ops = ris["operazioni"]
    vincenti = [1 for a, b in ops if b * (1 - COMMISSIONE) > a * (1 + COMMISSIONE)]
    return {
        "finale": round(finale, 2),
        "rendimento": round(finale / capitale - 1, 4),
        "annuo": round((finale / capitale) ** (1 / anni) - 1, 4) if finale > 0 else -1.0,
        "max_drawdown": round(drawdown, 4),
        "operazioni": len(ops),
        "vincenti": round(len(vincenti) / len(ops), 3) if ops else None,
        "commissioni": round(ris["commissioni"], 2),
        "tempo_dentro": round(ris["giorni_dentro"], 3),
    }


def piano_accumulo(df: pd.DataFrame, rata: float = DCA_MENSILE) -> dict:
    """Compra `rata` dollari di BTC il primo giorno di ogni mese e non vende mai."""
    btc, versato = 0.0, 0.0
    primi = df.groupby(df.index.to_period("M")).head(1).index
    valore = []
    for giorno, riga in df.iterrows():
        if giorno in primi:
            prezzo = riga["open"] * (1 + SLIPPAGE)
            btc += rata * (1 - COMMISSIONE) / prezzo
            versato += rata
        valore.append((giorno, btc * riga["close"], versato))
    finale, totale = valore[-1][1], valore[-1][2]
    return {"versato": round(totale, 2), "finale": round(finale, 2),
            "rendimento": round(finale / totale - 1, 4), "rate": len(primi)}


# --------------------------------------------------------------------------
# Esperimenti
# --------------------------------------------------------------------------

STRATEGIE = [
    ("compra_e_tieni", "Compra e tieni", "Compra il primo giorno e non vende mai. È il termine di paragone.", compra_e_tieni),
    ("golden_cross", "Golden cross (medie 50/200)", "Dentro quando la media di 50 giorni è sopra quella di 200, fuori quando scende sotto.", lambda d: incrocio_medie(d, 50, 200)),
    ("ema_9_21", "Incrocio veloce (EMA 9/21)", "Come sopra ma con medie esponenziali di 9 e 21 giorni: entra ed esce molto più spesso.", lambda d: incrocio_medie(d, 9, 21, True)),
    ("rsi", "RSI 30/70", "Compra quando l'RSI scende sotto 30 (\"ipervenduto\"), vende quando sale sopra 70 (\"ipercomprato\").", rsi_30_70),
    ("macd", "MACD", "Dentro quando la linea MACD è sopra la sua linea di segnale, fuori quando è sotto.", macd),
    ("bollinger", "Bande di Bollinger", "Compra quando il prezzo scende sotto la banda inferiore, vende quando torna sopra la media.", bollinger),
]


def griglia_medie(df: pd.DataFrame) -> list[tuple[int, int, float]]:
    risultati = []
    for veloce in range(5, 101, 5):
        for lenta in range(20, 301, 10):
            if lenta <= veloce * 1.5:
                continue
            pos = incrocio_medie(df, veloce, lenta)
            risultati.append((veloce, lenta, statistiche(simula(df, pos))["finale"]))
    return risultati


def esperimento(df: pd.DataFrame) -> dict:
    global COMMISSIONE
    out = {"dati": {"da": str(df.index[0].date()), "a": str(df.index[-1].date()),
                    "giorni": len(df), "prezzo_iniziale": round(float(df["open"].iloc[0]), 2),
                    "prezzo_finale": round(float(df["close"].iloc[-1]), 2)},
           "regole": {"capitale": CAPITALE, "commissione": COMMISSIONE, "slippage": SLIPPAGE},
           "strategie": [], "curve": {}}

    settimanale = lambda s: [round(x, 2) for x in s.resample("W").last().to_numpy()]
    out["curve"]["date"] = [str(d.date()) for d in df["close"].resample("W").last().index]
    out["curve"]["prezzo"] = settimanale(df["close"])

    for chiave, nome, spiega, funz in STRATEGIE:
        ris = simula(df, funz(df))
        stat = statistiche(ris)
        out["strategie"].append({"chiave": chiave, "nome": nome, "spiega": spiega, **stat})
        out["curve"][chiave] = settimanale(ris["valore"])

    # Bot "a caso": 500 lanci di moneta diversi.
    finali = []
    for seme in range(500):
        finali.append(statistiche(simula(df, moneta(df, seme)))["finale"])
    finali = np.array(finali)
    bh = out["strategie"][0]["finale"]
    out["moneta"] = {"prove": len(finali), "mediana": round(float(np.median(finali)), 2),
                     "p10": round(float(np.percentile(finali, 10)), 2),
                     "p90": round(float(np.percentile(finali, 90)), 2),
                     "battono_compra_e_tieni": round(float((finali > bh).mean()), 3)}
    battono = {}
    for s in out["strategie"][1:]:
        battono[s["chiave"]] = round(float((finali < s["finale"]).mean()), 3)
    out["moneta"]["percentile_strategie"] = battono

    # Overfitting: si cercano le medie "migliori" sul passato e si provano sul futuro.
    allena = df.loc[:FINE_ALLENAMENTO]
    verifica = df.loc[pd.Timestamp(FINE_ALLENAMENTO) + pd.Timedelta(days=1):]
    griglia = griglia_medie(allena)
    veloce, lenta, migliore_passato = max(griglia, key=lambda r: r[2])
    bh_passato = statistiche(simula(allena, compra_e_tieni(allena)))["finale"]

    # Nel periodo di verifica la strategia riparte da zero: le medie si calcolano
    # anche con i giorni precedenti, ma i soldi entrano solo dal primo giorno nuovo.
    pos_tutta = incrocio_medie(df, veloce, lenta)
    pos_verifica = pos_tutta.loc[verifica.index]
    ris_verifica = simula(verifica, pos_verifica)
    stat_verifica = statistiche(ris_verifica)
    stat_bh_verifica = statistiche(simula(verifica, compra_e_tieni(verifica)))
    griglia_verifica = griglia_medie_verifica(df, verifica.index)
    out["overfitting"] = {
        "allenamento": {"da": str(allena.index[0].date()), "a": str(allena.index[-1].date())},
        "verifica": {"da": str(verifica.index[0].date()), "a": str(verifica.index[-1].date())},
        "combinazioni_provate": len(griglia),
        "migliore": {"veloce": veloce, "lenta": lenta},
        "passato": {"strategia": round(migliore_passato, 2), "compra_e_tieni": bh_passato},
        "futuro": {"strategia": stat_verifica, "compra_e_tieni": stat_bh_verifica},
        "posizione_nel_futuro": griglia_verifica.get((veloce, lenta)),
        "date": [str(d.date()) for d in verifica["close"].resample("W").last().index],
        "curva_strategia": settimanale(ris_verifica["valore"]),
        "curva_compra_e_tieni": settimanale(simula(verifica, compra_e_tieni(verifica))["valore"]),
    }

    # Rendimento anno per anno: compra e tieni contro la strategia migliore dell'intero periodo.
    anni = {}
    valori = {s["chiave"]: pd.Series(out["curve"][s["chiave"]],
                                     index=pd.to_datetime(out["curve"]["date"])) for s in out["strategie"]}
    for chiave, serie in valori.items():
        fine_anno = serie.resample("YE").last()
        inizio = pd.Series([CAPITALE], index=[fine_anno.index[0] - pd.offsets.YearEnd(1)])
        r = pd.concat([inizio, fine_anno]).pct_change().dropna()
        anni[chiave] = {str(k.year): round(float(x), 4) for k, x in r.items()}
    out["anni"] = anni

    # Controllo 1: e se avessi iniziato in un anno diverso?
    partenze = {}
    for anno in range(df.index[0].year + 1, df.index[-1].year):
        x = df.loc[f"{anno}-01-01":]
        partenze[str(anno)] = {chiave: statistiche(simula(x, funz(x)))["finale"]
                               for chiave, _, _, funz in STRATEGIE}
    out["partenze"] = partenze

    # Controllo 2: e se le commissioni fossero più alte (app, broker, spread)?
    originale = COMMISSIONE
    costi = {}
    try:
        for c in (0.001, 0.0025, 0.005, 0.01):
            COMMISSIONE = c
            costi[str(c)] = {chiave: statistiche(simula(df, funz(df)))["finale"]
                             for chiave, _, _, funz in STRATEGIE}
    finally:
        COMMISSIONE = originale
    out["costi"] = costi

    out["accumulo"] = piano_accumulo(df)
    return out


def griglia_medie_verifica(df: pd.DataFrame, indice) -> dict:
    """Classifica di tutte le combinazioni nel periodo di verifica (1 = la migliore)."""
    risultati = []
    for veloce in range(5, 101, 5):
        for lenta in range(20, 301, 10):
            if lenta <= veloce * 1.5:
                continue
            pos = incrocio_medie(df, veloce, lenta).loc[indice]
            risultati.append(((veloce, lenta), statistiche(simula(df.loc[indice], pos))["finale"]))
    risultati.sort(key=lambda r: -r[1])
    totale = len(risultati)
    return {k: {"posto": i + 1, "su": totale} for i, (k, _) in enumerate(risultati)}


def esporta_dataset(out: dict, cartella: str) -> None:
    """Scrive un file JSON per ogni tabella della pagina dei risultati: {rows, meta}."""
    os.makedirs(cartella, exist_ok=True)
    with open(os.path.abspath(__file__)) as f:
        codice = f.read()
    d = out["dati"]
    meta = [{"label": "simula.py", "value": codice, "type": "code", "lang": "python"},
            {"label": "Input", "value": f"Candele giornaliere BTCUSDT da data.binance.vision, {d['da']} → {d['a']}"}]
    chiavi = [k for k, *_ in STRATEGIE]
    m = out["moneta"]
    o = out["overfitting"]
    strategie = []
    for st in out["strategie"]:
        riga = dict(st)
        riga["batte_moneta"] = (round(1 - m["battono_compra_e_tieni"], 3) if st["chiave"] == "compra_e_tieni"
                                else m["percentile_strategie"][st["chiave"]])
        strategie.append(riga)
    tabelle = {
        "info": [{**d, "capitale": CAPITALE, "commissione": COMMISSIONE, "slippage": SLIPPAGE}],
        "strategie": strategie,
        "curve": [{"data": data, "serie": k, "valore": out["curve"][k][i]}
                  for k in chiavi for i, data in enumerate(out["curve"]["date"])],
        "moneta": [{k: m[k] for k in ("prove", "mediana", "p10", "p90", "battono_compra_e_tieni")}],
        "overfitting": [{
            "allena_da": o["allenamento"]["da"], "allena_a": o["allenamento"]["a"],
            "verifica_da": o["verifica"]["da"], "verifica_a": o["verifica"]["a"],
            "combinazioni": o["combinazioni_provate"], "veloce": o["migliore"]["veloce"],
            "lenta": o["migliore"]["lenta"], "passato_strategia": o["passato"]["strategia"],
            "passato_compra_e_tieni": o["passato"]["compra_e_tieni"],
            "futuro_strategia": o["futuro"]["strategia"]["finale"],
            "futuro_compra_e_tieni": o["futuro"]["compra_e_tieni"]["finale"],
            "futuro_operazioni": o["futuro"]["strategia"]["operazioni"],
            "futuro_vincenti": o["futuro"]["strategia"]["vincenti"],
            "posto": o["posizione_nel_futuro"]["posto"], "su": o["posizione_nel_futuro"]["su"]}],
        "overfitting_curve": [{"data": data, "serie": serie, "valore": valori[i]}
                              for serie, valori in (("strategia", o["curva_strategia"]),
                                                    ("compra_e_tieni", o["curva_compra_e_tieni"]))
                              for i, data in enumerate(o["date"])],
        "costi": [{"commissione": float(c), "serie": k, "finale": v}
                  for c, valori in out["costi"].items() for k, v in valori.items()],
        "partenze": [{"anno": int(a), **v} for a, v in out["partenze"].items()],
        "anni": [{"anno": int(a), **{k: out["anni"][k].get(a) for k in chiavi}}
                 for a in out["anni"]["compra_e_tieni"]],
        "accumulo": [{**out["accumulo"], "rata": DCA_MENSILE}],
    }
    for nome, righe in tabelle.items():
        with open(os.path.join(cartella, f"{nome}.json"), "w") as f:
            json.dump({"rows": righe, "meta": meta}, f, ensure_ascii=False)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--prova", action="store_true", help="usa prezzi finti per provare il motore")
    args = p.parse_args()
    df = prezzi_finti() if args.prova else carica_binance(os.path.join(QUI, "dati"))
    out = esperimento(df)
    nome = "risultati-prova.json" if args.prova else "risultati.json"
    with open(os.path.join(QUI, nome), "w") as f:
        json.dump(out, f, ensure_ascii=False)
    if not args.prova:
        esporta_dataset(out, os.path.join(QUI, "dataset"))
    print(f"Dati: {out['dati']['da']} → {out['dati']['a']} ({out['dati']['giorni']} giorni)")
    print(f"{'Strategia':32} {'finale $':>10} {'annuo':>7} {'max DD':>7} {'oper.':>6} {'comm. $':>8}")
    for s in out["strategie"]:
        print(f"{s['nome']:32} {s['finale']:>10.0f} {s['annuo']:>7.1%} {s['max_drawdown']:>7.1%} "
              f"{s['operazioni']:>6} {s['commissioni']:>8.0f}")
    m = out["moneta"]
    print(f"Moneta (500 prove): mediana {m['mediana']:.0f} $, 10°-90° perc. {m['p10']:.0f}-{m['p90']:.0f} $")
    o = out["overfitting"]
    print(f"Overfitting: migliori medie {o['migliore']} su {o['combinazioni_provate']} → passato "
          f"{o['passato']['strategia']:.0f} $ (vs {o['passato']['compra_e_tieni']:.0f}), futuro "
          f"{o['futuro']['strategia']['finale']:.0f} $ (vs {o['futuro']['compra_e_tieni']['finale']:.0f}), "
          f"posto {o['posizione_nel_futuro']}")
    a = out["accumulo"]
    print(f"Accumulo: versati {a['versato']:.0f} $ → {a['finale']:.0f} $")


if __name__ == "__main__":
    main()
