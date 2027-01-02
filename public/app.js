import { company, icon, surprise } from '/art.js';
import { h } from '/dom.js';
import { GAMES } from '/games/index.js';
import { invitation } from '/invite.js';
import { ask, howTo, showRules } from '/menu.js';
import { musicButton, setMusic } from '/music.js';
import { request } from '/net.js';
import { act, dock, enter, hostName, isHost, number, ranking, readyBar, screen, tint, toast, view, who } from '/room.js';
import { play } from '/sound.js';
import { theme } from '/theme.js';
import { forgetTv, describeTv, joinTv, tvHome, tvSession } from '/tv.js';
import { nightTrack } from '/tv-parts.js';

/**
 * Ingresso, scelta dei giochi, stanza e classifica totale, con l'identità della Game Room. Dentro un gioco le schermate e
 * l'identità sono quelle di games/.
 */

const app = document.getElementById('app');
const params = new URLSearchParams(location.search);

// ------------------------------------------------------------------ sessione

/** Se da quando la pagina è aperta si è già giocato. */
let played = false;
let session = parseSession(stored());

function stored() {
  try { return localStorage.getItem('game-room') ?? ''; } catch { return ''; }
}

function parseSession(text) {
  const [room, token] = text.split('.');
  return room && token ? { room, token } : null;
}

function setSession(next) {
  session = next;
  try {
    if (next) localStorage.setItem('game-room', `${next.room}.${next.token}`);
    else localStorage.removeItem('game-room');
  } catch { /* navigazione privata: la sessione vive solo in questa scheda */ }
}

function connect() {
  enter(session, { describe, onGone: goHome });
}

/** Quale schermata serve per questa vista: vedi enter. */
function describe(v) {
  if (v.phase === 'TOTAL') return { key: 'TOTAL', build: totalScreen, announce: ['Totale!', 'Chi ha vinto la serata?'] };
  if (!v.game) return { key: 'LOBBY', build: lobbyScreen };
  played = true;
  const game = GAMES[v.game];
  const look = { skin: v.game, game };
  if (v.phase === 'INTRO') return { key: `${v.position}/INTRO`, build: introScreen, ...look };
  return { key: `${v.position}/${game.key(v)}`, build: game.screens[v.phase], announce: game.announce(v), ...look };
}

function goHome(message) {
  played = false;
  document.body.classList.remove('tv');
  setSession(null);
  setMusic(theme);
  app.replaceChildren(homeScreen());
  if (message) toast(message);
}

// ------------------------------------------------------------------ ingresso

/** L'ingresso. Chi arriva da un invito scrive solo il nome, o fa da schermo comune: la stanza c'è già, crearne un'altra non c'entra. */
function homeScreen() {
  const invited = (new URLSearchParams(location.search).get('room') ?? '').toUpperCase();
  let savedName = '';
  try { savedName = localStorage.getItem('game-room-name') ?? ''; } catch { /* niente nome precompilato */ }
  const name = h('input', { id: 'name', maxLength: 14, value: savedName, autocomplete: 'nickname', placeholder: 'Come ti chiami?' });
  const code = h('input.code', { id: 'code', maxLength: 4, value: invited, autocomplete: 'off', autocapitalize: 'characters', placeholder: 'ABCD' });
  let going = false;
  const go = async (path, body, enter = joined => { setSession(joined); connect(); }) => {
    // Un doppio tocco creerebbe due stanze, o direbbe che il nome è già preso: da noi.
    if (going) return;
    if (body.room === '') {
      toast('Scrivi il codice della stanza');
      code.focus();
      return;
    }
    going = true;
    try {
      const joined = await request('POST', path, { name: name.value, ...body });
      try { localStorage.setItem('game-room-name', name.value.trim()); } catch { /* facoltativo */ }
      if (location.search) history.replaceState(null, '', '/');
      enter(joined);
    } catch (e) {
      // Invito scaduto: si torna all'ingresso normale, con il nome già scritto.
      if (invited && e.status === 404) {
        history.replaceState(null, '', '/');
        try { localStorage.setItem('game-room-name', name.value.trim()); } catch { /* facoltativo */ }
        app.replaceChildren(homeScreen());
        toast('Questa stanza non esiste più');
        return;
      }
      toast(e.status ? e.message : 'Il server non risponde');
      if (path !== '/api/watch' && !name.value.trim()) name.focus();
    } finally {
      going = false;
    }
  };
  const join = h(invited ? 'button.big' : 'button.second', { type: 'submit' }, 'Entra');
  const create = h('button.big', { type: 'button', onclick: () => go('/api/create', {}) }, 'Crea una stanza');
  const toTv = h('button.to-tv', { type: 'button', title: 'Da un PC o una TV: la partita in grande, mentre si gioca dai telefoni',
    onclick: () => (invited ? go('/api/watch', { room: invited }, joined => watch({ ...joined, screen: true })) : openTv()) }, icon('tv'), 'Schermo comune');
  return h('form.home', { onsubmit: e => { e.preventDefault(); go('/api/join', { room: code.value }); } }, musicButton(),
    h('div.poster', {}, company(), h('h1.logo', {}, 'Game Room'), h('p.tagline', {}, invited ? `Ti hanno invitato nella stanza ${invited}` : 'Una stanza, tanti giochi')),
    h('label', { for: 'name' }, 'Il tuo nome'), name,
    invited ? [join, toTv] : [create, h('p.either', {}, 'oppure'), h('label', { for: 'code' }, 'Codice della stanza'), h('div.join', {}, code, join), toTv]);
}

