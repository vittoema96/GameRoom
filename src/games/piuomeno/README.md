# Più o Meno

A turno uno risponde con una percentuale a una domanda che vedono tutti. Gli altri dicono se la risposta vera è di più,
molto di più, di meno o molto di meno.

| Fase | Durata | Note |
|---|---|---|
| Percentuale | 30 s | Sceglie uno solo, con lo slider. Gli altri vedono il numero solo quando conferma |
| Più o meno | 20 s | Si può cambiare idea finché non hanno risposto tutti o scade il tempo |
| Risultato | 10 s | Risposta vera, fonte e chi ha detto cosa |

Ognuno sceglie la percentuale una volta, o fino a 3. L'host cambia turni, durate e distanza di «molto» in lobby.

- Punti di chi sceglie: 500 se indovina, poi a scalare fino a zero a 30 punti di distanza (`PICK_POINTS`, `PICK_RANGE`).
- Punti degli altri: 100 per la direzione giusta, 200 per «molto» se la distanza è almeno 15 (`BET_POINTS`). «Di più» vale
  100 anche se era molto di più. Se chi sceglie indovina il numero esatto, gli altri non prendono niente.
- Le risposte impossibili sono spente: con 90% non si può dire «molto di più».
- Allo scadere vale la posizione dello slider. Se non è mai stato mosso, il turno salta. Chi è scollegato sceglie più tardi.
- Le domande non si ripetono finché non sono finite, nemmeno tra una partita e l'altra nella stessa stanza.
- Le domande sono in `questions.js`, con la fonte e il link di ognuna. Non vanno in `public`: si leggerebbero le risposte.
  Si aggiungono solo percentuali lette in uno studio o in un sondaggio reale, con il paese scritto nella domanda.
