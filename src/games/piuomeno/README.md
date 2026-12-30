# Più o Meno

A turno uno risponde con una percentuale a una domanda che vedono tutti. Gli altri dicono se la risposta vera è di più,
molto di più, di meno o molto di meno.

| Fase | Durata | Note |
|---|---|---|
| Percentuale | 30 s | Sceglie uno solo, con lo slider. Gli altri vedono il numero solo quando conferma |
| Più o meno | 20 s | Sul metro si vedono la percentuale detta e le zone di «molto». Si può cambiare idea finché non hanno risposto tutti o scade il tempo |
| Risultato | 14 s | Il metro oscilla per 5 s e si ferma sulla risposta vera, poi chi ha detto cosa |

Ognuno sceglie la percentuale una volta, o fino a 3. L'host cambia turni, durate e distanza di «molto» in lobby.

- Punti di chi sceglie: 2200 se indovina, poi a scalare fino a zero a 30 punti di distanza (`PICK_POOL`, `PICK_RANGE`).
- Punti degli altri: di più per «molto», se la distanza è almeno 15, che per la direzione giusta. In tutta la partita si arriva a
  circa 4800 (`BET_POOL`), divisi tra i turni degli altri: in 5 sono 600 e 1200 a turno, in 9 300 e 600.
- Con più turni a testa ognuno vale meno: una partita intera arriva sempre al massimo a circa 7000 punti.
- «Di più» vale uguale anche se era molto di più. Se chi sceglie indovina il numero esatto, gli altri non prendono niente.
- Le risposte impossibili sono spente: con 90% non si può dire «molto di più».
- Allo scadere vale la posizione dello slider. Se non è mai stato mosso, il turno salta. Chi è scollegato sceglie più tardi.
- Le domande non si ripetono finché non sono finite, nemmeno tra una partita e l'altra nella stessa stanza.
- Le domande sono in `questions.js`, con la fonte e il link di ognuna. Non vanno in `public`: si leggerebbero le risposte.
  Si aggiungono solo percentuali lette in uno studio o in un sondaggio reale, con il paese scritto nella domanda.
