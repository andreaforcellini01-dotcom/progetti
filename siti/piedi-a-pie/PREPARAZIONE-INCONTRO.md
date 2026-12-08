# Incontro con la titolare – scaletta

Durata indicativa: 45–60 minuti. Porta il telefono (sito aperto) e, se puoi, un portatile.

## 1. Cosa mostrarle (10 min)
1. **Home dal telefono**: presentazione, categorie, prodotti in evidenza, orari con "Aperto ora", mappa.
2. **Una scheda prodotto**: foto, taglie, colori, "Aggiungi al carrello".
3. **Carrello e checkout**: fino alla pagina di pagamento (senza pagare).
4. **Pannello Shopify dall'app**: dove arrivano gli ordini, come si aggiunge un prodotto con le foto dal telefono.

Messaggio chiave: *i prodotti, le foto e gli ordini li gestisce lei dall'app Shopify, senza toccare il codice.*

## 2. Cosa decidere insieme (15 min)
- Le piace lo stile? Colori, foto, testi da cambiare.
- Quali prodotti mettere online all'inizio (consiglio: 20–40 pezzi, non tutto il negozio).
- Spedizioni: costo, soglia gratuita (ora 120 €), ritiro in negozio sì/no, solo Italia/SM o anche estero.
- Resi: quanti giorni, chi paga la spedizione del reso.
- Pagamenti: PayPal (serve un conto PayPal Business), eventuale bonifico.
- Chi carica i prodotti: lei, tu, o insieme all'inizio.
- Data indicativa di apertura del sito.

## 3. Cosa farsi dare (checklist)
- [ ] Logo (file originale, meglio PNG trasparente o vettoriale)
- [ ] Foto del negozio (interno, vetrina) o permesso di farle tu
- [ ] Testo "Chi siamo": anno di apertura, storia, cosa la rende diversa
- [ ] Orari esatti, telefono, email, link Instagram/Facebook
- [ ] Marchi che vende (e se si possono nominare)
- [ ] Dati aziendali per le pagine legali e le fatture (vedi `DOMANDE-TITOLARE.md`)
- [ ] Accesso PayPal Business (o la sua disponibilità ad aprirlo)
- [ ] Dominio: ne ha già uno? Altrimenti scegliere il nome

## 4. Il catalogo (foglio Excel)
File: `catalogo/catalogo-prodotti.xlsx`. Si compila **una riga per ogni colore** di un prodotto:
nome, categoria, prezzo, colore, taglie con i pezzi (es. `36=1; 37=2; 38=2`). Le righe gialle
di esempio vanno sovrascritte o lasciate così (vengono ignorate).

Una volta compilato, lo trasformo nel file da importare in Shopify (Prodotti → Importa):
```
python3 catalogo/converti-catalogo.py catalogo/catalogo-prodotti.xlsx shopify-prodotti.csv
```
Le foto si caricano poi in ogni prodotto dall'app Shopify (anche dal telefono).

## 5. Consigli per le foto dei prodotti
- Sfondo chiaro e uniforme (muro bianco o panno beige), luce naturale vicino a una finestra, niente flash.
- Stessa inquadratura per tutti: scarpe di tre quarti + laterale + suola; abiti indossati o su gruccia/manichino.
- Almeno 2–3 foto per prodotto, formato verticale (4:5), telefono in orizzontale rispetto al soggetto.
- Una foto per ogni colore, così chi compra vede il colore giusto.
- Nome dei file come il prodotto (es. `vienna-rosso-1.jpg`): rende più facile abbinarli.

## 6. Prima di aprire al pubblico
- Tariffe di spedizione impostate (7,90 € fino a 119,99 €, gratis da 120 €, ritiro in negozio)
- Pagine legali compilate (Impostazioni → Informative): resi, privacy, termini, spedizioni
- PayPal collegato e un ordine di prova pagato e rimborsato
- Prodotti di prova eliminati, prodotti veri caricati
- Dominio collegato, password del negozio tolta
