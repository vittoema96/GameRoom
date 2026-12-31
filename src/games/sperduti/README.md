# Sperduti

Tutti si ritrovano nello stesso posto del mondo, dentro Street View. Ci si guarda intorno, si cammina e si punta sulla mappa dove si crede di essere.

| Fase | Durata | Note |
|---|---|---|
| Posto | 75 s | Finisce prima se hanno confermato tutti. Compresi i 2-3 s che servono a Google per la foto |
| Risultato | 6,5 s di mappa + 12 s | Cadono le puntine dalla più lontana, si scopre il posto, partono le linee. Poi chilometri e punti |

I posti sono 3 in una partita corta, 5 in una media e 8 in una lunga; a mano da 1 a 15. L'host cambia numero e durate in lobby.

- Punti per l'ordine: con 5 posti 700 a chi è più vicino, a scalare in parti uguali fino a zero per l'ultimo. A pari distanza il posto è lo stesso.
- Punti per la distanza, con 5 posti: `700 · e^(-km/2000)`, cioè 670 a 100 km, 550 a 500, 260 a 2000, 60 a 5000 (`closePoints`).
- Una partita intera arriva sempre al massimo a circa 7000 punti, con qualsiasi numero di posti (`stakeFor`).
- Allo scadere vale dove si era puntato, anche senza conferma. Chi non ha toccato la mappa non prende punti.
- Le coordinate arrivano al telefono, perché servono a Street View: da un computer, chi sa cercarle può barare. Il nome del posto invece arriva solo col risultato.

## Street View

È il riquadro di «Incorpora una mappa» di Google Maps: niente chiave né account, ma l'indirizzo (in `public/games/sperduti/sperduti.js`) non è
documentato e può cambiare. Il ripiego è la Maps Embed API ufficiale, gratis ma con una chiave e un account di fatturazione. La striscia con la via e la
città esce dal riquadro in alto; logo e crediti di Google restano visibili. Camminare non si può disattivare, e nemmeno togliere le scritte sull'asfalto.

## Mappa

`public/games/sperduti/map.js`: MapLibre GL 5 in `public/vendor`, nella versione per le pagine con una CSP, e le tile di OpenFreeMap: gratis e senza chiave, ma
senza garanzie. I crediti in basso a sinistra sono obbligatori. In `public/_headers` sono aperti solo `www.google.com` per il riquadro e
`tiles.openfreemap.org` per la mappa.

## Come si pescano i posti

Ogni volta sono nuovi, e si cercano durante la presentazione e mentre si gioca (`errand` in `game.js`, `spots.js`):

1. Si decide un paese per posto: mai due volte lo stesso, e mai lo stesso continente due volte di fila. I paesi con più centri abitati escono più spesso.
2. Si prende un centro abitato a caso, metà delle volte da almeno 100.000 abitanti, e un punto lì vicino, a non più di 3 km dal centro.
3. Si chiede a Google la foto ufficiale più vicina, entro 800 m. Si scartano gli interni, le foto sfocate dei primi anni e le strade isolate, senza incroci
   vicino. In media bastano 2-3 tentativi, circa mezzo secondo.

La ricerca è quella che usa la mappa di Google nelle pagine web: niente chiave, ma non è documentata e può cambiare. La fa il server e riceve solo delle
coordinate. L'alternativa ufficiale è la Street View Static API (metadata), con una chiave e un account di fatturazione. Se Google non risponde 4 volte in una partita, i posti che
mancano escono dai 44 di riserva, scelti a mano: le partite funzionano lo stesso.

I centri abitati sono in `towns.js`: 5.939, in 102 paesi in cui Street View c'è quasi ovunque. Dati di [GeoNames](https://www.geonames.org), licenza CC BY 4.0.

## Aggiungere un posto di riserva

In `places.js`, sempre in coda. Aprilo prima in Street View, nel riquadro incorporato e non su Google Maps: a volte lì esce la foto di un utente, magari dentro un
negozio. Servono un centro abitato, l'aperto e almeno un indizio (scritte, targhe, architettura, piante). Pochi posti per paese.
