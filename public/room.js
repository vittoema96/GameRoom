import { company, crown, icon } from '/art.js';
import { h } from '/dom.js';
import { ask, setMenu } from '/menu.js';
import { hush, setMusic, unhush } from '/music.js';
import { Link } from '/net.js';
import { remember } from '/seen.js';
import { buzz, play } from '/sound.js';
import { theme } from '/theme.js';
import { clearHit, offerThrows, takeHit } from '/throws.js';

/**
 * Il telefono dentro la stanza: connessione, vista corrente, schermata a video e pezzi comuni a tutti i giochi.
 * view cambia a ogni novità: chi la importa vede sempre l'ultima.
 */

/** Deve coincidere con PROTOCOL in src/room.js: chi ha aperta la pagina vecchia deve ricaricarla. */
const PROTOCOL = 48;
const DRAFT_MS = 700;
const RETRY_MS = 1000;
const UPDATING_MS = 5000;
const app = document.getElementById('app');

// ------------------------------------------------------------------ stato e rete

export let view = null;
/** La schermata a video: { el, update, expire, close }. expired è vero quando il suo tempo è scaduto. */
export let screen = null;
let deadline = 0;
/** Le schermate del gioco in corso, o undefined fuori dai giochi. */
let playing;
let link = null;
let handlers = null;
/** Vero da quando si sceglie di uscire. */
let leaving = false;

/**
 * Entra nella stanza; da qui in poi ogni novità arriva da sola. describe(view) dice quale schermata serve:
 * { key, build, announce, skin, game }, dove key cambia quando va ricostruita, skin è l'identità grafica (vedi style.css) e game
 * dà le regole al menu e la musichetta. onGone(messaggio) se non si è più in stanza.
 */
export function enter(session, { describe, onGone }) {
  link?.end();
  handlers = { describe, onGone };
  app.replaceChildren(waiting(session.room));
  leaving = false;
  // A chi esce di sua volontà non serve sentirsi dire che non è più in stanza.
  link = new Link(session, { onState: apply, onHit: takeHit, onOnline: setOnline, onGone: message => exit(leaving ? undefined : message) });
}

/** Finché non arriva la prima vista. Di solito è un attimo e non si vede; se il server non risponde si può uscire. */
function waiting(code) {
  return h('section.fatal.joining', { role: 'status' }, company(), h('h1', {}, `Sto entrando nella stanza ${code}`),
    h('p', {}, 'Se ci mette tanto, controlla la connessione: continuo a riprovare da solo.'),
    h('button.link', { type: 'button', onclick: () => exit() }, 'Esci dalla stanza'));
}

export function exit(message) {
  link?.end();
  link = null;
  setOnline(true);
  clear();
  handlers.onGone(message);
}

function clear() {
  view = null;
  screen?.close?.();
  screen?.next?.close();
  screen = null;
  delete app.dataset.phase;
  delete app.dataset.game;
  setMenu(null);
  unhush();
  offerThrows(null);
  clearHit();
  setMusic(null);
  dress();
}

/** Ogni gioco ha colori e carattere suoi; fuori dai giochi si torna alla Game Room. */
function dress(skin = 'room') {
  if (document.body.dataset.skin === skin) return;
  document.body.dataset.skin = skin;
  document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.body).getPropertyValue('--mat').trim();
}

function setOnline(value) {
  document.body.classList.toggle('offline', !value);
}

/**
 * Le azioni partono una alla volta: una bozza in ritardo non può scavalcare una conferma. Se manca la rete si riprova
 * finché la schermata è la stessa, quindi quello che si fa offline arriva appena torna la connessione.
 */
let sending = Promise.resolve();

export function act(type, payload = {}, { quiet = false } = {}) {
  const mine = link;
  const from = screen;
  sending = sending.then(async () => {
    while (mine && link === mine && screen === from) {
      try {
        const data = typeof payload === 'function' ? payload() : payload;
        await mine.act({ type, ...data });
        return;
      } catch (e) {
        if (e.status) {
          if (!quiet) toast(e.message);
          return;
        }
        await new Promise(r => setTimeout(r, RETRY_MS));
      }
    }
  });
  return sending;
}

