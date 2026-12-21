"""Bot di trading in cui è Claude a decidere, simulato sugli stessi dati di simula.py.

Ogni 7 giorni Claude riceve i prezzi recenti e risponde se stare investito o in
liquidità per la settimana dopo. Per ridurre il rischio che "riconosca" il periodo
(Claude conosce la storia di Bitcoin), i dati sono anonimi: niente date, niente
nome dell'asset, prezzi riportati a 100.

Le richieste vanno all'API di Anthropic con la Message Batches API (metà prezzo).

Uso:
    python3 claude_decide.py --prova        # niente API: decisioni finte, prova il resto
    python3 claude_decide.py --pochi 3      # 3 richieste dirette, per controllare
    python3 claude_decide.py --invia        # invia tutte le richieste in un batch
    python3 claude_decide.py --raccogli     # aspetta il batch, salva le decisioni e simula
    python3 claude_decide.py                # rifà solo la simulazione dalle decisioni salvate
"""

from __future__ import annotations

import argparse
import json
import os
import time

import numpy as np
import pandas as pd

import simula as s

QUI = os.path.dirname(os.path.abspath(__file__))
MODELLO = "claude-opus-5-5"
SFORZO = "medium"
OGNI = 7            # giorni tra una decisione e l'altra
GIORNI = 90         # prezzi giornalieri mostrati a ogni decisione
SETTIMANE = 52      # prezzi settimanali mostrati a ogni decisione
STORIA = SETTIMANE * 7
FILE_BATCH = os.path.join(QUI, "claude_batch.json")
FILE_DECISIONI = os.path.join(QUI, "claude_decisioni.json")
FILE_RISULTATI = os.path.join(QUI, "claude_risultati.json")

SISTEMA = """Gestisci un piccolo portafoglio su un singolo asset finanziario molto volatile. \
Ogni settimana scegli tra due sole posizioni per i 7 giorni successivi: tutto investito \
nell'asset, oppure tutto in liquidità (rendimento zero). Niente leva, niente vendite allo scoperto.

Ricevi solo la serie dei prezzi passati, anonima: non sai quale asset sia né in che anni \
ci troviamo, e non devi provare a indovinarlo. Decidi solo in base ai dati che vedi. \
Ogni cambio di posizione costa circa lo 0,15% del capitale tra commissioni e slippage.

L'obiettivo è far crescere il capitale nel lungo periodo, su molti anni di decisioni \
settimanali. Rispondi con la decisione e un motivo di al massimo 25 parole, in italiano."""

SCHEMA = {
    "type": "object",
    "properties": {
        "investito": {"type": "boolean",
                      "description": "true = tutto investito nei prossimi 7 giorni, false = tutto in liquidità"},
        "motivo": {"type": "string", "description": "motivo in al massimo 25 parole"},
    },
    "required": ["investito", "motivo"],
    "additionalProperties": False,
}


def giorni_decisione(df: pd.DataFrame) -> list[int]:
    return list(range(STORIA, len(df) - 1, OGNI))


def prompt(df: pd.DataFrame, i: int) -> str:
    """Prezzi fino al giorno i compreso (la chiusura di oggi), riportati a 100."""
    c = df["close"].to_numpy()
    base = c[i - STORIA + 1]
    settimanali = [c[j] / base * 100 for j in range(i - STORIA + 7, i + 1, 7)]
    giornalieri = c[i - GIORNI + 1: i + 1]
    base_g = giornalieri[0]
    g = [x / base_g * 100 for x in giornalieri]
    fmt = lambda xs: ", ".join(f"{x:.1f}" for x in xs)
    return (
        f"Chiusure settimanali delle ultime {SETTIMANE} settimane (la prima = 100, l'ultima è questa settimana):\n"
        f"{fmt(settimanali)}\n\n"
        f"Chiusure giornaliere degli ultimi {GIORNI} giorni (la prima = 100, l'ultima è oggi):\n"
        f"{fmt(g)}\n\n"
        "Per i prossimi 7 giorni vuoi essere investito o in liquidità?"
    )


def parametri(df: pd.DataFrame, i: int) -> dict:
    return {
        "model": MODELLO,
        "max_tokens": 16000,
        "system": SISTEMA,
        "output_config": {"effort": SFORZO, "format": {"type": "json_schema", "schema": SCHEMA}},
        "messages": [{"role": "user", "content": prompt(df, i)}],
    }


