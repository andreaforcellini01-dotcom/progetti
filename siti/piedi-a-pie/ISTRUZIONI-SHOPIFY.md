# Piedi a Piè – come installare il tema su Shopify

File che ti servono (in questa cartella):

- `piedi-a-pie-tema-shopify.zip` → il tema
- `shopify-prodotti-prova.csv` → 14 prodotti di prova con foto, taglie e colori (da cancellare quando inserirete quelli veri)

Conviene farlo da computer: l'app Shopify del telefono non permette di caricare temi.

---

## 1. Carica il tema

1. Pannello Shopify → **Negozio online → Temi**.
2. In basso, nella **Libreria temi**: **Aggiungi tema → Carica file zip** → scegli `piedi-a-pie-tema-shopify.zip`.
3. Quando compare nella libreria: **⋯ → Anteprima** per vederlo, oppure **Pubblica** per renderlo il tema attivo.

## 2. Importa i prodotti di prova (facoltativo, consigliato per provare)

1. **Prodotti → Importa** → scegli `shopify-prodotti-prova.csv` → **Carica e continua** → **Importa prodotti**.
2. Le foto vengono scaricate da internet: possono servire un paio di minuti.

## 3. Crea le collezioni Scarpe / Abbigliamento / Accessori

Servono perché i pulsanti della home portano a `/collections/scarpe`, `/collections/abbigliamento` e `/collections/accessori`.

Per ognuna: **Prodotti → Collezioni → Aggiungi collezione**

- Titolo: `Scarpe` (poi `Abbigliamento`, poi `Accessori`)
- Nel riquadro **Fonti** → **Prodotti** imposta la condizione: **Tipo** · **è uguale a** · `Scarpe` (o `Abbigliamento`, `Accessori`)
- Salva. Con i prodotti di prova devono risultare: Scarpe 5, Abbigliamento 8, Accessori 1.
- Controlla in fondo alla pagina (sezione motori di ricerca) che l'indirizzo finisca con `/collections/scarpe` e non con `scarpe-1`. Se Shopify aveva già creato collezioni con lo stesso nome (vuote, senza condizioni), cancellale prima.

Così ogni nuovo prodotto finisce da solo nella collezione giusta, basta compilare il campo **Tipo**.

## 4. Sistema il menu

**Contenuto → Menu → Menu principale** (nelle versioni vecchie di Shopify: Negozio online → Navigazione): togli Home e Novità e metti queste voci

| Voce | Link |
|---|---|
| Scarpe | Collezioni → Scarpe |
| Abbigliamento | Collezioni → Abbigliamento |
| Accessori | Collezioni → Accessori |
| Chi siamo | `/#chi-siamo` |

Il menu **Footer** (sempre in Contenuto → Menu) compare nella colonna "Assistenza" del piè di pagina: aggiungi lì le informative (resi, privacy, spedizioni).

## 5. Impostazioni da fare in Shopify (non dipendono dal tema)

- **Pagamenti** (Impostazioni → Pagamenti): attiva PayPal; verifica se la banca della titolare offre un circuito compatibile per le carte.
- **Spedizione** (Impostazioni → Spedizione e consegna): crea la tariffa (es. 7,90 €, gratis da 120 €) e attiva il **Ritiro in negozio** per l'indirizzo di Dogana.
- **Informative** (Impostazioni → Informative): resi, privacy, condizioni di vendita, spedizione.
- **Lingua e mercati**: italiano come lingua predefinita; mercati Italia e San Marino.
- Se nel tema cambi la soglia della spedizione gratuita (**Personalizza → Impostazioni del tema → Carrello**), cambiala anche nella tariffa di spedizione: la barra del carrello è solo un'indicazione.

---

## Come si modifica il sito (senza codice)

**Negozio online → Temi → Personalizza**. Ogni blocco della home si cambia da lì:

- **Immagine di apertura**: foto, titolo, testi e pulsanti
- **Categorie**: foto e link delle tre categorie
- **Vetrina prodotti**: quale collezione mostrare e quanti prodotti
- **Servizi**, **Chi siamo**, **Domande frequenti**
- **Orari e contatti**: indirizzo, telefono, email, WhatsApp, orari giorno per giorno ("Aperto ora / Chiuso ora" si aggiorna da solo)
- **Newsletter**: le iscrizioni finiscono in **Clienti**, con il consenso al marketing

In **Impostazioni del tema** trovi: colori, logo/favicon, social (Instagram, Facebook, TikTok, WhatsApp), soglia spedizione gratuita, opzioni delle schede prodotto.

### Consigli sui prodotti

- **Opzioni**: chiamale `Taglia` e `Colore`. I colori diventano pallini colorati: i nomi comuni (Nero, Rosso, Cammello, Nude, Oro, Blu…) vengono riconosciuti da soli; per altri colori puoi impostare il campione in Shopify.
- **Taglie esaurite**: con il magazzino a 0 compaiono barrate e non si possono acquistare.
- **"Ultimi pezzi"**: compare quando restano 2 pezzi o meno (si cambia in Personalizza → pagina prodotto).
- **Etichetta "Nuovo"**: aggiungi il tag `nuovo` al prodotto.
- **Sconto in %**: compare da solo se compili il **prezzo di confronto** (prezzo vecchio).
- **Marca**: se compilate il campo "Fornitore" con le marche, attiva "Mostra marca/fornitore" nelle impostazioni del tema.
- **Foto**: verticali (circa 4:5) rendono meglio. La seconda foto compare al passaggio del mouse.
- Per una **guida taglie** o la **calzata** di un modello: in Personalizza → pagina prodotto c'è il blocco "Riquadro apribile".

## Se qualcosa non va

Fai uno screenshot della pagina e mandamelo, con una riga su cosa ti aspettavi.
