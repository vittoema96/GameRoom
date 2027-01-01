# Stime

Esce una domanda che ha per risposta un numero. Tutti scrivono la loro stima, in segreto e nello stesso momento.

| Fase | Durata | Note |
|---|---|---|
| Stima | 40 s | Finisce prima se hanno confermato tutti |
| Risultato | 8 s di barra + 12 s | La lancetta corre tra le stime, esita e oscilla fino alla risposta, poi si vedono ordine, punti e fonte |

Le domande sono 5 in una partita corta, 9 in una media e 14 in una lunga; a mano da 3 a 25. L'host cambia numero e durate in lobby.

- I punti qui sotto sono quelli con 7 domande; con 9 sono 390 e 390.
- Punti per l'ordine: 500 a chi è più vicino, a scalare in parti uguali fino a zero per l'ultimo posto.
- Punti per la distanza: 500 se la stima è esatta, 250 se si sbaglia della metà della risposta, zero dal doppio in su
  (`stakeFor`). Si sommano a quelli per l'ordine.
- Da soli non c'è un ordine: tutti i punti vengono dalla vicinanza.
- Con più domande ognuna vale meno: una partita intera arriva sempre al massimo a circa 7000 punti.
- La distanza è la differenza dalla risposta: con 300 di risposta, 30 è più vicino di 1300. A pari distanza il posto è lo stesso.
- Allo scadere vale il numero che si stava scrivendo. Senza numero, niente punti.
- Esce sempre quella che i presenti hanno visto meno volte, anche in altre stanze: vedi «Domande già viste» nel README principale.
- Le domande sono in `questions.js`, con la fonte e il link di ognuna. Non vanno in `public`: si leggerebbero le risposte. Si
  aggiungono solo numeri letti nella pagina citata, interi e da 10 in su. Niente «in che anno»: in proporzione, tutti gli anni sono vicini.
- Nella barra le distanze sono in scala: più una caramella è vicina alla lancetta, più punti prende. Le stime oltre il bordo sono
  tratteggiate. La scala di partenza dipende solo dalle stime, per non svelare la risposta. Il percorso è in
  `public/games/stime/reveal.js`.
