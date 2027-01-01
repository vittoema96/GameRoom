import { company, icon, surprise } from '/art.js';
import { h } from '/dom.js';
import { GAMES } from '/games/index.js';
import { invitation } from '/invite.js';
import { ask, howTo } from '/menu.js';
import { hush, musicOn, musicToggle } from '/music.js';
import { request } from '/net.js';
import { act, awaited, clock, enter, exit, finalScreen, hostName, toast, view } from '/room.js';
import { soundsOn, soundToggle, unlocked } from '/sound.js';
import { basic, fit, footer, people } from '/tv-parts.js';

/**
 * Lo schermo comune: un PC o una TV che tutti guardano, mentre si gioca dai telefoni. Non è un giocatore e non ha comandi; quello che
 * riceve dal server (screenView in src/game.js) non contiene segreti. Connessione, timer, musica e colori sono quelli di room.js.
 *
 * Un gioco aggiunge le sue schermate con `tv` nel suo oggetto, una funzione per fase come in `screens`, e i dati con screenPhase() sul
 * server. Per le fasi che mancano si vede quella di base. I pezzi comuni stanno in tv-parts.js.
 */

// ------------------------------------------------------------------ ingresso

const STORE = 'game-room-screen';

/** Resta nella scheda e non nel browser: sullo stesso computer un'altra scheda può giocare. */
export function tvSession() {
  try { return JSON.parse(sessionStorage.getItem(STORE)); } catch { return null; }
}

function remember(session) {
  try {
    if (session) sessionStorage.setItem(STORE, JSON.stringify(session));
    else sessionStorage.removeItem(STORE);
  } catch { /* ricaricando si sceglierà di nuovo la stanza */ }
}

/** Crea una stanza o si aggancia a una che c'è già. */
export function tvHome({ back, connect }) {
  const code = h('input.code', { id: 'tv-code', maxLength: 4, autocomplete: 'off', autocapitalize: 'characters', placeholder: 'ABCD' });
  let going = false;
  const go = async (path, body) => {
    if (going) return;
    going = true;
    try {
      connect({ ...await request('POST', path, body), screen: true });
    } catch (e) {
      toast(e.status ? e.message : 'Il server non risponde');
    } finally {
      going = false;
    }
  };
  return h('form.home', { onsubmit: e => { e.preventDefault(); go('/api/watch', { room: code.value }); } },
    h('div.poster', {}, company(), h('h1.logo', {}, 'Schermo comune'), h('p.tagline', {}, 'Questo schermo lo guardano tutti, si gioca dai telefoni')),
    h('button.big', { type: 'button', onclick: () => go('/api/create', { screen: true }) }, 'Crea la stanza'),
    h('p.either', {}, 'oppure'), h('label', { for: 'tv-code' }, 'Codice di una stanza già aperta'),
    h('div.join', {}, code, h('button.second', { type: 'submit' }, 'Collega')),
    h('button.link', { type: 'button', onclick: back }, 'Torna indietro'));
}

export function joinTv(session, { describe, onGone }) {
  remember(session);
  if (location.search) history.replaceState(null, '', '/');
  document.body.classList.add('tv');
  wakeTools();
  enter(session, { describe, onGone: message => {
    remember(null);
    onGone(message);
  } });
}

// ------------------------------------------------------------------ audio e pulsanti

const IDLE_MS = 3000;

const tool = (sign, name, run) => h('button', { type: 'button', title: name, 'aria-label': name, onclick: run }, icon(sign));
const sounds = soundToggle();
const music = musicToggle();
sounds.title = 'Suoni';
music.title = 'Musica';
const full = tool('expand', 'Schermo intero', () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}));
full.hidden = !document.fullscreenEnabled;
const leave = tool('door', 'Scollega questo schermo', () => ask({
  title: 'Scollegare questo schermo?', text: 'Sui telefoni non cambia niente.', yes: 'Sì, scollega', no: 'No, resta', run: leaveTv,
}));
document.body.append(h('div.tv-tools', {}, sounds, music, full, leave));

document.addEventListener('fullscreenchange', () => {
  const on = !!document.fullscreenElement;
  full.replaceChildren(icon(on ? 'shrink' : 'expand'));
  full.title = on ? 'Esci da schermo intero' : 'Schermo intero';
  full.setAttribute('aria-label', full.title);
});

/** I pulsanti e il puntatore si vedono solo mentre qualcuno muove il mouse, come in un video. */
let idle = null;
function wakeTools() {
  document.body.classList.remove('tv-idle');
  clearTimeout(idle);
  idle = setTimeout(() => document.body.classList.add('tv-idle'), IDLE_MS);
}
for (const event of ['pointermove', 'pointerdown', 'keydown']) document.addEventListener(event, wakeTools);