def leggi_risposta(msg) -> dict:
    if msg.stop_reason == "refusal":
        return {"errore": "rifiuto"}
    testo = next((b.text for b in msg.content if b.type == "text"), None)
    if testo is None:
        return {"errore": f"nessun testo ({msg.stop_reason})"}
    try:
        d = json.loads(testo)
        return {"investito": bool(d["investito"]), "motivo": str(d["motivo"]),
                "token_in": msg.usage.input_tokens, "token_out": msg.usage.output_tokens}
    except (ValueError, KeyError) as e:
        return {"errore": f"risposta non leggibile: {e}"}


# --------------------------------------------------------------------------
# Chiamate all'API
# --------------------------------------------------------------------------

def client():
    import anthropic
    return anthropic.Anthropic()


def pochi(df: pd.DataFrame, n: int) -> None:
    c = client()
    giorni = giorni_decisione(df)
    for i in np.linspace(0, len(giorni) - 1, n).astype(int):
        g = giorni[i]
        msg = c.messages.create(**parametri(df, g))
        print(df.index[g].date(), leggi_risposta(msg), f"[{msg.usage.input_tokens} in, {msg.usage.output_tokens} out]")


def invia(df: pd.DataFrame) -> None:
    from anthropic.types.message_create_params import MessageCreateParamsNonStreaming
    from anthropic.types.messages.batch_create_params import Request
    if os.path.exists(FILE_BATCH):
        raise SystemExit(f"C'è già un batch in {FILE_BATCH}: usa --raccogli, o cancella il file per rifarlo.")
    richieste = [Request(custom_id=f"g{g}", params=MessageCreateParamsNonStreaming(**parametri(df, g)))
                 for g in giorni_decisione(df)]
    batch = client().messages.batches.create(requests=richieste)
    with open(FILE_BATCH, "w") as f:
        json.dump({"id": batch.id, "richieste": len(richieste), "modello": MODELLO, "sforzo": SFORZO}, f)
    print(f"Batch {batch.id} inviato con {len(richieste)} richieste.")


def raccogli(df: pd.DataFrame) -> None:
    with open(FILE_BATCH) as f:
        info = json.load(f)
    c = client()
    while True:
        b = c.messages.batches.retrieve(info["id"])
        if b.processing_status == "ended":
            break
        n = b.request_counts
        print(f"{time.strftime('%H:%M:%S')} in corso: {n.processing} da fare, {n.succeeded} fatte, {n.errored} errori", flush=True)
        time.sleep(60)
    decisioni = {}
    for r in c.messages.batches.results(info["id"]):
        g = int(r.custom_id[1:])
        if r.result.type == "succeeded":
            d = leggi_risposta(r.result.message)
        else:
            d = {"errore": r.result.type}
        decisioni[str(df.index[g].date())] = {"giorno": g, **d}
    with open(FILE_DECISIONI, "w") as f:
        json.dump(dict(sorted(decisioni.items())), f, ensure_ascii=False, indent=1)
    errori = sum(1 for d in decisioni.values() if "errore" in d)
    print(f"Salvate {len(decisioni)} decisioni ({errori} senza risposta valida).")


# --------------------------------------------------------------------------
# Simulazione con le decisioni di Claude
# --------------------------------------------------------------------------

def decisioni_finte(df: pd.DataFrame) -> dict:
    pos = s.incrocio_medie(df, 9, 21, True)
    return {str(df.index[g].date()): {"giorno": g, "investito": bool(pos.iloc[g] >= 0.5), "motivo": "prova"}
            for g in giorni_decisione(df)}


def posizione_claude(df: pd.DataFrame, decisioni: dict) -> tuple[pd.Series, int]:
    """Posizione giornaliera: ogni decisione vale fino alla successiva.

    Se una risposta manca (errore o rifiuto) si tiene la posizione della settimana prima.
    """
    pos = pd.Series(np.nan, index=df.index)
    mancanti, ultima = 0, 0.0
    for d in sorted(decisioni.values(), key=lambda x: x["giorno"]):
        if "investito" in d:
            ultima = 1.0 if d["investito"] else 0.0
        else:
            mancanti += 1
        pos.iloc[d["giorno"]] = ultima
    return pos.ffill().fillna(0.0), mancanti


