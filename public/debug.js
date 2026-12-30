import { h } from '/dom.js';
import { request } from '/net.js';

const $ = id => document.getElementById(id);
let game = null;
let state = null;

function fail(e) { $('error').textContent = e?.message ?? ''; }

async function create() {
  fail();
  const phones = Number($('phones').value);
  const bots = Math.min(Number($('bots').value), 20 - phones);
  const first = await request('POST', '/api/create', { name: 'Tu 1' });
  const tokens = [first.token];
  for (let k = 2; k <= phones; k++) {
    tokens.push((await request('POST', '/api/join', { room: first.room, name: `Tu ${k}` })).token);
  }
  if (bots) await request('POST', `/api/debug/${first.room}`, { type: 'addBots', count: bots });
  open({ room: first.room, tokens });
}

function open(next) {
  game = next;
  sessionStorage.setItem('game-room-debug', JSON.stringify(game));
  $('stage').replaceChildren(...game.tokens.map((token, k) => h('div.phone', {},
    h('p', {}, `Tu ${k + 1}${k ? '' : ' (host)'}`),
    h('div', {}, h('iframe', { src: `/?embed#${game.room}.${token}`, title: `Telefono ${k + 1}` })))));
  refresh();
}

async function refresh() {
  if (!game) return;
  try {
    state = await request('GET', `/api/debug/${game.room}`);
  } catch (e) {
    if (e.status === 404) {
      game = null;
      sessionStorage.removeItem('game-room-debug');
      fail(new Error('Stanza chiusa: avvia una nuova partita'));
    }
    return;
  }
  const seconds = state.remainingMs === null ? '' : ` · ${Math.ceil(state.remainingMs / 1000)} s`;
  const round = state.gameRound ? ` · round ${state.gameRound}` : '';
  $('status').textContent = `${state.code} · ${state.game ?? 'nessun gioco'}${round} · ${state.next ? `pausa prima di ${state.next}` : state.phase}${seconds}${state.paused ? ' (pausa)' : ''}`;
  $('pause').textContent = state.paused ? 'Riprendi' : 'Pausa';
  $('pause').dataset.op = state.paused ? 'resume' : 'pause';
  // I pulsanti cambiano solo col gioco: rifarli sempre annullerebbe un clic in corso.
  const phases = state.jumps.map(j => j.phase).join();
  if ($('jumps').dataset.phases !== phases) {
    $('jumps').dataset.phases = phases;
    $('jumps').replaceChildren('Vai a:', ...state.jumps.map(({ phase, label }) => h('button', { type: 'button', 'data-op': 'jump', 'data-phase': phase }, label)));
  }
  state.jumps.forEach((j, k) => { $('jumps').children[k].disabled = !j.enabled; });
  $('log').replaceChildren(...state.log.toReversed().map(e =>
    h('li', {}, h('time', {}, new Date(e.at).toLocaleTimeString('it-IT')), e.text)));
  const { log, jumps, ...rest } = state;
  const text = JSON.stringify(rest, null, 1);
  // Riscrivere il testo annullerebbe una selezione in corso.
  if ($('state').textContent !== text && getSelection().isCollapsed) $('state').textContent = text;
}

$('controls').addEventListener('click', async e => {
  const { op, ms, phase } = e.target.dataset;
  if (!op || !game) return;
  fail();
  try {
    await request('POST', `/api/debug/${game.room}`, { type: op, ms: Number(ms), phase });
  } catch (err) { fail(err); }
  refresh();
});
$('setup').addEventListener('submit', e => { e.preventDefault(); create().catch(fail); });
const zoom = () => document.body.style.setProperty('--zoom', $('zoom').value / 100);
$('zoom').addEventListener('input', zoom);
zoom();

const saved = JSON.parse(sessionStorage.getItem('game-room-debug') ?? 'null');
if (saved) open(saved);
else create().catch(fail);
setInterval(refresh, 500);