/** Il server sceglie un solo schermo da cui esce la musica, tra quelli che possono farlo. Si controlla spesso perché il permesso va e viene. */
let telling = false;
const unmute = h('div.tv-unmute', { hidden: true }, icon('mute'), 'Clicca qui per accendere l\'audio');
document.body.append(unmute);
async function checkAudio() {
  unmute.hidden = !view?.screen || unlocked() || !(soundsOn() || (musicOn() && !view.elsewhere));
  if (!view?.screen) return;
  hush(view.elsewhere);
  const ready = unlocked() && !document.hidden && musicOn();
  if (telling || ready === view.ready) return;
  telling = true;
  await act('ready', { ready }, { quiet: true });
  telling = false;
}
setInterval(checkAudio, 500);

function leaveTv() {
  act('leave', {}, { quiet: true });
  setTimeout(exit, 300);
}

// ------------------------------------------------------------------ schermate

/** Quale schermata serve: vedi enter in room.js. total è la classifica della serata, la stessa dei telefoni. */
export function describeTv(v, total) {
  if (v.phase === 'TOTAL') return { key: 'TOTAL', build: total, announce: ['Totale!', 'Chi ha vinto la serata?'] };
  if (!v.game) return { key: 'LOBBY', build: lobby };
  const game = GAMES[v.game];
  const own = game.tv?.[v.phase];
  const build = v.phase === 'INTRO' ? intro : own ?? (v.phase === 'FINAL' ? () => finalScreen() : () => basic());
  return { key: own ? `${v.position}/${game.key(v)}` : [v.position, v.phase, v.beat].join('/'), build, skin: v.game, game };
}

function lobby() {
  const invite = h('div.tv-invite', {}, h('p', {}, 'Inquadra per entrare'), h('div.qr'), h('strong', {}, view.code));
  invitation(view.code).then(({ canvas, short, local }) => {
    invite.children[1].append(canvas);
    invite.append(h('p', {}, local ? 'Di prova: vale solo su questo computer' : short.replace(/\/\?.*/, '')));
  });
  const count = h('h2');
  const list = people();
  const title = h('h2');
  const games = h('ul.tv-games');
  const status = h('p.tv-say', { 'aria-live': 'polite' });
  let shown = '';
  return {
    el: h('section.lobby.tv-lobby', {}, invite, h('div.tv-side', {}, h('div.tv-brand', {}, company(), h('h1', {}, 'Game Room')),
      h('div', {}, count, list.el), h('div', {}, title, games), status)),
    update() {
      const { players, voting, closing, problem } = view;
      count.textContent = !players.length ? 'Non c\'è ancora nessuno' : players.length === 1 ? 'Per ora c\'è una persona sola' : `Siete in ${players.length}`;
      list.update();
      const chosen = view.playlist.map(({ id }) => view.games.find(g => g.id === id));
      const evening = [...chosen, ...(closing?.pick ? [closing.pick] : [])];
      title.textContent = evening.length ? voting ? 'In testa' : 'Si gioca a' : 'Ancora nessun gioco';
      const votes = g => (voting ? g.voters.length : 0);
      const key = JSON.stringify(evening.map(g => [g.id, votes(g)]));
      if (key !== shown) {
        shown = key;
        games.classList.toggle('many', evening.length > 3);
        games.classList.toggle('crowd', evening.length > 8);
        games.replaceChildren(...evening.map(g => h('li', { 'data-skin': g.id }, (GAMES[g.id]?.cover ?? surprise)(), h('b', {}, g.name),
          votes(g) ? h('small', {}, votes(g) === 1 ? '1 voto' : `${votes(g)} voti`) : null)));
      }
      status.textContent = !players.length ? 'La prima persona che entra fa da host.'
        : voting && !evening.length ? 'Votate dai telefoni i giochi che volete fare.'
          : !evening.length ? `${hostName()} sta scegliendo i giochi.`
            : problem ? `${problem}.` : `Quando ci siete tutti, ${hostName()} fa partire i giochi.`;
    },
  };
}

/** Il menu di un gioco: copertina, regole e chi è pronto. */
function intro() {
  const game = GAMES[view.game];
  const foot = footer(() => (view.players.some(p => p.done) ? awaited() : 'Siete pronti?'));
  const el = h('section.opening.tv-intro', {}, h('div.tv-cover', {}, h('div.poster', {}, game.cover(), h('h1.logo', {}, view.intro.name), h('p.tagline', {}, view.intro.tagline)),
    h('div.tv-how', {}, clock(), howTo(game))), foot.el);
  // In tanti, o con un nome lungo, non ci starebbe tutto. Si rimisura quando arriva il carattere del gioco, che può essere più largo.
  const size = () => fit(el, '.tv-cover');
  requestAnimationFrame(() => { size(); document.fonts.ready.then(size); });
  return { el, update: foot.update };
}
