# Impostore

Tutti sanno la parola segreta tranne gli impostori, che hanno solo un indizio. A turno si scrive una parola collegata, poi si
vota chi è l'impostore. Le regole comuni a Falso d'Autore stanno in `base.js`.

| Fase | Durata | Note |
|---|---|---|
| Parola | 20 s | Ognuno scopre la sua. Finisce prima se hanno visto tutti |
| Turni | 30 s l'uno, 20 da 12 giocatori | Una parola sola, mai già detta, massimo 20 caratteri. Allo scadere vale quello che si stava scrivendo |
| Voto | 60 s | In segreto. Finisce prima se hanno votato tutti |
| Spareggio | 20 s | Solo tra chi è a pari merito. Se è ancora pari decide la monetina |
| Verdetto | 9 s | I voti, chi esce e se era un impostore |
| Ultima occasione | 20 s | L'impostore scoperto prova a indovinare la parola. L'esito si vede solo alla fine |
| Risultato | 15 s | |

Dopo il verdetto, se la parola non è decisa, si fa un altro giro e si rivota. Le parole sono 1 in una partita
corta, 2 in una media e 3 in una lunga; da 12 giocatori 1, 1 e 2, perché ognuna dura molto di più. L'host può sceglierne da 1 a 10.

- **Impostori:** 1 fino a 6 giocatori, 2 da 7, 3 da 12, 4 da 17. Sono sempre meno degli innocenti e non si conoscono.
- **Giri prima del primo voto:** 2 fino a 6 giocatori, 1 da 7. L'host cambia numeri e durate in lobby.
- **Vincono gli innocenti** quando hanno trovato tutti gli impostori.
- **Vincono gli impostori** quando sono tanti quanti gli innocenti, o al terzo innocente eliminato.
- **Punti:** 1000 a ogni innocente se vincono loro, 200 per ogni voto dato a un impostore (spareggi esclusi), 2000 a ogni impostore se
  vincono loro, 600 all'impostore scoperto che indovina la parola. Valgono con 3 parole: con più parole ognuna vale meno, così il
  totale della partita resta simile.
- Chi è eliminato guarda e basta, ma prende i punti se vince la sua squadra.
- Chi sa la parola non può scriverla, nemmeno in parte. Se la scrive un impostore il gioco la accetta: rifiutandola gli
  direbbe che è quella giusta.
- Le parole sono in `words.js`, con l'indizio e quello che direbbero i bot. Non vanno in `public`: si leggerebbero.
- L'indizio ha un legame evidente con la parola ma va bene anche per molte altre: «trattoria» per «carbonara», non «litigio».
