import { company, icon } from '/art.js';
import { h } from '/dom.js';
import { ask, setMenu } from '/menu.js';
import { Link } from '/net.js';
import { buzz, play } from '/sound.js';

/**
 * Il telefono dentro la stanza: connessione, vista corrente, schermata a video e pezzi comuni a tutti i giochi.
 * view cambia a ogni novità: chi la importa vede sempre l'ultima.
 */

/** Deve coincidere con PROTOCOL in src/room.js: chi ha aperta la pagina vecchia deve ricaricarla. */
const PROTOCOL = 25;
const DRAFT_MS = 700;
const RETRY_MS = 1000;
const UPDATING_MS = 5000;
const app = document.getElementById('app');

// ------------------------------------------------------------------ stato e rete

export let view = null;
/** La schermata a video: { el, update, expire, close }. expired è vero quando il suo tempo è scaduto. */
export let screen = null;
let deadline = 0;
let link = null;
let handlers = null;

/**
 * Entra nella stanza; da qui in poi ogni novità arriva da sola. describe(view) dice quale schermata serve:
 * { key, build, announce, skin, game }, dove key cambia quando va ricostruita, skin è l'identità grafica (vedi style.css) e game
 * dà le regole al menu. onGone(messaggio) se non si è più in stanza.
 */
export function enter(session, { describe, onGone }) {
  link?.end();
  handlers = { describe, onGone };
  app.replaceChildren(waiting(session.room));
  link = new Link(session, { onState: apply, onOnline: setOnline, onGone: exit });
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
  screen = null;
  delete app.dataset.phase;
  delete app.dataset.game;
  setMenu(null);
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
  deadline = performance.now() + (next.remainingMs ?? 0);
  const { key, build, announce, skin, game } = handlers.describe(next);
  dress(skin);
  if (screen?.key !== key) {
    const moved = screen !== null;
    screen?.close?.();
    screen = { key, expired: false, ...build() };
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
  menu(game);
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
    text: `Puoi rientrare con il codice ${code} e lo stesso nome.${isHost() && view.players.some(p => !p.bot && p.id !== view.me) ? " Il ruolo di host passa a un'altra persona." : ''}`,
    yes: 'Sì, esci', no: 'No, resto qui', run: leave,
  }) };
  setMenu({ code, name, game, actions: [running && isHost() ? stop : null, out].filter(Boolean) });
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

/**
 * Striscia dei giocatori: pieno chi ha confermato, sbiadito chi manca, con il numero di pezzi consegnati. who dice chi c'entra
 * in questa fase, se non tutti.
 */
export function roster(involved = () => true) {
  const list = h('ul.roster', { 'aria-label': 'Giocatori' });
  let shown = '';
  // I nomi si leggono interi e vanno a capo: foglio e maglietta lasciano il posto alle righe che servono davvero.
  new ResizeObserver(() => {
    if (list.isConnected) app.style.setProperty('--rows', Math.round((list.offsetHeight + 3) / 19));
  }).observe(list);
  return {
    el: list,
    update() {
      const players = view.players.filter(involved);
      const key = JSON.stringify(players);
      if (key === shown) return;
      shown = key;
      list.replaceChildren(...players.map(p => h(`li${p.done ? '.done' : ''}${p.connected ? '' : '.gone'}`, {
        'aria-label': `${p.name}: ${!p.connected ? 'senza connessione' : p.done ? 'pronto' : 'non ancora pronto'}${p.count ? `, consegnati ${p.count}` : ''}`,
      }, who(p.name), p.count ? h('b', {}, String(p.count)) : null)));
    },
  };
}

/** Quanti hanno già fatto la loro parte, tra chi è in linea: la stessa frase in ogni gioco. */
export function progress(verb = 'risposto', involved = () => true) {
  const online = view.players.filter(p => p.connected && involved(p));
  return `Hanno ${verb} ${online.filter(p => p.done).length} su ${online.length}`;
}

export const me = () => view.players.find(p => p.id === view.me);
export const isHost = () => view.host === view.me;

export const hostName = () => view.players.find(p => p.id === view.host)?.name ?? "l'host";

// ------------------------------------------------------------------ timer

/**
 * Il timer, che si aggiorna da solo. C'è solo dove chi guarda ha qualcosa da fare in tempo: mai mentre aspetta gli altri o guarda
 * un risultato. Se still() della schermata restituisce un testo, al posto
 * dei secondi si vede quello.
 */
export function clock() {
  return h('div.clock', {}, h('b.seconds', { role: 'timer' }), h('div.ropes', { 'aria-hidden': 'true' }, h('i'), h('i'), h('i')));
}

/** Vibrazione a fine tempo, dove il telefono la supporta: secondi rimasti e durata degli impulsi. */
const BUZZES = [[30, [80]], [10, [120, 80, 120]], [3, [150]], [2, [150]], [1, [150]], [0, [500]]];
let lastLeft = 0;

function warn(left) {
  const before = lastLeft;
  lastLeft = left;
  // Chi ha già confermato non va disturbato, a meno che la schermata non accetti altro lavoro.
  if (view.paused || (me().done && !screen.neverDone)) return;
  const hit = BUZZES.find(([at]) => before > at && left <= at && before - left < 2);
  // Una fase breve sarebbe tutta un avviso: solo il conto alla rovescia.
  if (hit && (view.totalMs > 30_000 || hit[0] <= 3)) buzz(hit[1]);
  if (hit && hit[0] <= 3) play(hit[0] ? 'tick' : 'end');
}

