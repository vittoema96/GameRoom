# Al Secondo

Escono dei secondi a caso, per esempio 17, uguali per tutti. Parte un cronometro, che dopo 3 secondi sparisce: ognuno preme Stop
quando crede che il tempo sia passato.

| Fase | Durata | Note |
|---|---|---|
| Cronometro | 5 s per leggere il tempo, poi al massimo una volta e mezza il tempo richiesto | Finisce prima se si sono fermati tutti |
| Risultato | 6,5 s di rivelazione + 8 s | Il cronometro riparte e ognuno compare dove si era fermato |

I round sono 3 in una partita corta, 5 in una media e 8 in una lunga; a mano da 3 a 20. I secondi vanno da 8 a 30, e non si ripetono
finché ce ne sono altri. L'host cambia tutto in lobby.

- **Il tempo lo misura il telefono**, da quando il suo cronometro parte a quando il dito tocca il pulsante: la rete non conta. Al
  server arrivano solo i millesimi. Rifiuta i tempi impossibili, cioè più lunghi di quello passato davvero, e quelli sotto i 3 secondi.
  Chi sa programmare può comunque barare: è un gioco tra amici.
- Se il telefono si blocca o si cambia app il cronometro va avanti; se la rete cade il tempo parte appena torna.
- Si preme una volta sola, senza ripensarci. Chi non preme non prende punti in quel round.
- Mentre si gioca non si vede chi si è già fermato, perché sarebbe un indizio. Chi si ferma vede il suo tempo e chi manca. Per lo
  stesso motivo niente sullo schermo si muove a ritmo, la musica tace e chi preme Stop sente solo la vibrazione.
- Pomodori e reazioni si lanciano anche mentre si conta: distrarsi fa parte del gioco. Chi sta ancora contando però non vede tornare i
  suoi colpi, che si ricaricano a intervalli regolari e farebbero da orologio.
- I tempi si contano al centesimo; a pari distanza il posto è lo stesso.
- Punti per l'ordine: tutti al più vicino, a scalare in parti uguali fino a zero per l'ultimo posto. Punti per la vicinanza: altrettanti
  al centesimo esatto, metà sbagliando del 10% del tempo richiesto, zero dal 20% (`TOO_FAR`). In una partita da 5 round sono 700 e 700.
  Una partita intera arriva sempre al massimo a circa 7000 punti.
- Da soli non c'è un ordine: tutti i punti vengono dalla vicinanza.