/** Salva le bozze mentre si lavora, così allo scadere del tempo il server ha già tutto. Una alla volta anche offline. */
export function draftSaver(send) {
  let timer = 0;
  let busy = false;
  let dirty = false;
  const save = async () => {
    timer = 0;
    dirty = busy;
    if (busy) return;
    busy = true;
    await send(false, true);
    busy = false;
    if (dirty) save();
  };
  return {
    touch() { timer ||= setTimeout(save, DRAFT_MS); },
    flush() { if (timer) { clearTimeout(timer); save(); } },
    cancel() { clearTimeout(timer); timer = 0; dirty = false; },
  };
}

let toastTimer = 0;

export function toast(text) {
  const el = document.getElementById('toast');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3500);
}

// ------------------------------------------------------------------ schermate

/**
 * Errore da cui il gioco non esce da solo: meglio dirlo che lasciare a schermo una fase già finita. Oltre a ricaricare si può
 * sempre uscire: se il guaio è nella stanza, ricaricando ci si torna dentro.
 */
function fatal(title, text) {
  link.end();
  link = null;
  clear();
  app.replaceChildren(h('section.fatal', { role: 'alert' }, company(), h('h1', {}, title), h('p', {}, text),
    h('button.big', { type: 'button', onclick: () => location.reload() }, 'Ricarica'),
    h('button.link', { type: 'button', onclick: () => handlers.onGone() }, 'Esci dalla stanza')));
}

function apply(next) {
  if (next.protocol !== PROTOCOL) {
    if (next.protocol > PROTOCOL) {
      fatal('Versione nuova', 'Il gioco è stato aggiornato: ricarica la pagina per continuare.');
    } else {
      // Durante una pubblicazione la stanza può girare per un po' col codice di prima: ricaricare a mano non serve.
      fatal('Aggiornamento in corso', 'La stanza si sta aggiornando: riprovo da solo ogni pochi secondi. Se non passa, esci e creane una nuova.');
      setTimeout(() => { if (!link && app.querySelector('.fatal')) location.reload(); }, UPDATING_MS);
    }
    return;
  }
  try {
    show(next);
  } catch (e) {
    console.error(e);
    fatal('Qualcosa si è rotto', 'Ricarica la pagina per rientrare in partita.');
  }
}

function show(next) {
  // Chi è appena entrato non deve leggere un avviso vecchio.
  const news = view && next.notice && next.notice.at !== view.notice?.at ? next.notice.text : null;
  view = next;
  if (next.seen) remember(next.game, next.seen);
  deadline = performance.now() + (next.remainingMs ?? 0);
  const { key, build, announce, skin, game } = handlers.describe(next);
  playing = game;
  dress(skin);
  if (screen?.key !== key) {
    const moved = screen !== null;
    screen?.close?.();
    screen?.next?.close();
    screen = { key, expired: false, ...build() };
    // Dopo ogni rivelazione, in ogni gioco. slot è dove metterlo, se non in fondo.
    screen.next = 'nextMs' in next ? nextBar() : null;
    if (screen.next) (screen.slot ?? screen.el).append(screen.next.el);
    app.replaceChildren(screen.el);
    document.getElementById('toast').classList.remove('show');
    window.scrollTo(0, 0);
    if (moved) banner(announce);
    if (moved && next.phase === 'FINAL') play('fanfare');
    else if (moved && announce) play('start');
  }
  app.dataset.phase = next.phase;
  app.dataset.game = next.game ?? '';
  screen.update?.();
  screen.next?.update();
  // Uno schermo comune ha i suoi pulsanti e decide da sé quando suonare: vedi tv.js.
  if (!next.screen) {
    hush(next.speaker);
    menu(game);
  }
  offerThrows(next.throwing);
  if (!next.screen) game?.sync?.(next);
  if (news) toast(news);
  tickClock();
}

