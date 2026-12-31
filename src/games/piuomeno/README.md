# Più o Meno

A turno uno risponde con una percentuale a una domanda che vedono tutti. Gli altri dicono se la risposta vera è di più,
molto di più, di meno o molto di meno.

| Fase | Durata | Note |
|---|---|---|
| Percentuale | 30 s | Sceglie uno solo, con lo slider. Gli altri vedono il numero solo quando conferma |
| Più o meno | 20 s | Sul metro si vedono la percentuale detta e le zone di «molto». Si può cambiare idea finché non hanno risposto tutti o scade il tempo |
| Risultato | 16 s | La lancetta corre, esita da una parte e dall'altra di quello che è stato detto e dopo 7 s si ferma sulla risposta vera; poi chi ha detto cosa |

Le domande sono sempre un multiplo dei giocatori: in ogni giro scelgono tutti una volta. Fino a 5 giocatori i turni a testa sono 1 in una
partita corta, 2 in una media e 3 in una lunga; da 6 sono 1, 1 e 2. A mano da 1 a 5. L'host cambia turni, durate e distanza di «molto» in lobby.

- Punti di chi sceglie: 2200 se indovina, poi a scalare fino a zero a 30 punti di distanza (`PICK_POOL`, `PICK_RANGE`).
- Punti degli altri: di più per «molto», se la distanza è almeno 15, che per la direzione giusta. In tutta la partita si arriva a
  circa 4800 (`BET_POOL`), divisi tra i turni degli altri: con un turno a testa, in 5 sono 600 e 1200, in 9 300 e 600.
- Con più turni a testa ognuno vale meno: una partita intera arriva sempre al massimo a circa 7000 punti.
- «Di più» vale uguale anche se era molto di più. Se chi sceglie indovina il numero esatto, gli altri non prendono niente.
- Le risposte impossibili sono spente: con 90% non si può dire «molto di più».
- Allo scadere vale la posizione dello slider. Se non è mai stato mosso, il turno salta. Chi è scollegato sceglie più tardi.
- Esce sempre quella che i presenti hanno visto meno volte, anche in altre stanze: vedi «Domande già viste» nel README principale.
- Le domande sono in `questions.js`, con la fonte e il link di ognuna. Non vanno in `public`: si leggerebbero le risposte.
  Si aggiungono solo percentuali lette in uno studio o in un sondaggio reale, con il paese scritto nella domanda.
