# Carte Cattive

Esce una frase col buco. Ognuno la completa con una delle carte che ha in mano, poi si vota quella che fa più ridere. Non è per persone
sensibili: lo dicono la scheda in lobby e le regole prima di iniziare.

| Fase | Durata | Note |
|---|---|---|
| Scelta | 45 s | Si tocca una carta, si legge la frase completa e si conferma. Finisce prima se hanno confermato tutti |
| Lettura | 4 s a carta, al massimo 44 s | Una frase alla volta, in ordine casuale e senza nomi; da 12 carte in su due per schermata |
| Voto | 20 s | Una carta, mai la propria. Finisce prima se hanno votato tutti |
| Risultato | 5 s di rivelazione + 10 s | Prima la vincitrice, poi autori e voti. Intanto si può cambiare una carta della mano |

I turni sono 3 in una partita corta, 5 in una media e 8 in una lunga; a mano da 3 a 15. L'host cambia numero e durate in lobby.

- **Carte:** 6 in mano, viste solo da chi le ha. Quella giocata si sostituisce da sola; in più se ne può cambiare una a turno.
- **Carta bianca:** una a partita, la scrive chi la gioca, massimo 60 caratteri. Non toglie carte dalla mano.
- **Allo scadere** vale la carta toccata, o quella bianca se c'è scritto qualcosa; altrimenti decide il caso. Chi è scollegato e non
  ha scelto salta il turno, e quando rientra ritrova la sua mano.
- **Rando Cardissiano** è il banco: gioca sempre una carta pescata dal mazzo, e non vota. Si scopre solo nel risultato. Se è il più votato da
  solo, disonore su tutti: il turno non dà punti. A pari merito vince il giocatore.
- **Punti** con 8 turni: 880 alla carta più votata, 150 all'ultima tra quelle votate, le altre in mezzo a distanze uguali. A pari voti il posto è
  lo stesso, coi punti pieni; senza voti, zero (`pointsFor`). Una partita intera arriva sempre al massimo a circa 7000 punti. In una
  simulazione con giocatori inventati la media è più alta in pochi che in tanti, e con meno turni i distacchi crescono.
- **Mazzo:** `deck.js`, che non va in `public`. Esce sempre la frase che i presenti hanno visto meno volte, anche in altre stanze
  (vedi «Domande già viste» nel README principale). Le carte non si ripetono finché non sono finite, nella stessa stanza. Le regole per scriverne altre sono in cima al file.
- **Fonti:** una parte delle carte e delle frasi è adattata da [Cards Against Humanity](https://cardsagainsthumanity.com), licenza
  [CC BY-NC-SA 2.0](https://creativecommons.org/licenses/by-nc-sa/2.0/): va citata, non si può vendere e il mazzo resta sotto la stessa licenza.