function menu(game) {
  const { code, playlist, position, phase } = view;
  const name = view.game && playlist[position].name;
  const running = game && phase !== 'FINAL';
  const stop = { icon: 'stop', text: `Chiudi ${name}`, run: () => ask({
    title: `Chiudo ${name} per tutti?`, text: 'Il gioco finisce subito, con la classifica fatta fin qui.', yes: 'Sì, chiudi il gioco', run: () => act('closeGame', { from: position }),
  }) };
  const place = game ? 'partita' : 'stanza';
  const out = { icon: 'door', text: `Esci dalla ${place}`, run: () => ask({
    title: `Esci dalla ${place}?`,
    text: `Puoi rientrare con il codice ${code} e lo stesso nome${game ? ', finché non parte il gioco successivo' : ''}.${isHost() && view.players.some(p => !p.bot && p.id !== view.me) ? " Il ruolo di host passa a un'altra persona." : ''}`,
    yes: 'Sì, esci', no: 'No, resto qui', run: leave,
  }) };
  setMenu({ code, name, game, worth: view.worth, remote: view.speaker, actions: [running && isHost() ? stop : null, out].filter(Boolean) });
}

/** Il cartello che attraversa lo schermo quando comincia qualcosa: [titolo, testo]. Non copre i comandi: passa da solo. */
function banner([title, text] = []) {
  document.querySelector('.card')?.remove();
  if (!title) return;
  const card = h('div.card', { 'aria-hidden': 'true' }, h('div', {}, h('b', {}, title), h('span', {}, text)));
  card.addEventListener('animationend', e => { if (e.target === card) card.remove(); });
  document.body.append(card);
}

/** Tinte pastello dei giocatori, con lo stesso ordine dei colori in src/room.js: le prime dieci sono le più diverse. */
const TINTS = [
  '#ffb2b2', '#ffbd86', '#eccf75', '#bbe08d', '#84e9bd', '#64e8ef', '#82ddff', '#b6cdff', '#e6bdff', '#ffb2e4',
  '#e68d72', '#d39c4e', '#acae53', '#76bb7b', '#3cbfad', '#3bb9d8', '#73abef', '#a79beb', '#cd8ece', '#e388a2',
];

/** Dà a un elemento il colore di un giocatore. Un nome che non è di nessuno, come "T-KO" nei crediti, resta com'è. */
export function tint(el, name) {
  const color = TINTS[view.colors[name]];
  if (color) {
    el.classList.add('who');
    el.style.setProperty('--who', color);
  }
  return el;
}

/** Un giocatore, ovunque compaia: il nome in un rettangolo arrotondato del suo colore, lo stesso su tutti i telefoni. */
export const who = name => tint(h('span', {}, name), name);

/** Oltre queste lettere i nomi di chi manca non stanno in una riga, neanche se sono pochi. */
const STRIP_LETTERS = 24;

/**
 * Chi manca, in una riga sotto al titolo: coi nomi se sono al massimo tre, altrimenti quanti hanno già fatto. involved dice chi c'entra in
 * questa fase, se non tutti; verb è quello che si è fatto, vedi progress; count sostituisce il conto, e vuoto lo toglie. Il conto lo legge chi
 * deve ancora fare: dopo, lo dice già la scritta in fondo.
 */
export function roster(involved = () => true, verb = 'risposto', count = () => (me().done || !involved(me()) ? '' : progress(verb, involved))) {
  const line = h('p.roster');
  let shown = null;
  return {
    el: line,
    update() {
      const missing = view.players.filter(p => p.connected && !p.done && involved(p));
      const named = missing.length > 0 && missing.length <= 3 && missing.reduce((sum, p) => sum + p.name.length, 0) <= STRIP_LETTERS;
      const key = named ? JSON.stringify(missing.map(p => [p.name, view.colors[p.name]])) : count();
      if (key === shown) return;
      shown = key;
      if (!named) line.textContent = key;
      else if (missing.length === 1 && missing[0].id === view.me) line.textContent = 'Manchi solo tu';
      else line.replaceChildren(missing.length === 1 ? 'Manca' : 'Mancano', ...missing.map(p => who(p.name)));
    },
  };
}

