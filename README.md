# Game Room

Una stanza, tanti giochi da fare insieme, ognuno sul proprio telefono. L'host crea la stanza e gli altri entrano
subito col QR, che vede chiunque sia già dentro: così si entra a catena. Intanto l'host decide chi sceglie i giochi: lui, ordinandoli
col trascinamento, oppure tutti, votando. Tutti hanno due schede, "Invita" e "Giochi" (o "Vota"). Votando, ognuno sceglie tutti quelli che vuole, e si
giocano quelli votati da più della metà delle persone in stanza, dal più votato. Se nessuno ci arriva si gioca il più votato, e a pari merito tutti. Sopra «Si comincia» c'è scritto cosa manca per partire, o chi non è in linea.

Ogni gioco si apre con il suo menu, che dice in breve come si gioca. Alla fine l'host avvia il successivo, o riporta tutti
in lobby. Ogni gioco mostra la sua classifica; se se ne fanno almeno due, alla fine c'è quella totale, che somma i
punti di tutti i giochi così come sono: i nomi escono dall'ultimo al primo, coi soprannomi vinti nei singoli giochi.
L'host può chiudere la serata con la ruota, «O la va o la spacca»: sta sempre per ultima, dopo almeno un gioco, e ognuno rischia i punti già vinti.
Le domande già viste escono per ultime, anche in altre stanze, e in T-KO tornano disegni e slogan che hanno vinto nelle partite passate: se lo ricordano i telefoni.
Chi ha già finito può disturbare chi sta ancora giocando con pomodori e reazioni; l'host li spegne in lobby.
Dopo ogni rivelazione c'è «Avanti»: quando l'hanno toccato tutti si va oltre senza aspettare la fine del tempo.

| Gioco | Giocatori | Regole |
|---|---|---|
| T-KO, il torneo tra magliette | da 3 a 20, bot compresi | [src/games/tko](src/games/tko/README.md) |
| Più o Meno | da 3 a 20, bot compresi | [src/games/piuomeno](src/games/piuomeno/README.md) |
| Bugiardo | da 3 a 20, bot compresi | [src/games/bugiardo](src/games/bugiardo/README.md) |
| Impostore | da 3 a 20, bot compresi | [src/games/impostore](src/games/impostore/README.md) |
| Falso d'Autore, l'Impostore disegnato | da 3 a 20, bot compresi | [src/games/falso](src/games/falso/README.md) |
| Stime | da 3 a 20, bot compresi | [src/games/stime](src/games/stime/README.md) |
| Al Secondo, il cronometro nascosto | da 3 a 20, bot compresi | [src/games/secondo](src/games/secondo/README.md) |
| Carte Cattive, non per persone sensibili | da 3 a 20, bot compresi | [src/games/cattive](src/games/cattive/README.md) |
| Sperduti, da qualche parte nel mondo | da 3 a 20, bot compresi | [src/games/sperduti](src/games/sperduti/README.md) |
| Una Stella, le recensioni assurde | da 3 a 20, bot compresi | [src/games/stella](src/games/stella/README.md) |
| O la va o la spacca, la ruota finale | da 3 a 20, bot compresi | [src/games/ruota](src/games/ruota/README.md) |

Tutto in JavaScript, ospitato gratis su Cloudflare: gli amici aprono un link, anche in 4G, e il computer resta spento.

## Provare sul computer

Serve Node 22.19 o superiore. Non serve un account. Dalla cartella del progetto:

    npm install      # solo la prima volta
    npm run dev

- **Da soli:** http://localhost:8787, crea una stanza e premi "Bot". Per un secondo giocatore vero basta una finestra anonima.
- **Con telefoni veri, prima di pubblicare:** `npm run wifi` accetta anche i dispositivi della stessa rete Wi-Fi. Crea la
  stanza sul computer, anche da `localhost`, e inquadra il QR. Con `npm run dev` il QR c'è, ma è di prova: apre la stanza solo su quel computer.

Le modifiche ai file si applicano da sole: basta ricaricare la pagina. `npm test` controlla le regole in pochi secondi.

## Pubblicare

Serve un account Cloudflare gratuito, senza carta.

    npx wrangler login     # solo la prima volta: apre il browser, premi Allow
    npm run deploy

