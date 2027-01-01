# Sperduti

Tutti si ritrovano nello stesso posto del mondo, dentro Street View. Ci si guarda intorno, si cammina e si punta sulla mappa dove si crede di essere.

| Fase | Durata | Note |
|---|---|---|
| Posto | 75 s | Finisce prima se hanno confermato tutti. Compresi i 2-3 s che servono a Google per la foto |
| Risultato | 6,5 s di mappa + 12 s | Cadono le puntine dalla più lontana, si scopre il posto, partono le linee. Se qualcuno è arrivato entro 200 km, per altri 3,5 s la mappa si stringe sul posto e sui più vicini, con le distanze (`closest` in `geo.js`). Poi chilometri e punti |

I posti sono 3 in una partita corta, 5 in una media e 8 in una lunga; a mano da 1 a 15. L'host cambia numero e durate in lobby.

- Punti per l'ordine: con 5 posti 700 a chi è più vicino, a scalare in parti uguali fino a zero per l'ultimo. A pari distanza il posto è lo stesso.
- Punti per la distanza, con 5 posti: `700 · e^(-km/2000)`, cioè 670 a 100 km, 550 a 500, 260 a 2000, 60 a 5000 (`closePoints`).
- Da soli non c'è un ordine: tutti i punti vengono dalla vicinanza.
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

## Come si scelgono i posti

Ogni volta sono nuovi: non c'è un elenco di foto, si cercano durante la presentazione e mentre si gioca (`errand` in `game.js`, `spots.js`).

Un posto è giocabile se c'è qualcosa da leggere: insegne, cartelli, targhe. Le mappe della community di GeoGuessr, e strumenti come
[Vali](https://github.com/slashP/Vali), filtrano le foto per quanti edifici e strade hanno attorno. Qui è lo stesso, contando negozi, locali e uffici.

1. Si decide una categoria per posto. Ogni cinque posti escono una città famosa, un monumento, due cittadine e uno tra quartiere popolare, Nord e natura, in
   ordine a caso. Nessuna regola su paesi e continenti, e la categoria non si dice mai mentre si cerca: sarebbero indizi.
2. Si sceglie un posto di quella categoria, mai lo stesso due volte in una partita, poi una sua zona da 55 m con abbastanza luoghi attorno (`zones.js`), poi un
   punto a caso lì dentro. Per i monumenti basta stare entro 250 m: l'indizio è il monumento.
3. Si chiede a Google la foto ufficiale più vicina, entro 45 m. Si scartano gli interni, le foto sfocate dei primi anni, quelle dove non si può camminare e
   quelle con il nome di una via sull'asfalto, lì o un passo più in là. Poi si ricomincia dal punto 2, finché una va bene.

| Categoria | Posti | Zone | Luoghi attorno | Tentativi |
|---|---|---|---|---|
| `citta` Città famose | 148 | 34.000 | 12 entro 60 m | 12 |
| `cittadine` Cittadine e città qualsiasi, in 97 paesi | 1.800 | 41.000 | 8 entro 60 m | 9 |
| `quartieri` Quartieri popolari, favelas, township | 96 | 5.600 | 6 entro 60 m | 7 |
| `nord` Cittadine del Nord | 70 | 2.900 | 5 entro 60 m | 4 |
| `natura` Parchi, montagne, deserti, isole | 984 | 16.000 | 5 entro 150 m: un paesino, un rifugio | 4 |
| `monumenti` Monumenti famosi | 172 | tutto attorno | | 2 |

Le zone vengono dai 99 milioni di luoghi di [Overture Maps](https://docs.overturemaps.org/guides/places/); i nomi delle cittadine da
[GeoNames](https://www.geonames.org) (CC BY 4.0), quelli di montagne e isole da Natural Earth.

La ricerca è quella che usa la mappa di Google nelle pagine web: niente chiave, ma non è documentata e può cambiare. La fa il server e riceve solo delle
coordinate. Se Google non risponde 4 volte in una partita, i posti che mancano escono da `spare.js`: 2.500 foto già trovate con la stessa ricerca.

Il nome delle vie lo disegna Google e nel riquadro non si può spegnere: si può solo con la Maps JavaScript API (`showRoadLabels: false`), che vuole una chiave e
un account di fatturazione. Per questo alcuni posti famosissimi non escono mai (Times Square, Fontana di Trevi): lì ogni foto ha la sua via. Camminando a lungo un
nome può comparire lo stesso.