/** Quanti hanno già fatto la loro parte, tra chi è in linea: la stessa frase in ogni gioco. */
export function progress(verb = 'risposto', involved = () => true) {
  const online = view.players.filter(p => p.connected && involved(p));
  const done = online.filter(p => p.done).length;
  return `${done === 1 ? 'Ha' : 'Hanno'} ${verb} ${done} su ${online.length}`;
}

export const me = () => view.players.find(p => p.id === view.me);
export const isHost = () => view.host === view.me;

export const hostName = () => view.players.find(p => p.id === view.host)?.name ?? "l'host";

// ------------------------------------------------------------------ timer

/**
 * Il timer, che si aggiorna da solo. C'è solo dove chi guarda ha qualcosa da fare in tempo: mai mentre aspetta gli altri o guarda
 * un risultato. Se still() della schermata restituisce un testo, al posto
 * dei secondi si vede quello. timer del gioco è { tip, base }: l'immagine in punta al filo e, se c'è, quella ferma all'inizio. Senza, ci sono le corde di T-KO.
 */
export function clock() {
  const own = playing?.timer;
  return h('div.clock', {}, h('b.seconds', { role: 'timer' }), own ? h('div.track', { 'aria-hidden': 'true' }, h('i'), own.base && h('span.base', {}, own.base()), h('span.tip', {}, own.tip()))
    : h('div.ropes', { 'aria-hidden': 'true' }, h('i'), h('i'), h('i')));
}

/** Quando i secondi diventano rossi. */
const HURRY_MS = 10_000;
/** Nelle pause col "Pronto" nessuno sta giocando, quindi niente fretta: contano solo gli ultimi 3 secondi. */
const CALM_MS = 3000;
const calm = () => ['INTRO', 'BREAK'].includes(view.phase);
/** Avvisi di fine tempo: secondi rimasti, suono e impulsi di vibrazione, dove il telefono la supporta. */
const ALERTS = [
  [10, 'warn', [120, 80, 120]], [5, 'warn', [120, 80, 120]], [3, 'tick', [150]], [2, 'tick', [150]], [1, 'tick', [150]], [0, 'end', [500]],
];
let lastLeft = 0;

/** Il bordo rosso degli ultimi secondi, per chi sta guardando la tastiera e non il timer. Sta fuori da #app e lascia passare i tocchi. */
const ALARM_S = 5;
const alarm = h('div.alarm', { hidden: true, 'aria-hidden': 'true' });
document.body.append(alarm);

function warn(left) {
  const before = lastLeft;
  lastLeft = left;
  // Chi ha già confermato non va disturbato, a meno che la schermata non accetti altro lavoro. Uno schermo comune avvisa finché manca qualcuno.
  const busy = view.screen ? !view.shows && view.players.some(p => p.connected && !p.done) : !me().done || screen.neverDone;
  if (view.paused || !busy) return;
  alarm.hidden = !!view.screen || calm() || left <= 0 || left > ALARM_S;
  const alert = ALERTS.find(([at]) => before > at && left <= at && before - left < 2);
  if (!alert || (calm() && !(alert[0] >= 1 && alert[0] <= CALM_MS / 1000))) return;
  const [, sound, pulses] = alert;
  play(sound);
  if (!view.screen) buzz(pulses);
}

/** Il finale comincia un attimo prima, perché il controllo passa ogni 200 ms e deve partire dalla prima nota. */
const FINALE_MS = HURRY_MS + 300;