def confronto(df: pd.DataFrame, decisioni: dict) -> dict:
    primo = min(d["giorno"] for d in decisioni.values())
    finestra = df.iloc[primo:]
    pos_claude, mancanti = posizione_claude(df, decisioni)
    righe = []
    ris = s.simula(finestra, pos_claude.iloc[primo:])
    righe.append({"chiave": "claude", "nome": f"Claude ({MODELLO}) decide ogni settimana", **s.statistiche(ris)})
    curve = {"claude": ris["valore"]}
    for chiave, nome, _, funz in s.STRATEGIE:
        r = s.simula(finestra, funz(df).iloc[primo:])
        righe.append({"chiave": chiave, "nome": nome, **s.statistiche(r)})
        curve[chiave] = r["valore"]
    finali = np.array([s.statistiche(s.simula(finestra, s.moneta(finestra, seme)))["finale"] for seme in range(500)])
    cl = righe[0]["finale"]
    settimane = [d for d in decisioni.values() if "investito" in d]
    cambi = sum(1 for a, b in zip(settimane, settimane[1:]) if a["investito"] != b["investito"])
    # Anno per anno
    anni = {}
    for k, serie in curve.items():
        fine = serie.resample("YE").last()
        inizio = pd.Series([s.CAPITALE], index=[fine.index[0] - pd.offsets.YearEnd(1)])
        anni[k] = {str(i.year): round(float(x), 4) for i, x in pd.concat([inizio, fine]).pct_change().dropna().items()}
    token_in = sum(d.get("token_in", 0) for d in decisioni.values())
    token_out = sum(d.get("token_out", 0) for d in decisioni.values())
    return {
        "periodo": {"da": str(finestra.index[0].date()), "a": str(finestra.index[-1].date())},
        "modello": MODELLO, "sforzo": SFORZO, "decisioni": len(decisioni), "mancanti": mancanti,
        "settimane_investito": round(sum(d["investito"] for d in settimane) / max(1, len(settimane)), 3),
        "cambi_posizione": cambi,
        "strategie": righe,
        "moneta": {"mediana": round(float(np.median(finali)), 2), "p10": round(float(np.percentile(finali, 10)), 2),
                   "p90": round(float(np.percentile(finali, 90)), 2),
                   "claude_batte": round(float((finali < cl).mean()), 3)},
        "anni": anni,
        "curve": {"date": [str(d.date()) for d in curve["claude"].resample("W").last().index],
                  **{k: [round(x, 2) for x in v.resample("W").last().to_numpy()] for k, v in curve.items()}},
        "token": {"input": token_in, "output": token_out,
                  "costo_batch_usd": round((token_in * 4 + token_out * 20) / 1e6 / 2, 2)},
    }


def stampa(out: dict) -> None:
    p = out["periodo"]
    print(f"Periodo {p['da']} → {p['a']}, {out['decisioni']} decisioni ({out['mancanti']} mancanti), "
          f"investito il {out['settimane_investito']:.0%} delle settimane, {out['cambi_posizione']} cambi di posizione")
    print(f"{'Strategia':40} {'finale $':>10} {'annuo':>7} {'max DD':>7} {'oper.':>6}")
    for r in out["strategie"]:
        print(f"{r['nome']:40} {r['finale']:>10.0f} {r['annuo']:>7.1%} {r['max_drawdown']:>7.1%} {r['operazioni']:>6}")
    m = out["moneta"]
    print(f"Bot a caso: mediana {m['mediana']:.0f} $, 10-90%: {m['p10']:.0f}-{m['p90']:.0f} $; Claude batte il {m['claude_batte']:.0%}")
    t = out["token"]
    print(f"Token: {t['input']} in, {t['output']} out → circa {t['costo_batch_usd']} $ col batch")


def main():
    p = argparse.ArgumentParser()
    g = p.add_mutually_exclusive_group()
    g.add_argument("--prova", action="store_true")
    g.add_argument("--pochi", type=int)
    g.add_argument("--invia", action="store_true")
    g.add_argument("--raccogli", action="store_true")
    a = p.parse_args()
    df = s.carica_binance(os.path.join(QUI, "dati"))
    if a.pochi:
        return pochi(df, a.pochi)
    if a.invia:
        return invia(df)
    if a.raccogli:
        raccogli(df)
    if a.prova:
        decisioni = decisioni_finte(df)
    else:
        with open(FILE_DECISIONI) as f:
            decisioni = json.load(f)
    out = confronto(df, decisioni)
    stampa(out)
    if not a.prova:
        with open(FILE_RISULTATI, "w") as f:
            json.dump(out, f, ensure_ascii=False)


if __name__ == "__main__":
    main()