/** Da un PC o una TV: lo schermo grande per tutti, che non è un giocatore. */
function openTv() {
  setMusic(theme);
  app.replaceChildren(tvHome({ back: () => goHome(), connect: watch }));
}

function watch(screen) {
  joinTv(screen, { describe: v => describeTv(v, totalScreen), onGone: goHome });
}

// ------------------------------------------------------------------ lobby

/** Nomi in una frase: "Ada, Leo e Vi". */
const names = list => new Intl.ListFormat('it').format(list);

/**
 * La stanza. Tutti hanno due schede: "Invita", con il QR, così ognuno può far entrare il prossimo, e "Giochi", dove l'host li
 * sceglie o li fa votare mentre arrivano gli altri. I giocatori restano a vista in entrambe.
 */
function lobbyScreen() {
  // All'inizio serve il QR; tornando da una partita ci sono già tutti.
  let tab = played ? 'games' : 'invite';
  const show = next => { tab = next; screen.update(); window.scrollTo(0, 0); };
  const tabButton = (name, sign, text) => h('button', { type: 'button', role: 'tab', id: `tab-${name}`, 'aria-controls': `panel-${name}`, onclick: () => show(name) }, icon(sign), text);
  const tabs = h('div.lobby-tabs', { role: 'tablist' }, tabButton('invite', 'phone', 'Invita'), tabButton('games', 'dice', 'Giochi'));

  const invite = h('div.invite');
  showInvite(invite);
  const invitePanel = h('div.panel', { id: 'panel-invite', role: 'tabpanel', 'aria-labelledby': 'tab-invite' }, invite);
  const games = gamesPanel();
  const gamesBox = h('div.panel', { id: 'panel-games', role: 'tabpanel', 'aria-labelledby': 'tab-games' }, games.el);

  const count = h('h2');
  const list = h('ul.players');
  const people = h('div.people', {}, count, list);
  const status = h('p.hint', { 'aria-live': 'polite' });
  const start = h('button.big', { type: 'button', onclick: () => act('start') }, 'Si comincia');
  const fill = h('button.second', { type: 'button', onclick: () => act('addBots', { count: view.missing }) });

  const player = p => h(`li${p.connected ? '' : '.away'}`, {}, tint(h('div', {}, h('b', {}, p.name),
    p.id === view.host ? h('small', {}, 'host') : p.bot ? h('small', {}, 'bot') : p.connected ? null : h('small', {}, 'non in linea'),
    isHost() && p.id !== view.me
      ? h('button.remove', { type: 'button', 'aria-label': `Rimuovi ${p.name}`, onclick: () => (p.bot ? act('remove', { player: p.id })
        : ask({ title: `Tolgo ${p.name} dalla stanza?`, text: 'Può rientrare con lo stesso codice.', yes: `Sì, togli ${p.name}`, run: () => act('remove', { player: p.id }) })) }, icon('close'))
      : null), p.name));

  let shown = '';
  const el = h('section.lobby', {},
    h('div.room', {}, h('span', {}, 'Stanza'), h('strong', {}, view.code)),
    tabs, invitePanel, people, gamesBox, h('footer.launch', {}, status, fill, start));
  return {
    el,
    update() {
      const host = isHost();
      const { problem, missing, playlist, voting } = view;
      const empty = !playlist.length;
      tabs.children[1].lastChild.data = voting ? 'Vota' : 'Giochi';
      // Si arriva sul QR: il pallino ricorda a chi può farlo che mancano i giochi.
      tabs.children[1].classList.toggle('todo', empty && (host || voting));
      for (const b of tabs.children) b.setAttribute('aria-selected', String(b.id === `tab-${tab}`));
      invitePanel.hidden = tab !== 'invite';
      gamesBox.hidden = tab !== 'games';

      const key = JSON.stringify([view.players, view.host]);
      if (key !== shown) {
        shown = key;
        count.textContent = view.players.length === 1 ? 'Per ora ci sei solo tu' : `Siete in ${view.players.length}`;
        list.replaceChildren(...view.players.map(player), ...(host && view.players.length < 20
          ? [h('li', {}, h('button.add', { type: 'button', onclick: () => act('addBots', { count: 1 }) }, icon('plus'), 'Bot'))] : []));
      }
      games.update();

      const away = view.players.filter(p => !p.connected).map(p => p.name);
      start.hidden = !host;
      start.disabled = !!problem;
      start.classList.toggle('unready', !problem && away.length > 0);
      fill.hidden = !host || !missing;
      fill.textContent = missing === 1 ? 'Aggiungi un bot' : `Aggiungi ${missing} bot`;
      status.textContent = empty && !voting && !host ? `${hostName()} sta scegliendo i giochi`
        : problem ?? (away.length ? `${names(away)} non ${away.length === 1 ? 'è' : 'sono'} in linea`
          : host ? `Tutti in linea. Si gioca a ${names([...playlist, ...(view.closing?.pick ? [view.closing.pick] : [])].map(g => g.name))}`
          : `Quando ci siete tutti, ${hostName()} fa partire i giochi.`);
    },
  };
}