/** La musica giusta per questo momento. Quando il tempo stringe, per chiunque, tutti sentono il finale del gioco. */
function soundtrack() {
  if (!view) return;
  if (!playing) { setMusic(theme); return; }
  const { music, finale, quiet, tense } = playing;
  if (quiet?.includes(view.phase)) { setMusic(null); return; }
  const timed = view.totalMs && !view.paused && !screen.still?.() && (tense?.includes(view.phase) || app.querySelector('.clock'));
  if (finale && timed && !calm() && deadline - performance.now() <= FINALE_MS) setMusic(finale, deadline);
  else setMusic(music);
}

function tickClock() {
  alarm.hidden = true;
  soundtrack();
  const el = app.querySelector('.clock');
  if (!el || !view?.totalMs) return;
  const still = screen.still?.();
  el.classList.toggle('still', !!still);
  if (still) {
    el.querySelector('.seconds').textContent = still;
    return;
  }
  const left = view.paused ? view.remainingMs : Math.max(0, deadline - performance.now());
  el.querySelector('.seconds').textContent = Math.ceil(left / 1000);
  el.style.setProperty('--left', Math.min(1, left / view.totalMs));
  el.classList.toggle('hurry', left <= (calm() ? CALM_MS : HURRY_MS));
  el.classList.toggle('paused', view.paused);
  warn(left / 1000);
  const expired = left <= 0;
  if (screen.expired !== expired) {
    screen.expired = expired;
    if (expired) screen.expire?.();
    screen.update?.();
  }
}

setInterval(tickClock, 200);

/** Il titolo in cima. Il tempo si vede solo con timed, cioè se chi guarda ha qualcosa da fare prima che scada. */
export function header(title, timed = true) {
  return h('header', {}, h('h1', {}, title), timed ? clock() : null);
}

/** Barra di conferma: una volta consegnato dice quanti mancano e permette di ripensarci. verb è quello che si è fatto e involved chi c'entra, vedi progress. */
export function confirmBar(label, onConfirm, onReopen, { verb, involved, extras = [] } = {}) {
  const button = h('button.big', { type: 'button', onclick: onConfirm }, label);
  const status = h('p');
  const reopen = h('button.small', { type: 'button', onclick: onReopen }, 'Modifica');
  const waiting = h('div.waiting', { hidden: true }, status, reopen);
  const actions = h('div.actions', {}, extras, button);
  return {
    el: h('footer', {}, actions, waiting),
    update(done, ready = true) {
      const closing = screen?.expired;
      actions.hidden = done || closing;
      button.classList.toggle('unready', !ready);
      waiting.hidden = !actions.hidden;
      reopen.hidden = !!closing;
      status.textContent = closing ? 'Tempo scaduto!' : progress(verb, involved);
    },
  };
}

/**
 * Pausa tra due fasi: chi è pronto lo dice, e si riparte quando lo sono tutti o allo scadere del tempo. list è la lista
 * dei giocatori, el la barra con pulsante e timer, che con timed falso non c'è: per quando si guardano dei risultati.
 */
export function readyBar(timed = true) {
  const { next, phase } = view;
  const list = h('ul.crew', { 'aria-label': 'Chi è pronto' });
  const label = h('span');
  const button = h('button.big', { type: 'button', onclick: () => act('ready', { next, done: !me().done }, { quiet: true }) }, label);
  const status = h('p.hint', { 'aria-live': 'polite' });
  let shown = '';
  return {
    list,
    el: h('footer.ready', {}, timed ? clock() : null, button, status),
    update() {
      // Gli elementi restano gli stessi finché non cambia chi c'è: così si anima solo la spunta appena arrivata.
      const ids = view.players.map(p => p.id).join();
      if (ids !== shown) {
        shown = ids;
        list.replaceChildren(...view.players.map(p => h('li', {}, who(p.name), icon('check'))));
      }
      view.players.forEach((p, k) => {
        const li = list.children[k];
        li.classList.toggle('done', p.done);
        li.classList.toggle('gone', !p.connected);
        li.setAttribute('aria-label', `${p.name}: ${!p.connected ? 'senza connessione' : p.done ? 'pronto' : 'non ancora pronto'}`);
      });
      const { done } = me();
      button.disabled = !!screen?.expired;
      button.setAttribute('aria-pressed', String(done));
      label.textContent = screen?.expired ? 'Si parte!' : done ? 'Sei pronto ✓' : 'Pronto';
      status.textContent = !done ? view.players.length === 1 ? 'Tocca quando vuoi cominciare' : `Si ${phase === 'INTRO' ? 'parte' : 'riparte'} appena siete tutti pronti` : awaited();
    },
  };
}

