# Sfumature

Ispirato a Hues and Cues. Ognuno sceglie in segreto un colore e lo descrive con una parola; gli altri lo cercano su una tavolozza di 480
colori. Chi ha dato l'indizio vede dove sono finiti, ne scrive un altro, e si punta di nuovo.

| Fase | Durata | Note |
|---|---|---|
| Primo indizio | 60 s | Tutti insieme: un colore tra quattro e una parola sola, massimo 20 caratteri |
| Prima puntina | 25 s | Un colore alla volta. Tutti insieme e in segreto, anche sulla stessa casella; le vede solo chi ha dato l'indizio |
| Secondo indizio | 20 s | Una o due parole, massimo 30 caratteri. Se non la scrive si punta lo stesso |
| Seconda puntina | 15 s | Parte dalla prima: chi non la sposta la lascia lì |
| Risultato | 4,5 s di rivelazione + 6 s | La tavolozza si spegne dai colori più lontani, finché resta quello giusto |

| Durata | Colori a testa | Indizi per colore |
|---|---|---|
| Corta | 1 | 1 |
| Media | 1 | 2 |
| Lunga | 2 | 2, da 8 giocatori 1 |

Si gioca da 2 in su. Chi non sceglie o non scrive niente di valido salta il suo turno; a tempo scaduto vale la bozza, e se le
parole sono troppe si tengono le prime.

- **Parole vietate:** i nomi dei colori comuni, con plurali e diminutivi, e «chiaro» e «scuro» (`cues.js`). Gli altri nomi valgono, come lavanda o petrolio.
- **Tavolozza:** `public/games/sfumature/palette.js`, la stessa per il server e i telefoni. Ogni riga è
  una tinta, dal chiaro allo scuro, e le 30 righe fanno il giro completo a passi uguali per l'occhio. Non ci sono grigi né beige: spezzavano la
  scala. Non è la tavolozza del gioco originale. Non si pescano i colori delle colonne ai bordi, dove le tinte si confondono.
- **Vicinanza:** non si contano le caselle ma quanto due colori si somigliano (distanza in OKLab). Così il rosso in alto e il rosa in fondo sono
  vicini come si vede, e tra due quasi neri non c'è differenza. Da `TOO_FAR` in poi è zero; una casella di fianco vale circa l'80%.
- **Punti di chi cerca:** 6800 in tutta la partita divisi tra le puntine, metà per la vicinanza (al quadrato: a metà strada vale un quarto) e metà per quanti se ne battono. In due conta solo la vicinanza.
- **Punti di chi dà l'indizio:** 2400 in tutta la partita, per la vicinanza media di chi ha puntato.
- Con la casella sempre esatta si arriverebbe a circa 9200 punti, in pochi come in tanti, ma non ci riesce nessuno: in una simulazione il massimo è sui 7000,
  come negli altri giochi, e la media sui 4200.
- **Limiti:** ogni schermo mostra i colori un po' a modo suo, soprattutto con True Tone o la luce notturna, e chi è daltonico è svantaggiato.
- I bot descrivono il colore più simile a uno dell'elenco in `cues.js`, e puntano a caso nei dintorni.
