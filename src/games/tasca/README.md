# Mani in Tasca

Gran Finale: i punti passano di mano, e la somma di tutti non cambia mai. Da 3 giocatori. Due volte:

| Fase | Durata | Note |
|---|---|---|
| Notte | 30 s | In segreto si sceglie chi derubare, o si resta di guardia. Finisce prima se hanno deciso tutti |
| Alba | fino a 26 s | Si scoprono le case visitate una alla volta, l'ultima è la più affollata. Poi quanto ha preso o perso ognuno, mai i totali |

- Il bottino di una casa è al massimo un quinto dei punti di chi è in testa all'inizio (`limitFor`), e mai più di quello che c'è.
- Chi è fuori a rubare lascia la casa vuota. In più ladri il bottino si divide.
- Se la vittima è di guardia sono i ladri a pagarle la stessa cifra, divisa tra loro. Chi ha meno paga quello che ha.
- Prima si pagano le multe e poi si contano i furti, quindi nessuno va sotto zero.
- Chi non sceglie, o non è in linea, resta di guardia. Chi non ha punti può rubare ma non si può derubare.
- All'alba ogni casa visitata è una scena (`public/games/tasca/art.js` ha i disegni): prima solo sagome al buio, poi si vede chi erano i ladri, se il padrone era in casa e quanto prende o perde ognuno (`shares`). Sullo schermo comune, con più di 4 case o di 8 punteggi cambiati, alla fine le scene lasciano il posto al riepilogo.