L'ultima parte dell'output contiene l'indirizzo del gioco. Per aggiornarlo si ripete `npm run deploy`. Le partite in corso
continuano, tranne quando è cambiato `PROTOCOL`: in quel caso si chiudono. Per togliere il gioco da internet:
`npx wrangler delete`.

L'anteprima del link nelle chat è `public/preview.png`, con l'indirizzo intero in `public/index.html`: se il gioco cambia indirizzo va
aggiornato lì.

## Se cade la connessione

- Il telefono riprova da solo e rientra al punto giusto. Quello che si fa offline parte appena torna la rete, se la
  fase è ancora la stessa.
- Dopo 8 secondi di silenzio il giocatore risulta scollegato (nome barrato) e gli altri non lo aspettano più. Il suo
  posto resta, e a fine fase vale l'ultima bozza arrivata.
- Se il telefono si spegne o si cambia, si rientra da un altro con lo stesso codice e lo stesso nome. A partita iniziata solo
  dopo un minuto di assenza, e lo vedono tutti: così nessuno prende il posto di un altro. Chi è uscito dal menu rientra subito,
  anche sulla classifica finale, finché non comincia il gioco dopo.
- L'host sceglie quanto si gioca, Corta, Media o Lunga, e vale per tutti i giochi. Le durate mostrate vanno da un minimo a un massimo:
  il minimo è se tutti confermano appena hanno fatto (`QUICK` in ogni gioco, ipotesi e non misure), il massimo se ogni fase usa tutto il suo tempo. Cambiano le domande, i turni e i round, non i secondi; solo in Impostore e Falso d'Autore cambiano anche quelli di ogni turno. Sono calcolate su quanti sono
  in linea in quel momento, bot compresi, e si vedono solo quando si è almeno in 3. Le impostazioni di un gioco si possono ancora ritoccare a mano; scegliendo una durata tornano le sue quantità.
- Se manca l'host per 20 secondi, il ruolo passa a un altro. In lobby si aspettano 2 minuti, perché per mandare l'invito si
  esce dal browser; chi manca da 10 minuti lascia il posto. Se esce l'host e non c'è nessuno in linea, il ruolo va al primo che torna.
- Si è al massimo in 20 (`MAX_PLAYERS` in `src/room.js`), bot compresi, in ogni gioco.
- Se in un gioco si resta in meno di 3, bot compresi, il gioco si chiude con la classifica fatta fin lì. Chi ha solo perso la rete
  conta ancora.
- Senza più nessuno collegato, la partita si ferma dopo 30 secondi e la stanza si chiude dopo circa 2 ore.
- Finché si è in una stanza lo schermo resta acceso, dove il browser lo permette e solo in https.

## Codice

La stanza non conosce le regole dei giochi, e i giochi non conoscono la rete.

- `src/room.js`: giocatori, host, scaletta, impostazioni e passaggio da un gioco all'altro. Lo stato è fatto di dati
  semplici: `JSON.stringify(room)` è la partita salvata.
- `src/game.js`: la base di ogni gioco. Fasi a tempo, conferme, pause in cui ognuno dà il pronto, bot e comandi per le prove (`debug…`, solo
  in locale: `POST /api/debug/<stanza>`).
- `src/games`: le regole di ogni gioco.
- `src/throws.js`: oggetti e limiti dei lanci, che partono dalle fasi elencate in `THROWS` di ogni gioco. Le regole stanno in `src/game.js`.
- `src/sheet.js`: i controlli sui disegni fatti al telefono, per qualsiasi gioco.
- `src/worker.js`: il server. Ogni stanza è un Durable Object di Cloudflare: tiene aperto un WebSocket per telefono, manda
  a ognuno la propria vista a ogni cambiamento e salva la partita, che così riprende anche dopo un riavvio.
- `public`: le pagine, senza framework né build. `app.js` contiene ingresso e lobby, `room.js` la vista corrente e i pezzi
  comuni (timer, giocatori, conferma, pronto, fine gioco), `net.js` la connessione, `menu.js` il menu e le conferme, `drawing.js` il foglio,
  `needle.js` la lancetta di Stime e Più o Meno, `art.js` icone, maglietta e compagnia della Game Room, `check.js` l'avviso sui browser
  troppo vecchi.
- `public/throws.js` e `public/effects.js`: il pannello per lanciare e gli effetti di chi viene colpito, uguali in tutti i giochi. Lasciano passare i tocchi,
  non sono mai del tutto opachi e spariscono quando cambia la schermata. Per aggiungere un oggetto si mette lo stesso nome in `ITEMS` e in `EFFECTS`.
