# Mente Alveare

Esce una domanda senza risposta giusta, come «Il nome tipico di un ex stronzo». Non si risponde quello che si pensa, ma quello che
scriveranno gli altri: fanno punti i due gruppi più numerosi.

| Fase | Durata | Note |
|---|---|---|
| Risposte | 25 s | Massimo 24 caratteri. Dopo 3 lettere si suggeriscono le risposte previste. Finisce prima se hanno confermato tutti |
| Alveare | 6,5 s di rivelazione + 12 s | Escono i Fuchi, si scoprono gli altri gruppi e per ultimo l'alveare. Poi l'host può unire due risposte uguali |

Le domande sono 5 in una partita corta, 8 in una media e 12 in una lunga; a mano da 3 a 25. L'host cambia numero e durate in lobby.

- Con 8 domande, 800 punti a ognuno del gruppo più numeroso e 400 a ognuno del secondo, se sono almeno in due (`worth`). A pari merito i punti
  sono gli stessi per tutti i gruppi a pari.
  Uno da solo non è un gruppo: se le risposte sono tutte diverse non succede niente.
- **Fuco:** chi resta da solo, o non risponde, mentre gli altri fanno un alveare. La sua prossima vincita vale la metà, poi torna come gli altri. I Fuchi
  possono essere più d'uno, e lo si resta finché non si fanno punti.
- **Risposte uguali:** `answers.js` mette insieme singolari e plurali, articoli, errori di battitura, sinonimi e risposte più lunghe («gelato al
  cioccolato»). Nel dubbio le lascia separate, perché l'host può unirle ma non dividerle. Non usa il confronto di Bugiardo, per cui «pesce» e
  «pesca» sono uguali.
- **L'host unisce** due gruppi dopo la rivelazione, toccandoli. Punti e Fuchi si ricalcolano, tutti hanno di nuovo il tempo di guardare, e si può annullare.
- Esce sempre quella che i presenti hanno visto meno volte, anche in altre stanze: vedi «Domande già viste» nel README principale.
- Le domande sono in `questions.js`, con le risposte previste dalla più probabile. Ai telefoni arrivano in ordine alfabetico.
- Per aggiungerne: una parola basta per rispondere, e vengono in mente 2 o 3 risposte forti. «Il giorno peggiore della settimana» non va: lo
  sanno tutti. Le risposte previste si vedono nei suggerimenti, quindi niente insulti a gruppi di persone.