/** Chi manca, tra chi è in linea: coi nomi se sono al massimo due. */
export function awaited() {
  const missing = view.players.filter(p => p.connected && !p.done);
  return missing.length <= 2 ? `Aspettiamo ${new Intl.ListFormat('it').format(missing.map(p => p.name))}` : `Ne mancano ${missing.length}`;
}

/**
 * «Avanti», che compare finita la rivelazione: quando l'hanno toccato tutti si passa oltre, e chi non lo tocca vede tutto fino in
 * fondo. La mette show(), i giochi non fanno niente.
 */
function nextBar() {
  let beat = null;
  let timer = 0;
  const button = h('button.big', { type: 'button', onclick: () => act('next', { beat }, { quiet: true }) });
  const el = h('footer.next', { hidden: true, 'aria-live': 'polite' }, button);
  return {
    el,
    update() {
      const { done } = me();
      button.disabled = done;
      button.textContent = done ? awaited() : 'Avanti';
      if (view.beat === beat) return;
      ({ beat } = view);
      clearTimeout(timer);
      el.hidden = true;
      if (Number.isInteger(view.nextMs)) timer = setTimeout(() => { el.hidden = false; }, view.nextMs);
    },
    close: () => clearTimeout(timer),
  };
}

/** Un numero come si scrive in Italia: 1.200. */
export const number = n => n.toLocaleString('it-IT', { useGrouping: 'always' }).replace('-', '−');

/**
 * Punti appena fatti: sta subito sotto l'esito, uguale in tutti i giochi. Il totale e il posto restano segreti fino alla classifica del gioco.
 * from sono le voci che li compongono, [nome, punti]: si vedono se sono almeno least, e dove non le mostra già una riga della lista.
 */
export function score(gain, { lead = '', none = 'Niente punti', from = [], least = 2 } = {}) {
  const pieces = from.filter(([, n]) => n);
  return h('div.score', {}, h(`p.gain${gain ? '' : '.none'}`, {}, gain ? `${lead}+${number(gain)} punti` : none), pieces.length >= least ? parts(from.map(([name, n]) => [name, n ?? 0]), gain) : null);
}

/**
 * Da dove vengono i punti di una riga: un filo diviso in pezzi lunghi quanto valgono, col nome e il numero sotto. list è [nome, punti], most
 * i punti di chi ne ha fatti di più, che riempie tutta la riga.
 */
export function parts(list, most) {
  const pieces = list.map(([name, n], k) => [name, n, k]).filter(([, n]) => n > 0);
  const total = pieces.reduce((sum, [, n]) => sum + n, 0);
  if (!total) return null;
  const line = h('div', {}, pieces.map(([name, n, k]) => {
    // Ogni voce ha sempre il suo colore, anche quando manca quella prima.
    const piece = h(`span.part${k + 1}`, {}, name, h('b', {}, `+${number(n)}`));
    piece.style.flexGrow = n;
    return piece;
  }));
  line.style.width = `${(total / most) * 100}%`;
  return h('div.parts', {}, line);
}

/**
 * Classifica dei giocatori, da righe { id, name, points } già in ordine. A pari punti il posto è lo stesso.
 * detail(riga) aggiunge una riga piccola sotto al nome. In tanti la propria riga resta attaccata al fondo finché scorrendo non ci si arriva.
 */
