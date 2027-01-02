# Stime

Esce una domanda che ha per risposta un numero. Tutti scrivono la loro stima, in segreto e nello stesso momento.

| Fase | Durata | Note |
|---|---|---|
| Stima | 40 s | Finisce prima se hanno confermato tutti |
| Risultato | 8 s di barra + 12 s | La lancetta corre tra le stime, esita e oscilla fino alla risposta, poi si vedono ordine, punti e fonte |

Le domande sono 5 in una partita corta, 8 in una media e 12 in una lunga; a mano da 3 a 25. L'host cambia numero e durate in lobby.

- Con 8 domande, punti per il podio: 400 a chi è più vicino, 200 al secondo, 100 al terzo. L'ultimo non ci sta mai.
- Punti per la vicinanza: 400 se la stima è esatta, 200 se si sbaglia di un quarto della risposta, zero dalla metà in su (`TOO_FAR`).
- Da soli non c'è il podio: i punti vengono tutti dalla vicinanza.
- Con più domande ognuna vale meno (`stakeFor`).
- La distanza è la differenza dalla risposta: con 300 di risposta, 30 è più vicino di 1300. A pari distanza il posto è lo stesso.
- Allo scadere vale il numero che si stava scrivendo. Senza numero, niente punti.
- Esce sempre quella che i presenti hanno visto meno volte, anche in altre stanze: vedi «Domande già viste» nel README principale.
- Le domande sono in `questions.js`, con la fonte e il link di ognuna. Non vanno in `public`: si leggerebbero le risposte. Si
  aggiungono solo numeri letti nella pagina citata, interi e da 10 in su. Niente «in che anno»: in proporzione, tutti gli anni sono vicini.
- Nella barra le distanze sono in scala: più una caramella è vicina alla lancetta, più punti prende. Le stime oltre il bordo sono
  tratteggiate. La scala di partenza dipende solo dalle stime, per non svelare la risposta. Il percorso è in
  `public/games/stime/reveal.js`.