/** Quando esce ogni posto della classifica totale, dall'ultimo al primo, e quando parte il rullo. In tanti gli ultimi escono in fretta. */
const NIGHT_START_MS = 2000;
const ROLL_MS = 1200;
function nightReveal(count) {
  const quick = Math.max(350, Math.min(900, 6000 / count));
  let at = NIGHT_START_MS;
  // left sono i posti che mancano dopo questo: il podio si fa aspettare.
  const steps = Array.from({ length: count }, (_, k) => {
    const left = count - 1 - k;
    if (k) at += left === 0 ? 2600 : left < 3 ? 1500 : quick;
    return at;
  });
  return { steps, rollAt: at - ROLL_MS };
}

/** Dopo l'ultimo gioco, se se ne sono fatti almeno due: i nomi escono dall'ultimo al primo, coi soprannomi vinti nei giochi. */
function totalScreen() {
  const { games, ids, rows, sinceMs } = view;
  const winners = rows.filter(r => r.points === rows[0].points).map(r => r.name);
  const podium = h('div.podium', {}, winners.map(name => tint(h('h1', {}, name), name)));
  const list = ranking(rows, r => [r.won.length ? h('b', {}, r.won.map(id => GAMES[id].nickname(false)).join(' · ')) : null,
    h('span.each', {}, ids.map((id, k) => h('span', { title: games[k] }, h('i', { 'data-skin': id, role: 'img', 'aria-label': games[k] }, GAMES[id].cover()), number(r.each[k]))))]);
  list.classList.add('medals');
  for (const li of list.children) li.classList.add(['gold', 'silver', 'bronze'][li.firstChild.textContent - 1] ?? 'none');
  const footer = dock(h('footer.end'));
  const back = h('button.big', { type: 'button', onclick: () => act('lobby') }, 'Torna alla lobby');
  const wait = h('p.hint');
  footer.append(back, wait);

  /** A pari punti si esce insieme. Prima l'ultimo posto. */
  const groups = [...new Set(rows.map(r => r.points))].reverse().map(points => [...list.children].filter((_, k) => rows[k].points === points));
  const show = (group, first) => {
    for (const li of group) li.classList.remove('unknown');
    if (first) { podium.classList.remove('unknown'); footer.hidden = false; }
    if (first) window.scrollTo({ top: 0, behavior: 'smooth' });
    else group[0].scrollIntoView({ block: 'center', behavior: 'smooth' });
    play(first ? 'fanfare' : 'pop');
  };
  const timers = [];
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const { steps, rollAt } = nightReveal(groups.length);
    steps.forEach((at, k) => {
      if (at <= sinceMs) return;
      for (const el of [...groups[k], ...(k === steps.length - 1 ? [podium] : [])]) el.classList.add('unknown');
      timers.push(setTimeout(show, at - sinceMs, groups[k], k === steps.length - 1));
    });
    footer.hidden = steps.at(-1) > sinceMs;
    if (rollAt > sinceMs) timers.push(setTimeout(play, rollAt - sinceMs, 'roll'));
  }
  return {
    el: h('section.overall', {}, h('p.title', {}, 'Classifica totale'), podium, list,
      h('p.hint', {}, 'La somma dei punti di tutti i giochi.'),
      footer),
    close: () => timers.forEach(clearTimeout),
    update() {
      back.hidden = !isHost();
      wait.hidden = isHost();
      wait.textContent = `Aspettiamo ${hostName()} per tornare in lobby.`;
    },
  };
}