export function ranking(rows, detail = () => null) {
  return h(`ol.ranking${rows.length > 8 ? '.long' : ''}`, {}, rows.map(r => {
    const place = rows.findIndex(x => x.points === r.points) + 1;
    const more = detail(r);
    return h(`li${place === 1 && r.points ? '.first' : ''}${r.id === view.me ? '.me' : ''}`, {}, h('i', {}, String(place)),
      h('div', {}, who(r.name), more ? h('small', {}, more) : null), h('b', {}, number(r.points)));
  }));
}

/** Perché il gioco è finito prima del tempo, se è così. */
export const cutShort = () => (view.stopped ? h('p.hint', {}, view.stopped === 'host' ? "L'host ha chiuso il gioco prima della fine." : 'Siete rimasti in troppo pochi: il gioco finisce qui.') : null);

/**
 * L'ultima schermata di un gioco: chi ha più punti, la classifica, poi il resto. nickname(tanti) del gioco è il soprannome di chi
 * vince. Il personaggio della copertina festeggia con la corona.
 */
export function finalScreen(...more) {
  const { standings } = view;
  const [{ points }] = standings;
  const winners = standings.filter(r => r.points === points);
  const end = endBar();
  return {
    el: h('section.final', {}, points ? [
      h('p.title', {}, standings.length === 1 ? 'Partita finita' : winners.length > 1 ? 'Vincono a pari punti' : 'Vince la partita'),
      h('div.crowned', {}, playing.cover(), crown()),
      h('div.podium', {}, winners.map(w => tint(h('h1', {}, w.name), w.name))),
      h('p.nickname', {}, playing.nickname(winners.length > 1)),
    ] : h('p.title', {}, 'Nessuno ha fatto punti'), cutShort(), ranking(standings), more, end.el),
    update: end.update,
  };
}

/** Dice alla classifica quanto è alta la barra in fondo, che la copre: la propria riga si ferma lì sopra. */
export function dock(footer) {
  new ResizeObserver(() => {
    if (footer.isConnected) app.style.setProperty('--end', `${footer.offsetHeight}px`);
  }).observe(footer);
  return footer;
}

/** Fine di un gioco, sempre in fondo allo schermo: l'host passa al prossimo della scaletta, o riporta tutti in lobby. */
export function endBar() {
  const from = view.position;
  const toLobby = () => act('lobby');
  const go = h('button.big', { type: 'button', onclick: () => (view.following ? act('nextGame', { from }) : toLobby()) });
  const stop = h('button.link', { type: 'button', onclick: toLobby });
  const wait = h('p.hint');
  return {
    el: dock(h('footer.end', {}, go, wait, stop)),
    update() {
      // Se qualcuno esce si può restare in troppo pochi per il prossimo: le scritte seguono.
      const { following, total } = view;
      const closing = total ? 'Classifica totale' : 'Torna alla lobby';
      go.textContent = following ? `Prossimo gioco: ${following}` : closing;
      stop.textContent = total ? 'Chiudi qui e vai alla classifica totale' : closing;
      go.hidden = !isHost();
      stop.hidden = !isHost() || !following;
      wait.hidden = isHost();
      wait.textContent = following ? `Poi si gioca a ${following}: aspettiamo ${hostName()}.` : `Aspettiamo ${hostName()} per ${total ? 'la classifica totale' : 'tornare in lobby'}.`;
    },
  };
}

export async function leave() {
  const mine = link;
  leaving = true;
  // Senza rete si esce lo stesso: il server se ne accorge dal silenzio.
  await Promise.race([act('leave', {}, { quiet: true }), new Promise(r => setTimeout(r, 1500))]);
  // Di solito è il server a chiudere per primo; intanto si può essere già rientrati, con un'altra connessione.
  if (link === mine) exit();
}
