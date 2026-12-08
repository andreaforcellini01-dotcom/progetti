"""Trasforma catalogo-prodotti.xlsx in un CSV da importare in Shopify (Prodotti → Importa).

Uso:  python3 converti-catalogo.py catalogo-prodotti.xlsx shopify-prodotti.csv

Le righe di esempio (marca "Marca esempio") vengono saltate.
Le foto non sono nel CSV: si caricano a mano in ogni prodotto su Shopify.
"""
import csv
import re
import sys
import unicodedata
from collections import OrderedDict

from openpyxl import load_workbook

COLS = ["Handle", "Title", "Body (HTML)", "Vendor", "Product Category", "Type", "Tags", "Published",
        "Option1 Name", "Option1 Value", "Option2 Name", "Option2 Value", "Option3 Name", "Option3 Value",
        "Variant SKU", "Variant Grams", "Variant Inventory Tracker", "Variant Inventory Qty",
        "Variant Inventory Policy", "Variant Fulfillment Service", "Variant Price", "Variant Compare At Price",
        "Variant Requires Shipping", "Variant Taxable", "Variant Barcode", "Image Src", "Image Position",
        "Image Alt Text", "Gift Card", "SEO Title", "SEO Description", "Variant Image", "Variant Weight Unit",
        "Variant Tax Code", "Cost per item", "Status"]


def handle(text):
    t = unicodedata.normalize("NFD", text).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", t).strip("-")


def esc(s):
    return (s or "").replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def money(v):
    if v in (None, ""):
        return ""
    return f"{float(str(v).replace(',', '.').replace('€', '').strip()):.2f}"


def parse_sizes(text, errors, where):
    out = []
    for part in re.split(r"[;\n]+", str(text or "")):
        part = part.strip()
        if not part:
            continue
        m = re.match(r"^(.+?)\s*[=:]\s*(\d+)$", part)
        if not m:
            errors.append(f"{where}: taglia «{part}» non nel formato taglia=pezzi")
            continue
        out.append((m.group(1).strip(), int(m.group(2))))
    if not out:
        errors.append(f"{where}: nessuna taglia indicata")
    return out


def main(src, dst):
    ws = load_workbook(src, data_only=True)["Prodotti"]
    products, errors = OrderedDict(), []
    for r, row in enumerate(ws.iter_rows(min_row=2, values_only=True), start=2):
        name, cat, brand, desc, fit, price, cap, color, sizes, new, _photos = (list(row) + [None] * 11)[:11]
        if not name or str(brand or "").strip() == "Marca esempio":
            continue
        where = f"riga {r} ({name})"
        name = str(name).strip()
        for label, val in (("Categoria", cat), ("Prezzo", price), ("Colore", color)):
            if val in (None, ""):
                errors.append(f"{where}: manca {label}")
        p = products.setdefault(name, {"cat": cat, "brand": brand, "desc": desc, "fit": fit,
                                       "price": price, "cap": cap, "new": new, "variants": []})
        for size, qty in parse_sizes(sizes, errors, where):
            p["variants"].append((size, str(color or "").strip(), qty))

    if errors:
        print("Da correggere nel foglio:\n- " + "\n- ".join(errors))
        sys.exit(1)

    rows = []
    for name, p in products.items():
        h = handle(name)
        only_unique = all(s.lower() == "unica" for s, _, _ in p["variants"])
        body = f"<p>{esc(str(p['desc'] or ''))}</p>" if p["desc"] else ""
        if p["fit"]:
            label = "Calzata" if str(p["cat"]).lower() == "scarpe" else "Vestibilità"
            body += f"<p><strong>{label}:</strong> {esc(str(p['fit']))}</p>"
        for i, (size, color, qty) in enumerate(p["variants"]):
            r = dict.fromkeys(COLS, "")
            r["Handle"] = h
            if only_unique:
                r["Option1 Value"] = color
                if i == 0:
                    r["Option1 Name"] = "Colore"
            else:
                r["Option1 Value"], r["Option2 Value"] = size, color
                if i == 0:
                    r["Option1 Name"], r["Option2 Name"] = "Taglia", "Colore"
            r.update({
                "Variant SKU": f"{h[:12].upper()}-{handle(size).upper()}-{handle(color)[:3].upper()}",
                "Variant Grams": "800" if str(p["cat"]).lower() == "scarpe" else "500",
                "Variant Inventory Tracker": "shopify", "Variant Inventory Qty": str(qty),
                "Variant Inventory Policy": "deny", "Variant Fulfillment Service": "manual",
                "Variant Price": money(p["price"]), "Variant Compare At Price": money(p["cap"]),
                "Variant Requires Shipping": "TRUE", "Variant Taxable": "TRUE", "Variant Weight Unit": "kg",
            })
            if i == 0:
                r.update({"Title": name, "Body (HTML)": body, "Vendor": str(p["brand"] or "Piedi a Piè"),
                          "Type": str(p["cat"]).strip(), "Tags": "nuovo" if str(p["new"]).strip().lower() in ("sì", "si") else "",
                          "Published": "TRUE", "Gift Card": "FALSE", "Status": "active"})
            rows.append(r)

    with open(dst, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=COLS)
        w.writeheader()
        w.writerows(rows)
    print(f"Fatto: {len(products)} prodotti, {len(rows)} varianti → {dst}")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        print(__doc__)
        sys.exit(1)
    main(sys.argv[1], sys.argv[2])