/** Un gioco per cui si è in troppo pochi si mette in scaletta lo stesso, ma in grigio: per partire bisogna che arrivi qualcuno. */
const short = game => view.players.length < game.minPlayers;
/** Il finale a sorpresa, nella lista come gli altri. L'id è quello che usa la stanza. */
const SURPRISE = { id: 'surprise', name: 'A sorpresa', tagline: 'Quale sarà si scopre alla fine', minPlayers: 1 };
const least = game => `Da ${game.minPlayers} giocatori`;

/** Le durate arrivano solo quando si è abbastanza: dipendono da quanti sono in linea. */
const timed = games => games.every(g => g.estimate !== null);
const minutes = ms => Math.max(1, Math.round(ms / 60_000));
/** Quanto durano in tutto, al minimo e al massimo, divisi per share. */
const bounds = (estimates, share = 1) => ['min', 'max'].map(key => minutes(estimates.reduce((sum, e) => sum + e[key], 0) / share));
/** «8-21», o dentro una frase «tra 8 e 21». */
const span = (...args) => [...new Set(bounds(...args))].join('-');
const between = (...args) => {
  const [min, max] = bounds(...args);
  return min === max ? `circa ${max}` : `tra ${min} e ${max}`;
};
const estimates = games => games.map(g => g.estimate);

/**
 * A cosa si gioca. L'host sceglie i giochi e li mette in ordine trascinandoli, oppure li fa votare; gli altri vedono cosa si
 * gioca, o votano.
 */
