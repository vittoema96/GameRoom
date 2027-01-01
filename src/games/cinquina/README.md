# Cinquina

Il gioco della parola di cinque lettere: tutti cercano la stessa, ognuno sul suo telefono, con sei tentativi.

| Fase | Durata | Note |
|---|---|---|
| Parola | al massimo 180 s | Finisce prima se hanno finito tutti. Chi ha finito guarda i colori degli altri, senza le lettere |
| Risultato | 3,5 s di rivelazione + 12 s | La parola, i tentativi di tutti e da dove vengono i punti |

Le parole sono 2 in una partita corta, 3 in una media e 5 in una lunga; a mano da 1 a 10. L'host cambia numero e durate in lobby.

- **Colori:** casella verde piena se la lettera è al posto giusto, tondo giallo se c'è ma in un altro posto, grigia se non c'è. Una doppia è
  segnata due volte solo se è doppia anche nella parola.
- **Punti:** 7000 divisi tra le parole (`stakeFor`), e per ogni parola (`SHARES`):
  - 40% per le lettere scoperte con tutti i tentativi insieme, anche senza trovare la parola: una verde vale un quinto, una gialla la metà;
  - 30% per i tentativi, solo a chi la trova: tutti fino al secondo, poi si scende fino a un quinto col sesto;
  - 30% per l'ordine d'arrivo, solo a chi la trova. Da soli conta il tempo avanzato.
- Un tentativo che non è nel vocabolario, o già fatto, non si consuma.
- La parola e il suo codice non arrivano ai telefoni prima della fine: il confronto lo fa il server, e `knows` trattiene il codice.
- Esce sempre la parola che i presenti hanno visto meno volte, anche in altre stanze: vedi «Domande già viste» nel README principale.
- `words.js` sono le parole da indovinare, scelte a mano: conosciute da tutti, al singolare, senza verbi coniugati, accenti o lettere
  straniere. Per aggiungerne o toglierne basta cambiare l'elenco.
- `dictionary.js` sono le altre parole accettate, senza accenti, di [paroleitaliane](https://github.com/napolux/paroleitaliane), licenza MIT.
  L'elenco è largo apposta: meglio una parola strana in più che un rifiuto ingiusto.
