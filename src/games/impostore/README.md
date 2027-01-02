# Impostore

Tutti sanno la parola segreta tranne gli impostori, che hanno solo un indizio. A turno si scrive una parola collegata, poi si
vota chi è l'impostore. Le regole comuni a Falso d'Autore stanno in `base.js`.

| Fase | Durata | Note |
|---|---|---|
| Parola | 20 s | Ognuno scopre la sua. Finisce prima se hanno visto tutti |
| Turni | 20 o 30 s l'uno | Una parola sola, mai già detta, massimo 20 caratteri. Allo scadere vale quello che si stava scrivendo |
| Voto | 60 s | In segreto. Finisce prima se hanno votato tutti |
| Spareggio | 20 s | Solo tra chi è a pari merito. Se è ancora pari decide la monetina |
| Verdetto | 9 s | I voti, chi esce e se era un impostore |
| Ultima occasione | 20 s | L'impostore scoperto prova a indovinare la parola. L'esito si vede solo alla fine |
| Risultato | 15 s | |

Dopo il verdetto, se la parola non è decisa, si fa un altro giro e si rivota. Quanto si gioca, prima del primo voto:

| Durata | Parole | Giri | Secondi per turno |
|---|---|---|---|
| Corta | 1 | 1 | 20 |
| Media | 1 | 2 | 30, da 8 giocatori 20 |
| Lunga | 2 | 2, da 8 giocatori 1 | 30, da 6 giocatori 20 |

L'host cambia numeri e durate in lobby: le parole vanno da 1 a 10, i giri da 1 a 3.

- **Impostori:** 1 fino a 6 giocatori, 2 da 7, 3 da 13, 4 da 17. Sono sempre meno degli innocenti e non si conoscono.
- **Vincono gli innocenti** quando hanno trovato tutti gli impostori.
- **Vincono gli impostori** quando sono tanti quanti gli innocenti, o quando sono stati eliminati troppi innocenti: 2 fino a 6 giocatori, 3 da 7, 4 da 13, 5 da 17.
- **Punti,** con una parola a partita: 2000 a ogni innocente se vincono loro, 3000 a ogni impostore se vincono loro, 1000 all'impostore
  scoperto che indovina la parola. Ogni voto dato a un impostore ne vale 1000 diviso per quanti sono gli impostori, spareggi esclusi.
  Con più parole ognuna vale meno, così il totale della partita resta simile.
- Chi è eliminato guarda e basta, ma prende i punti se vince la sua squadra.
- Chi sa la parola non può scriverla, nemmeno in parte. Se la scrive un impostore il gioco la accetta: rifiutandola gli
  direbbe che è quella giusta.
- Le parole sono in `words.js`, con l'indizio e quello che direbbero i bot. Non vanno in `public`: si leggerebbero.
- L'indizio ha un legame evidente con la parola ma va bene anche per molte altre: «trattoria» per «carbonara», non «litigio».