function gamesPanel() {
  const title = h('h2');
  const note = h('p.note');
  const line = h('ol.lineup');
  const othersTitle = h('h2', {}, 'Aggiungi');
  const posters = h('ol.games');
  // Il finale non si trascina: sta sempre in fondo.
  const closer = view.closing && closingPanel();
  const dialogs = h('div');
  const panels = new Map();
  const panel = id => {
    if (!panels.has(id)) {
      panels.set(id, settingsPanel(id));
      dialogs.append(panels.get(id).el);
    }
    return panels.get(id);
  };
  const mode = (on, name, text) => h('button', { type: 'button', onclick: () => act('voting', { on }) }, h('b', {}, name), h('span', {}, text));
  const modes = h('div.who-picks', { role: 'group', 'aria-label': 'Chi sceglie i giochi' },
    mode(false, 'Scelgo io', 'Decidi giochi e ordine'), mode(true, 'Si vota', 'Decide la maggioranza'));

  // Una durata vale per tutti i giochi. Con dei numeri cambiati a mano non ne risulta scelta nessuna.
  const lengths = [['short', 'Corta', 'Una veloce'], ['medium', 'Media', 'La solita'], ['long', 'Lunga', 'Con calma']].map(([length, name, text]) => {
    const time = h('span');
    return { length, name, text, time, el: h('button', { type: 'button', onclick: () => act('length', { length }) }, h('b', {}, name), time) };
  });
  const lengthTitle = h('h2', { id: 'length-title' }, 'Quanto giocate');
  const lengthPicker = h('div.who-picks.three', { role: 'group', 'aria-labelledby': 'length-title' }, lengths.map(l => l.el));
  const paintLengths = lined => {
    const counted = lined.length ? [...lined, ...ending()] : view.games.filter(g => !short(g));
    const custom = counted.some(g => g.resized);
    for (const { length, text, time, el } of lengths) {
      const each = counted.map(g => g.lengths[length]);
      time.textContent = !timed(counted) ? text : lined.length ? `${span(each)} min` : `${span(each, each.length)} min/gioco`;
      el.setAttribute('aria-pressed', String(!custom && view.length === length));
    }
    const long = custom ? 'su misura' : lengths.find(l => l.length === view.length).name.toLowerCase();
    summary.textContent = `${view.voting ? 'Si vota' : 'Scelgo io'}, durata ${long}, pomodori ${view.throws ? 'accesi' : 'spenti'}`;
  };

  const throwing = h('button.toggle.throwing', { type: 'button', role: 'switch', onclick: () => act('throws', { on: !view.throws }) }, icon('tomato'),
    h('span', {}, h('b', {}, 'Pomodori e reazioni'), h('small', {}, 'Durante i giochi ci si disturba a vicenda')), h('i', { 'aria-hidden': 'true' }));

  /** Le impostazioni che valgono per tutta la serata stanno in una riga, che le riassume e le apre. */
  const summary = h('small');
  const box = h('div.evening-box', { id: 'evening', hidden: true }, modes, lengthTitle, lengthPicker, throwing);
  const setup = h('button.evening', { type: 'button', 'aria-expanded': 'false', 'aria-controls': 'evening', onclick: () => {
    box.hidden = !box.hidden;
    setup.setAttribute('aria-expanded', String(!box.hidden));
  } }, icon('sliders'), h('span', {}, h('b', {}, 'Impostazioni della serata'), summary));

  // Scelte e voti cambiano subito sul telefono: più tocchi di fila non devono aspettare il server.
  /** Il finale, se è acceso. */
  const ending = () => (view.closing?.pick ? [view.closing.pick] : []);
  let ids = [];
  let mine = new Set();
  let sending = 0;
  let dragging = false;
  const send = async (type, games) => {
    paint();
    sending++;
    await act(type, { games });
    if (--sending === 0) screen?.update?.();
  };
  const choose = next => { ids = next; send('choose', ids); };
  const vote = id => {
    if (!mine.delete(id)) mine.add(id);
    send('ballot', [...mine]);
  };
  const move = (id, to) => {
    const next = ids.filter(x => x !== id);
    next.splice(Math.max(0, to), 0, id);
    if (next.join() !== ids.join()) choose(next);
  };

  const tool = (game, name, label, onclick) => h('button.tool', { type: 'button', 'aria-label': `${label}: ${game.name}`, title: label, onclick }, icon(name));
  const settings = game => (isHost() && game.settings.length ? tool(game, 'sliders', 'Impostazioni', () => panel(game.id).open()) : null);

  /** Si trascina dalla maniglia; le altre righe si spostano per fare posto. Con la tastiera si usano le frecce. */
  const drag = (id, row) => e => {
    if (e.button || ids.length < 2) return;
    e.preventDefault();
    const grip = e.currentTarget;
    grip.setPointerCapture(e.pointerId);
    const rows = [...line.children];
    const from = rows.indexOf(row);
    const step = rows[1].offsetTop - rows[0].offsetTop;
    let to = from;
    dragging = true;
    row.classList.add('dragged');
    const slide = ev => {
      const dy = Math.max(-from * step, Math.min((rows.length - 1 - from) * step, ev.clientY - e.clientY));
      to = from + Math.round(dy / step);
      row.style.transform = `translateY(${dy}px) scale(1.02)`;
      rows.forEach((r, k) => {
        if (r !== row) r.style.transform = k > from && k <= to ? `translateY(${-step}px)` : k < from && k >= to ? `translateY(${step}px)` : '';
      });
    };
    const drop = ev => {
      grip.removeEventListener('pointermove', slide);
      dragging = false;
      line.classList.add('settling');
      row.classList.remove('dragged');
      for (const r of rows) r.style.transform = '';
      if (ev.type === 'pointerup') move(id, to);
      paint();
      requestAnimationFrame(() => line.classList.remove('settling'));
    };
    grip.addEventListener('pointermove', slide);
    grip.addEventListener('pointerup', drop, { once: true });
    grip.addEventListener('pointercancel', drop, { once: true });
  };

  // Righe e manifesti restano gli stessi: rifarli a ogni voto farebbe ripartire le animazioni.
  const rows = new Map(view.games.map(game => {
    const { id, name } = game;
    const order = h('i');
    const detail = h('span');
    const tools = h('div.tools');
    const row = h('li', { 'data-skin': id });
    const grip = h('button.grip', {
      type: 'button', title: 'Trascina per cambiare ordine', onpointerdown: drag(id, row),
      onkeydown: e => {
        const delta = { ArrowUp: -1, ArrowDown: 1 }[e.key];
        if (!delta) return;
        e.preventDefault();
        move(id, ids.indexOf(id) + delta);
        grip.focus();
      },
    }, icon('grip'));
    row.append(grip, order, h('div.art', {}, GAMES[id].cover()), h('div.about', {}, h('b', {}, name), detail), tools);
    return [id, { row, grip, order, detail, tools }];
  }));
  const cards = new Map([...view.games, ...(view.closing?.games ?? []), SURPRISE].map(({ id, name, tagline }) => {
    const few = h('em.least');
    const voters = h('div.voters');
    const tools = h('div.tools');
    // Si tocca tutta la scheda; il pulsante dice cosa succede, e serve a tastiera e lettori di schermo.
    const el = h('li.game', { 'data-skin': id, onclick: e => { if (!e.target.closest('button')) tools.querySelector('.want')?.click(); } }, h('div.art', {}, (GAMES[id]?.cover ?? surprise)()),
      h('div.about', {}, h('b', {}, name), h('span', {}, tagline), few), voters, tools,
      GAMES[id] && h('button.rules', { type: 'button', 'aria-label': `Come si gioca a ${name}`, title: 'Come si gioca', 'aria-haspopup': 'dialog', onclick: () => showRules({ id, name, worth: [...view.games, ...(view.closing?.games ?? [])].find(g => g.id === id)?.worth }, GAMES[id]) }, icon('help')));
    return [id, { el, few, voters, tools }];
  }));

  const place = (list, elements) => {
    if (elements.length !== list.children.length || elements.some((el, k) => list.children[k] !== el)) list.replaceChildren(...elements);
  };
  const paintRow = (game, k) => {
    const { row, grip, order, detail, tools } = rows.get(game.id);
    row.classList.toggle('short', short(game));
    grip.hidden = ids.length < 2;
    grip.setAttribute('aria-label', `Sposta ${game.name}, ${k + 1} di ${ids.length}`);
    order.hidden = ids.length < 2;
    order.textContent = String(k + 1);
    const summary = GAMES[game.id].summary?.(valuesOf(game)) ?? game.tagline;
    detail.textContent = short(game) ? least(game) : timed([game]) ? `${span(estimates([game]))}\u00a0min, ${summary.toLowerCase()}` : summary;
    tools.replaceChildren(...[settings(game), tool(game, 'close', 'Togli', () => choose(ids.filter(id => id !== game.id)))].filter(Boolean));
  };
  /** I voti di un gioco e il pulsante per votarlo. */
  const paintVotes = (game, voters, tools) => {
    const wanted = mine.has(game.id);
    const people = view.players.filter(p => (p.id === view.me ? wanted : game.voters.includes(p.id)));
    voters.replaceChildren(h('strong', {}, people.length === 1 ? '1 voto' : `${people.length} voti`), ...people.map(p => who(p.name)));
    tools.replaceChildren(...[h('button.want', { type: 'button', 'aria-pressed': String(wanted), 'aria-label': `Vota ${game.name}`, onclick: () => vote(game.id) },
      wanted ? [icon('check'), 'Votato'] : 'Vota'), settings(game)].filter(Boolean));
  };
  const adder = (game, onclick) => h('button.want', { type: 'button', 'aria-label': `Aggiungi ${game.name}`, onclick }, icon('plus'));
  /** Il pulsante di un finale: lo sceglie al posto di quello di prima, o lo toglie se è già scelto. */
  const finalist = game => {
    if (view.closing.pick?.id !== game.id) return adder(game, () => act('closing', { games: game === SURPRISE ? view.closing.games.map(g => g.id) : [game.id] }));
    return h('button.want', { type: 'button', 'aria-pressed': 'true', 'aria-label': `Togli ${game.name}`, onclick: () => act('closing', { games: [] }) }, icon('check'));
  };
  const paintCard = game => {
    const { el, few, voters, tools } = cards.get(game.id);
    el.classList.toggle('short', short(game));
    el.classList.toggle('votes', view.voting);
    el.classList.toggle('adds', !view.voting && isHost());
    el.classList.toggle('touch', view.voting || isHost());
    el.classList.toggle('picked', !view.voting && isHost() && view.closing?.pick?.id === game.id);
    few.hidden = !short(game);
    few.textContent = least(game);
    voters.hidden = !view.voting;
    if (view.voting) paintVotes(game, voters, tools);
    else tools.replaceChildren(...(isHost() ? [view.games.some(g => g.id === game.id) ? adder(game, () => choose([...ids, game.id])) : finalist(game)] : []));
  };
  const paint = () => {
    if (dragging) return;
    const find = id => view.games.find(g => g.id === id);
    const arranging = isHost() && !view.voting;
    const lined = arranging ? ids.map(find) : [];
    // Votando i manifesti restano fermi, per non spostare i pulsanti sotto le dita.
    const shownGames = view.voting ? view.games : arranging ? view.games.filter(g => !ids.includes(g.id)) : ids.map(find);
    lined.forEach(paintRow);
    paintLengths(lined);
    shownGames.forEach(paintCard);
    place(line, lined.map(g => rows.get(g.id).row));
    place(posters, shownGames.map(g => cards.get(g.id).el));
    othersTitle.hidden = !lined.length || !shownGames.length;
    const evening = [...lined, ...ending()];
    if (closer) {
      const finals = closer.games();
      finals.forEach(paintCard);
      place(closer.posters, finals.map(g => cards.get(g.id).el));
      closer.update();
    }
    // La durata di tutta la serata la vedono tutti, non solo chi sceglie.
    const playing = [...ids.map(find), ...ending()];
    title.textContent = view.voting ? 'A cosa volete giocare?' : lined.length && evening.length > 1 ? (timed(evening) ? `In scaletta, ${between(estimates(evening))} min` : 'In scaletta')
      : ids.length ? (!arranging && timed(playing) ? `Si gioca, ${between(estimates(playing))} min` : 'Si gioca a') : arranging ? 'Scegli i giochi' : 'Ancora nessun gioco';
    note.textContent = view.voting ? standing()
      : !arranging ? '' : lined.length > 1 ? 'Trascina i giochi per cambiare ordine.' : '';
    note.hidden = !note.textContent;
  };
  const standing = () => {
    const { majority } = view;
    const people = view.players.filter(p => !p.bot).length;
    const votes = `${majority === 1 ? '1 voto' : `${majority} voti`} su ${people}`;
    const played = view.playlist.map(({ id }) => view.games.find(g => g.id === id));
    if (!played.length) return `Vota tutti quelli che vuoi. Si giocano quelli con almeno ${votes}. Se nessuno ci arriva, il più votato o i più votati a pari merito.`;
    const evening = [...played, ...ending()];
    const time = timed(evening) ? ` (${span(estimates(evening))} min)` : '';
    const list = `${names(evening.map(g => g.name))}${time}`;
    return played[0].voters.length >= majority ? `Si gioca a ${list}.` : `Per ora si gioca a ${list}, ma nessun gioco ha ancora ${votes}.`;
  };

  let shown = '';
  return {
    el: h('div.playlist', {}, setup, box, title, note, line, othersTitle, posters, closer?.el, dialogs),
    update() {
      for (const p of panels.values()) p.update();
      setup.hidden = !isHost();
      if (!isHost()) box.hidden = true;
      throwing.setAttribute('aria-checked', String(view.throws));
      [...modes.children].forEach((b, k) => b.setAttribute('aria-pressed', String(view.voting === (k === 1))));
      if (!sending) {
        ids = view.playlist.map(g => g.id);
        mine = new Set([...view.games, ...(view.closing?.games ?? [])].filter(g => g.voters.includes(view.me)).map(g => g.id));
      }
      const key = JSON.stringify([view.players.length, view.games, view.closing, ids, view.playlist, view.host, view.length, view.throws, view.voting, view.voting && view.players, [...mine]]);
      if (key === shown || dragging) return;
      shown = key;
      paint();
    },
  };
}

