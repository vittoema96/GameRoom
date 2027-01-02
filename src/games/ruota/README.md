# O la va o la spacca

Il finale della serata: ognuno mette in gioco i punti già vinti, poi si gira una ruota sola per tutti.

| Fase | Durata | Note |
|---|---|---|
| Puntate | 40 s | Ognuno vede solo i propri punti: la classifica si scopre alla fine. Le puntate sono segrete. Finisce prima se hanno deciso tutti |
| Segnalini | 30 s | Si scoprono le puntate. Chi gioca mette il segnalino |
| Ruota | 12 s di rivelazione + 14 s | Poi si passa da soli alla classifica totale |

- L'host la accende in lobby; quando i giochi si votano si vota anche lei, e si fa solo se la vuole più della metà. Sta sempre per ultima. Se nessuno ha punti, si salta.
- Si punta da 100 punti a un quinto di quelli di chi è in testa, arrotondato a 100: il massimo è uguale per tutti (`limitFor`), e mai più dei
  punti che si hanno. Chi non decide in tempo passa: nessuno rischia punti senza averlo confermato.
- La puntata si moltiplica: con ×2 mille punti diventano duemila, quindi se ne guadagnano mille. Con ×1 non cambia niente.
- Bancarotta: si va a 0 punti totali, qualunque sia la puntata.
- Attorno alla ruota ci sono 40 posti, uno per segnalino. Dove ci si mette non cambia le probabilità. Chi non sceglie finisce in un posto a caso.
- Chi passa guarda e basta: i suoi punti non cambiano.

| Spicchio | Quanti | Probabilità |
|---|---|---|
| ×3 | 3 | 12,5% |
| ×2 | 7 | 29,2% |
| ×1 | 4 | 16,7% |
| ×½ | 4 | 16,7% |
| ×¼ | 2 | 8,3% |
| ×0 | 3 | 12,5% |
| Bancarotta | 1 | 4,2% |

Gli spicchi sono 24, tutti larghi uguale. In media puntare rende il 27% della puntata, ma la bancarotta costa il 4,2% di tutti i punti
che si hanno. Quindi conviene se la puntata è più del 15% circa del proprio totale. Il massimo è almeno il 20% circa, quindi puntarlo conviene a tutti, dopo un gioco come dopo sei.

Gli spicchi e le probabilità stanno in `wheel.js`, il movimento in `public/games/ruota/spin.js`. Dove si ferma la ruota si decide solo quando
parte, e prima non arriva a nessun telefono.