- `public/games`: le schermate, i colori e la copertina di ogni gioco.

Ogni gioco ha la sua identità: colori, carattere dei titoli, trama di sfondo e copertina animata. La
Game Room ha la propria, in `:root` di `public/style.css`. Le stesse variabili, sotto `[data-skin=<gioco>]`, vestono tutta la
pagina durante il gioco e la sua scheda in lobby.

Struttura, posizioni e testi invece sono uguali in tutti i giochi, e stanno in `public/room.js`:

- il **menu** in alto a destra: suoni, musica, vibrazione, regole, uscita e, per l'host, «Chiudi il gioco»;
- `roster()` e `progress()`: chi manca, coi nomi e con «Hanno risposto 3 su 5», in ogni fase in cui si aspettano gli altri;
- `score(punti)`: i punti appena fatti e il posto in classifica, subito sotto l'esito;
- **«Avanti»**: compare da solo finita ogni rivelazione, se il gioco dice quanto dura (`revealMs` in `enter`). Quando l'hanno toccato tutti
  quelli in linea si passa oltre; chi non lo tocca vede tutto fino in fondo. In T-KO sta sul ring, al posto del VS (`slot`);
- `finalScreen(…)`: «Vince la partita», il soprannome del gioco (`nickname`), la classifica e poi il resto. T-KO mostra prima le magliette vincitrici;
- `header(titolo, timed)`: il tempo si vede solo se chi guarda ha qualcosa da fare prima che scada, mai mentre aspetta gli altri o
  guarda risposte e classifiche;
- `endBar()`: il pulsante dell'host, sempre in fondo allo schermo.

Un giocatore si mostra sempre allo stesso modo: `who(nome)`, il nome in un rettangolo arrotondato del suo colore. Il colore lo
assegna la stanza a caso tra 20 pastello, mai uguale a quello di un altro. `tint(elemento, nome)` colora un elemento diverso.

Orologio e caso sono iniettati, quindi i test simulano partite intere in pochi millisecondi.

I suoni (`public/sound.js`) sono generati sul momento e accesi finché qualcuno non li spegne dal menu: un gioco li usa con
`play('right')`, solo per quello che succede mentre si guarda, non per chi rientra a metà.

Anche le musichette non sono file audio ma spartiti: `public/theme.js` per la Game Room e `music.js` nella cartella di ogni gioco.
`score.js` li legge e li suona, `music.js` fa sentire quella giusta e la abbassa sotto ai suoni importanti. È accesa
su tutti i telefoni finché non la si spegne dal menu, e per non sovrapporsi a caso tutti prendono il punto del giro dall'ora.

Negli ultimi 10 secondi il timer diventa rosso, e a 10, 5, 3, 2 e 1 avvisa con suono e vibrazione chi non ha ancora finito.
Intanto parte il `finale` del gioco, uno spartito di 10 secondi esatti che si chiude allo scadere. Lo sentono tutti, anche dove il tempo lo
vede solo qualcuno: quelle fasi stanno in `tense`. Nelle pause col «Pronto» la musica resta quella di sempre e si avvisa solo a 3, 2 e 1. Un gioco che non deve far capire quanto manca, come Al Secondo, non ha `finale`.

### Pomodori e reazioni

Lancia solo chi ha confermato, e solo a chi è in linea e deve ancora finire: 3 lanci per fase, uno ogni 5 secondi. Chi è colpito è al sicuro
per 8 secondi. Negli ultimi 10 secondi non si lancia più, negli ultimi 5 nelle fasi fino a 20 secondi. Al Secondo non li ha, perché distrarre
falserebbe il tempo; nemmeno gli slogan di T-KO, dove nessuno finisce prima. Un bot tira una cosa sola per fase, così si provano anche da soli.

### Domande già viste

Ogni telefono tiene in `localStorage` quante volte ha visto ogni domanda, e lo manda alla stanza quando si collega. La stanza somma i conti
dei presenti e pesca la domanda col totale più basso; a parità quella vista più tempo fa, poi a caso (`src/seen.js`). Un gioco dichiara le
sue domande in `static POOL` e ne chiede una con `this.pickFresh()` nel momento in cui la mostra. Se qualcuno non deve ancora sapere qual è,
lo dice `knows`. Una domanda si riconosce dal suo `id` o, se non ce l'ha, dal testo: correggerlo la fa tornare nuova.

