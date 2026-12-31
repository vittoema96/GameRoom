# Bugiardo

Si vede una frase vera e assurda con una parola mancante. Tutti la completano con una bugia, poi cercano la verità tra le
risposte di tutti.

| Fase | Durata | Note |
|---|---|---|
| Bugie | 60 s | Massimo 30 caratteri. Finisce prima se hanno confermato tutti |
| Scelta | 30 s, 45 da 8 persone in su | Tutte le risposte mescolate. Si può cambiare idea finché non hanno scelto tutti |
| Rivelazione | 6 s per bugia, 12 s per la verità | La lista resta tutta a vista. Si illumina una bugia creduta alla volta (se sono più di 6, prima tutte insieme quelle scelte da una persona sola), poi la verità con la fonte e gli autori delle altre |

Le frasi sono 4 in una partita corta, 6 in una media e 9 in una lunga; a mano da 3 a 15. L'host cambia numero e durate in lobby.

- Con 7 frasi, 600 punti a chi trova la verità, 250 a chi ha scritto una bugia per ogni persona che ci casca, fino a 2 persone (`MAX_FOOLED`).
  Con più frasi ognuna vale meno (`stakesFor`): una partita intera arriva sempre al massimo a circa 7000 punti.
- Chi scrive la verità viene avvisato e ne scrive un'altra; poi gioca come tutti. Vale come verità anche una risposta quasi
  uguale, come «ragno» per «un ragno morto»: il confronto è in `answers.js`.
- La stessa bugia scritta da più persone compare una volta sola e dà punti pieni a ognuna.
- La propria bugia si vede ma non si può scegliere.
- Le risposte sono almeno 5: se mancano si aggiungono bugie di riserva, che non danno punti a nessuno.
- Allo scadere vale quello che si stava scrivendo. Se è la verità, o non c'è niente, quel giocatore non ha bugie in lista.
- Esce sempre quella che i presenti hanno visto meno volte, anche in altre stanze: vedi «Domande già viste» nel README principale.
- Le frasi sono in `facts.js`, con la fonte e il link di ognuna. Non vanno in `public`: si leggerebbero le risposte. Si
  aggiungono solo cose vere, e ogni dettaglio della frase deve stare nella pagina citata.