function tickClock() {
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
  el.classList.toggle('hurry', left < 10000);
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

/** Barra di conferma: una volta consegnato dice quanti mancano e permette di ripensarci. verb è quello che si è fatto, vedi progress. */
export function confirmBar(label, onConfirm, onReopen, { verb, extras = [] } = {}) {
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
      status.textContent = closing ? 'Tempo scaduto!' : progress(verb);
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
      const missing = view.players.filter(p => p.connected && !p.done);
      button.disabled = !!screen?.expired;
      button.setAttribute('aria-pressed', String(done));
      label.textContent = screen?.expired ? 'Si parte!' : done ? 'Sei pronto ✓' : 'Pronto';
      status.textContent = !done ? `Si ${phase === 'INTRO' ? 'parte' : 'riparte'} appena siete tutti pronti`
        : missing.length <= 2 ? `Aspettiamo ${missing.map(p => p.name).join(', ')}`
        : `Ne mancano ${missing.length}`;
    },
  };
}

/** Un numero come si scrive in Italia: 1.200. */
export const number = n => n.toLocaleString('it-IT', { useGrouping: 'always' });

/** A che posto sono dopo una domanda, da view.ranking. A pari punti il posto è lo stesso. */
export function myPlace() {
  const { points } = view.ranking.find(r => r.id === view.me);
  return `Sei al ${view.ranking.findIndex(r => r.points === points) + 1}º posto con ${number(points)} punti`;
}

/** Punti appena fatti e posto in classifica: sta subito sotto l'esito, uguale in tutti i giochi. */
export function score(gain, { lead = '', none = 'Niente punti' } = {}) {
  return h('div.score', {}, h(`p.gain${gain ? '' : '.none'}`, {}, gain ? `${lead}+${number(gain)} punti` : none), h('p', {}, myPlace()));
}

/**
 * Classifica dei giocatori, da righe { id, name, points } già in ordine. A pari punti il posto è lo stesso.
 * detail(riga) aggiunge una riga piccola sotto al nome.
 */
export function ranking(rows, detail = () => null) {
  return h('ol.ranking', {}, rows.map(r => {
    const place = rows.findIndex(x => x.points === r.points) + 1;
    const more = detail(r);
    return h(`li${place === 1 && r.points ? '.first' : ''}${r.id === view.me ? '.me' : ''}`, {}, h('i', {}, String(place)),
      h('div', {}, who(r.name), more ? h('small', {}, more) : null), h('b', {}, number(r.points)));
  }));
}

/** Perché il gioco è finito prima del tempo, se è così. */
export const cutShort = () => (view.stopped ? h('p.hint', {}, view.stopped === 'host' ? "L'host ha chiuso il gioco prima della fine." : 'Siete rimasti in troppo pochi: il gioco finisce qui.') : null);

/**
 * L'ultima schermata di un gioco: chi ha più punti, la classifica, poi il resto. nickname(tanti) è il soprannome che il gioco dà a
 * chi vince.
 */
export function finalScreen(nickname, ...more) {
  const { standings } = view;
  const [{ points }] = standings;
  const winners = standings.filter(r => r.points === points);
  const end = endBar();
  return {
    el: h('section.final', {}, points ? [
      h('p.title', {}, winners.length > 1 ? 'Vincono a pari punti' : 'Vince la partita'),
      h('div.podium', {}, winners.map(w => tint(h('h1', {}, w.name), w.name))),
      h('p.nickname', {}, nickname(winners.length > 1)),
    ] : h('p.title', {}, 'Nessuno ha fatto punti'), cutShort(), ranking(standings), more, end.el),
    update: end.update,
  };
}

/** Fine di un gioco, sempre in fondo allo schermo: l'host passa al prossimo della scaletta, o riporta tutti in lobby. */
export function endBar() {
  const { following, total } = view;
  const from = view.position;
  const toLobby = () => act('lobby');
  const closing = total ? 'Classifica totale' : 'Torna alla lobby';
  const go = h('button.big', { type: 'button', onclick: following ? () => act('nextGame', { from }) : toLobby },
    following ? `Prossimo gioco: ${following}` : closing);
  const stop = following ? h('button.link', { type: 'button', onclick: toLobby }, total ? 'Chiudi qui e vai alla classifica totale' : closing) : null;
  const wait = h('p.hint');
  return {
    el: h('footer.end', {}, go, wait, stop),
    update() {
      go.hidden = !isHost();
      if (stop) stop.hidden = !isHost();
      wait.hidden = isHost();
      wait.textContent = following ? `Poi si gioca a ${following}: aspettiamo ${hostName()}.` : `Aspettiamo ${hostName()} per ${total ? 'la classifica totale' : 'tornare in lobby'}.`;
    },
  };
}

export async function leave() {
  // Senza rete si esce lo stesso: il server se ne accorge dal silenzio.
  await Promise.race([act('leave', {}, { quiet: true }), new Promise(r => setTimeout(r, 1500))]);
  exit();
}