/**
 * Il Gran Finale, sempre in fondo a tutti i giochi: le schede tra cui scegliere o votare. Se ne fa uno solo: quello scelto resta al suo posto,
 * segnato, e si toglie ritoccandolo. Chi non sceglie vede solo quello.
 */
function closingPanel() {
  const note = h('p.note');
  const posters = h('ol.games');
  const el = h('section.closing', {}, h('h2', {}, 'Gran Finale'), note, posters);
  return {
    el, posters,
    /** I finali da mostrare. */
    games() {
      const { games, pick } = view.closing;
      if (view.voting) return games;
      if (!isHost()) return pick ? [pick] : [];
      return games.length > 1 ? [...games, SURPRISE] : games;
    },
    update() {
      el.hidden = !this.games().length;
      note.textContent = view.voting ? 'Se ne fa uno solo, se più della metà ne vota almeno uno: il più votato, e a pari voti si estrae.' : 'Uno solo, dopo tutti i giochi: in ballo ci sono i punti vinti prima.';
    },
  };
}

/** Il menu di un gioco: copertina, regole in breve e chi è pronto. */
function introScreen() {
  const game = GAMES[view.game];
  const { name, tagline } = view.intro;
  const bar = readyBar();
  return {
    el: h('section.opening', {}, nightTrack(), h('div.poster', {}, game.cover(), h('h1.logo', {}, name), h('p.tagline', {}, tagline)),
      howTo(game, view.worth), bar.list, bar.el),
    update: bar.update,
  };
}