Quando cambiano viste, azioni o stato salvato va aumentato `PROTOCOL`, sia in `src/room.js` sia in `public/room.js`.

## Aggiungere un gioco

1. **Regole:** `src/games/<gioco>/game.js`, una classe che estende `Game`. Servono `INFO`, `SETTINGS`, `PHASES`,
   `lengths` (quanto si gioca in una partita corta, media e lunga), `estimateMs` e `QUICK` (quanto dura al massimo e al minimo), `start`, `advance`, `play` (le azioni dei telefoni), `autofill` (la mossa dei bot) e `phaseView` (cosa vede
   ognuno). Il più piccolo esempio completo è `Press`, in `test/room.test.js`.
   Per una pausa tra due fasi c'è `waitForReady(prossima, ms)`: la fase diventa `BREAK`. Per mostrare un risultato c'è
   `enter('RESULT', ms, revealMs)`, con la fase in `SHOWS`: dopo `revealMs` compare «Avanti».
   Se il gioco dà punti, `standings()` li restituisce a fine partita. La classifica totale li somma senza ritoccarli: in ogni
   gioco una persona ne può fare al massimo circa 7000 (`MAX_POINTS` in `src/points.js`), contando tutti i round, in pochi come in
   tanti. Se l'host aggiunge round, ognuno vale meno. `this.memory` resta da una partita all'altra.
   Con `closing: true` in `INFO` il gioco è il finale della serata, e ce n'è uno solo: sta sempre per ultimo, legge i punti già fatti da
   `this.earned`, può toglierne, e finito quello si passa da soli alla classifica totale.
2. **Schermate:** `public/games/<gioco>/<gioco>.js`, un oggetto con `screens` (una funzione per fase), `key`, `announce` e
   `summary`, più `cover` (la copertina animata, un SVG), `music` (lo spartito, vedi `public/score.js`; con `quiet: ['PLAY']` in quelle fasi tace) e `how` (le regole in 3 o 4
   righe). La fase `INTRO`, cioè il menu del gioco, la mostra già `app.js`. Le pause usano `readyBar()`;
   l'ultima schermata è `finalScreen(…)`, e `nickname(tanti)` è il soprannome di chi vince, che torna nella classifica totale. Se servono, `sync(vista)` è chiamata a ogni vista e `option()` aggiunge una voce al menu: vedi l'archivio di T-KO. Un gioco si può chiudere in ogni momento: se ha punti guadagnati e non ancora dati
   li assegna `settle()`.
3. **Elenchi:** una riga in `src/games/index.js`, una in `public/games/index.js` e lo stile in `public/index.html`, che comincia con le variabili di `[data-skin=<gioco>]`. Il CSS
   è unico per tutta l'app: le classi del gioco hanno un prefisso, oppure stanno sotto `[data-game=<gioco>]`.
4. **Test:** `test/<gioco>.test.js`, con una partita intera e una salvata e riaperta a ogni passo. `test/stop.test.js` prova da solo a chiudere ogni gioco a metà.

Lobby, connessioni, salvataggio, pausa, menu, chiusura e bot funzionano senza altro codice.

## Limiti

Chiunque abbia il link può creare stanze. Il piano gratuito ha limiti giornalieri: se si superano, il gioco si ferma fino
a mezzanotte UTC, senza addebiti.

Contro gli abusi ci sono tre protezioni:

- **Limite di richieste per indirizzo IP**, in `src/limits.js`: stanze create, ingressi, connessioni e disegni. Sono larghi, perché tanti amici sullo stesso Wi-Fi hanno un indirizzo solo. Con `npm run dev` e `npm run wifi` sono
  spenti. Ogni copia del server che Cloudflare tiene accesa conta per conto suo, quindi è un freno e non un tetto esatto.
- **Connessioni inattive:** si chiude chi non si presenta entro 10 secondi o tace per 30, e solo chi è in stanza la tiene
  accesa.
- **Header di sicurezza**, in `public/_headers`: le pagine caricano solo file di questo sito e non si possono mettere in un
  altro. Quindi niente script nell'HTML, attributi `style="…"` o risorse esterne: per gli stili c'è `el.style`, o `style` di `h()`.

Non fermano chi vuole davvero consumare la quota, per esempio con molte richieste da più indirizzi o tenendo aperte più
stanze tutto il giorno.
