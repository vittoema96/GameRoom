# Al Secondo

Escono 2 o 3 tempi a caso, per esempio 9,5, 13,25 e 15 secondi, uguali per tutti. Il cronometro parte una volta sola e dopo 3 secondi
sparisce: ognuno preme Stop a ogni tempo, in ordine, quando crede che sia passato.

| Fase | Durata | Note |
|---|---|---|
| Cronometro | 5 s per leggere i tempi, poi al massimo una volta e mezza l'ultimo | Finisce prima se hanno finito tutti |
| Risultato | 6,5 s di rivelazione + 8 s | Il cronometro riparte e gli stop di ognuno compaiono quando li aveva fatti |

I round sono 3 in una partita corta, 5 in una media e 8 in una lunga; a mano da 3 a 20. I tempi da indovinare sono 2 nella prima metà dei
round e 3 nella seconda (`stopsIn`). Vanno da 8 a 30 secondi, di quarto in quarto, e tra uno e l'altro c'è almeno un secondo e mezzo; se gli
estremi scelti sono troppo vicini ce ne sono di meno. L'host cambia tutto in lobby, anche per tornare a un tempo solo.

- **Il tempo lo misura il telefono**, da quando il suo cronometro parte a quando il dito tocca il pulsante: la rete non conta. Al
  server arrivano solo i millesimi. Rifiuta i tempi impossibili, cioè più lunghi di quello passato davvero, e quelli sotto i 3 secondi.
  Chi sa programmare può comunque barare: è un gioco tra amici.
- Se il telefono si blocca o si cambia app il cronometro va avanti; se la rete cade il tempo parte appena torna.
- Il primo tocco vale per il primo tempo, il secondo per il secondo e così via: sullo schermo è segnato quale tocca adesso. Non si
  corregge e non si salta: chi ne perde uno preme appena se ne accorge e passa al successivo. Due tocchi in meno di 0,4 s contano come uno.
- Com'è andata si vede solo dopo l'ultimo stop. Chi non preme mai non prende punti in quel round; chi ne fa solo alcuni prende la
  vicinanza di quelli.
- Mentre si gioca non si vede chi ha già finito, perché sarebbe un indizio. Chi finisce vede i suoi tempi e chi manca. Per lo
  stesso motivo niente sullo schermo si muove a ritmo, la musica tace e chi preme Stop sente solo la vibrazione.
- Pomodori e reazioni si lanciano anche mentre si conta: distrarsi fa parte del gioco. Chi sta ancora contando però non vede tornare i
  suoi colpi, che si ricaricano a intervalli regolari e farebbero da orologio.
- I tempi si contano al centesimo. Il posto lo decide l'errore in tutto il round, cioè la somma dei secondi sbagliati, in più o in meno;
  un tempo mai fermato conta per intero. A pari errore il posto è lo stesso.
- Punti per l'ordine: tutti al più vicino, a scalare in parti uguali fino a zero per l'ultimo posto. Punti per la vicinanza: altrettanti,
  divisi tra i tempi del round: ognuno paga tutto al centesimo esatto, metà sbagliando del 10%, zero dal 20% (`TOO_FAR`). In una partita da 5 round sono 700 e 700.
  Una partita intera arriva sempre al massimo a circa 7000 punti.
- Da soli non c'è un ordine: tutti i punti vengono dalla vicinanza.