const valuesOf = game => Object.fromEntries(game.settings.map(s => [s.key, s.value]));

/** Impostazioni di un gioco, nel pannello che sale dal basso. Lo vede solo l'host. */
function settingsPanel(id) {
  const titleId = `settings-${id}`;
  const title = h('h2', { id: titleId });
  const length = h('p.length');
  const body = h('div.groups');
  const reset = h('button.link', { type: 'button', onclick: () => send('resetSettings') }, 'Ripristina');
  const dialog = h('dialog.settings', { 'data-skin': id, 'aria-labelledby': titleId, onclick: e => { if (e.target === dialog) dialog.close(); } },
    h('div.sheet-body', {},
      h('div.settings-head', {}, title, reset),
      body,
      h('div.settings-foot', {}, length, h('button.big', { type: 'button', onclick: () => dialog.close() }, 'Fatto'))));
  let rows = null;
  let pending = 0;

  const send = async (type, payload) => {
    pending++;
    await act(type, { game: id, ...payload }, { quiet: true });
    if (--pending === 0) screen?.update?.();
  };
  const row = s => {
    let value = s.value;
    // Cambia con la durata scelta e quando entra qualcuno.
    let { initial } = s;
    const output = h('b', { 'aria-live': 'polite' });
    const button = (name, delta) => h('button', {
      type: 'button', 'aria-label': `${s.group}, ${s.label}: ${delta > 0 ? 'aumenta' : 'riduci'}`,
      // Il valore cambia subito: più tocchi di fila non devono aspettare il server.
      onclick: () => {
        set(Math.max(s.min, Math.min(s.max, value + delta)));
        send('setting', { key: s.key, value });
      },
    }, icon(name));
    const less = button('minus', -s.step);
    const more = button('plus', s.step);
    const el = h('div.rule', {}, h('span', {}, s.label), h('div.stepper', {}, less, output, more));
    const set = (next, usual = initial) => {
      value = next;
      initial = usual;
      output.textContent = s.unit ? `${value} ${s.unit}` : String(value);
      less.disabled = value <= s.min;
      more.disabled = value >= s.max;
      el.classList.toggle('changed', value !== initial);
    };
    set(value);
    return { el, set };
  };
  const update = () => {
    const game = view.games?.find(g => g.id === id);
    if (!game?.settings) { if (dialog.open) dialog.close(); return; }
    const { settings } = game;
    if (!rows) {
      rows = settings.map(row);
      title.textContent = game.name;
      body.replaceChildren(...[...new Set(settings.map(s => s.group))].map(g =>
        h('section', {}, h('h3', {}, g), settings.map((s, k) => (s.group === g ? rows[k].el : null)))));
    }
    if (pending) return;
    const values = valuesOf(game);
    settings.forEach((s, k) => {
      rows[k].set(s.value, s.initial);
      rows[k].el.hidden = Object.entries(s.needs ?? {}).some(([key, min]) => values[key] < min);
    });
    reset.hidden = settings.every(s => s.value === s.initial);
    length.hidden = !timed([game]);
    length.textContent = length.hidden ? '' : `In ${view.players.filter(p => p.connected).length} dura ${between(estimates([game]))} minuti.`;
  };
  return { el: dialog, update, open() { update(); dialog.showModal(); } };
}

