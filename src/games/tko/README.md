# T-KO, il torneo tra magliette

Ognuno disegna e scrive slogan, poi abbina un disegno e uno slogan altrui su una maglietta. Le magliette si affrontano 1
contro 1 a colpi di voti.

Una partita media ha due round, ognuno con i suoi disegni, i suoi slogan, il suo torneo e i suoi vincitori. Nel primo si fanno 3
disegni a testa, nel secondo 1. In ogni round:

| Fase | Durata | Note |
|---|---|---|
| Disegni | 90 s l'uno | Si passa al successivo quando confermano tutti o scade il tempo |
| Slogan | 60 s | Quanti se ne vogliono, massimo 60 caratteri l'uno. Il tempo scorre sempre tutto |
| Abbinamento | 60 s | Una maglietta a testa, da 3 disegni e almeno 3 slogan altrui |
| Sguardo | 4 s | Le due magliette sul ring, prima di poter votare |
| Voto | 20 s | Chi vince resta sul ring e affronta la maglietta successiva |

Dopo i disegni, dopo gli slogan, dopo la composizione e tra i due round c'è una pausa di 20 s: ognuno preme "Pronto", e si
riparte quando lo sono tutti i collegati o allo scadere. Tra i due round si aggiungono 7 s per scoprire i vincitori.
Tra un disegno e l'altro, e tra un incontro e l'altro, si prosegue da soli.

| Durata | Round | Disegni a testa | Magliette a testa |
|---|---|---|---|
| Corta | 1, senza finale | 3 | 1 |
| Media | 2 | 3 + 1 | 1 |
| Lunga | 2 | 3 + 2 | 1 |

L'host cambia numeri e durate in lobby ("Impostazioni"), dove vede anche la durata massima stimata; i default, i passi e
i limiti sono in `game.js`. Durante sguardo e risultato non c'è un conto alla rovescia: c'è solo per il voto.

- Il colore del foglio diventa quello della maglietta.
- Il pulsante "Idea" pesca da `public/games/tko/suggerimenti.txt`, una riga per suggerimento: basta modificare quel file.
- Gli slogan scritti si distribuiscono tutti, in parti uguali e almeno 3 a testa: quelli che mancano arrivano dall'archivio, poi li
  aggiunge il gioco.
- I disegni tra cui scegliere sono 3, più uno dell'archivio se ce n'è per tutti. Se quelli nuovi non bastano, come nel secondo round, si aggiungono i disegni
  dei giocatori rimasti fuori dalle magliette del primo, poi quelli dell'archivio, poi quelli del gioco.
- Nessuno riceve i propri pezzi, e ogni pezzo va a un solo giocatore.
- Allo scadere del tempo vale la bozza salvata. Un foglio vuoto diventa un disegno del gioco. Nessuno è obbligato a
  scrivere. I pezzi del gioco sono firmati "T-KO" e stanno in `content.js`.
- Votano tutti, anche sulla propria maglietta.
- In parità decide la monetina. Se una maglietta non prende nemmeno un voto è T-KO.
- Torneo: A contro B, poi la vincitrice contro C, poi contro D, in ordine casuale. Alla fine di ogni round ci sono due
  titoli: l'ultima rimasta sul ring e la serie di vittorie più lunga. Se una maglietta li prende entrambi è una doppietta.
  A pari serie il secondo titolo va a chi non è l'ultima rimasta, poi a chi ha più voti.
- Finale, con due round: 4 magliette, le due premiate di ognuno. Dopo una doppietta passa anche la prima delle altre in
  classifica. Le semifinali incrociano i round, poi c'è la finale. I voti decidono solo chi vince: la campionessa dà 600 punti a chi
  l'ha composta.
- Punti dei giocatori: a fine round ogni maglietta vale 1700 per chi l'ha composta, 850 per chi ha disegnato e 850 per chi ha
  scritto lo slogan, in proporzione ai voti che ha preso in media nei suoi incontri. Con metà dei voti sono 850, 430 e 430. Non
  conta quanti incontri ha fatto: quello lo premiano i titoli, 300 l'uno a chi l'ha composta.
- Con un round solo tutto vale il doppio, con più magliette a testa ognuna vale meno: una partita intera arriva sempre al massimo a
  circa 7000 punti. Le costanti sono in cima a `game.js`.
- Dopo ogni voto si scopre chi ha votato cosa, un nome alla volta. L'ultimo si fa attendere, poi arrivano verdetto e
  autori. I tempi sono le costanti `LOOK_MS`, `REVEAL_MS`, `SUSPENSE_MS`, `VERDICT_MS` e `PODIUM_MS` in `game.js`.

## Archivio

Ogni telefono conserva in `localStorage` i disegni e gli slogan delle magliette che hanno vinto almeno uno scontro, anche quelli degli altri, e
li porta nelle partite dopo. Così i pezzi passano da un gruppo di amici all'altro solo attraverso chi gioca con entrambi. Un pezzo
tornato dall'archivio si salva sui telefoni nuovi solo se vince di nuovo.

- A inizio partita ogni telefono manda il catalogo: chi ha fatto cosa, senza i tratti. Finiti i disegni di un round la stanza sceglie i pezzi
  tornati meno volte e chiede i tratti a chi li ha (`lend`), che arrivano durante la pausa e gli slogan. Se non arrivano si gioca senza.
- Nessuno riceve i suoi pezzi, nemmeno vecchi: li si riconosce dall'id del telefono o dal nome. Non danno punti a nessuno.
- Alla scoperta degli autori si legge «Disegno d'archivio» o «Slogan d'archivio», con il nome che l'autore aveva quella volta.
- Dal menu ognuno può tenere i suoi pezzi fuori: non si salvano e, se è in partita, non escono. Quelli già sui telefoni degli altri
  restano lì, e senza di lui possono ancora uscire.
- I pezzi dei bot e del gioco non si salvano. Un telefono tiene al massimo 100 disegni e 1000 slogan, poi butta i più vecchi.
- La stanza si fida del nome che le manda un telefono: chi lo manomette può attribuire un disegno a un altro.