/** Il foglio di condivisione del telefono, o la copia dove non c'è. Servono entrambi https: sul Wi-Fi di prova resta il QR. */
function shareButton(url) {
  if (!navigator.share && !navigator.clipboard) return null;
  return h('button.small', {
    type: 'button',
    onclick: async () => {
      try {
        if (navigator.share) await navigator.share({ title: 'Game Room', text: `Entra nella stanza ${view.code}`, url });
        else { await navigator.clipboard.writeText(url); toast('Link copiato'); }
      } catch (e) {
        if (e.name !== 'AbortError') toast('Non riesco a condividere: copia il link qui sopra');
      }
    },
  }, icon('up'), h('span', {}, navigator.share ? 'Manda il link' : 'Copia il link'));
}

async function showInvite(box) {
  const { url, short, local, canvas } = await invitation(view.code);
  box.replaceChildren(h('div.qr', {}, canvas), h('p', {}, short), shareButton(url) ?? '',
    local ? h('p.hint', {}, 'Di prova: vale solo su questo computer') : '');
}

// ------------------------------------------------------------------ avvio

const invitedTo = params.get('room')?.toUpperCase();
if (session && invitedTo && invitedTo !== session.room) setSession(null);
if (invitedTo && invitedTo !== tvSession()?.room) forgetTv();
// Su un browser troppo vecchio il messaggio c'è già: vedi check.js.
if (!window.tooOld) {
  if (tvSession()) watch(tvSession());
  else if (params.has('schermo')) openTv();
  else if (session) connect();
  else {
    setMusic(theme);
    app.replaceChildren(homeScreen());
  }
}
