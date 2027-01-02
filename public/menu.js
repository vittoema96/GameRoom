import { icon, svg } from '/art.js';
import { h } from '/dom.js';
import { musicToggle } from '/music.js';
import { number } from '/room.js';
import { buzzToggle, soundToggle } from '/sound.js';

/**
 * Il menu, sempre in alto a destra finché si è in una stanza e uguale in tutti i giochi, e la domanda di conferma. Stanno fuori
 * da #app, quindi restano aperti anche se intanto la schermata cambia.
 */

/** Un pannello che sale dal basso. */
function sheet(spec, props, ...children) {
  const dialog = h(`dialog.settings${spec}`, { ...props, onclick: e => { if (e.target === dialog) dialog.close(); } }, h('div.sheet-body', {}, children));
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

/** Una domanda prima di un'azione che non si annulla. run parte solo con il sì. */
export function ask({ title, text, yes, no: stay = 'Annulla', run }) {
  const no = h('button.big', { type: 'button', onclick: () => dialog.close() }, stay);
  const go = h('button.second', { type: 'button', onclick: () => { dialog.close(); run(); } }, yes);
  const dialog = sheet('.ask', { role: 'alertdialog', 'aria-labelledby': 'ask-title' }, h('h2', { id: 'ask-title' }, title), text ? h('p', {}, text) : null, go, no);
  no.focus();
}

/**
 * Come funziona un gioco, in tre figure: il titolo basta per giocare, il dettaglio dice punti ed eccezioni. Se è una funzione riceve worth, i
 * punti di questa partita già scritti come si leggono. Sotto, se c'è, un'avvertenza.
 */
export const howTo = ({ how, note }, worth = {}) => h('div.how', {},
  h('ol', {}, how.map(([title, detail, figure]) => h('li', {}, svg('0 0 160 106', 'figure', figure), h('div', {}, h('b', {}, title), h('p', {}, typeof detail === 'function' ? detail(Object.fromEntries(Object.entries(worth).map(([key, n]) => [key, Array.isArray(n) ? n.map(number) : number(n)]))) : detail))))),
  note ? h('p.how-note', {}, note) : null);

/** Le istruzioni di un gioco in un foglio con i suoi colori, da aprire in lobby senza spostare le schede. */
export function showRules({ id, name, worth }, game) {
  const dialog = sheet('.rules-sheet', { 'data-skin': id, 'aria-labelledby': 'rules-title' },
    h('div.art', {}, game.cover()), h('h2', { id: 'rules-title' }, name), howTo(game, worth),
    h('button.big', { type: 'button', onclick: () => dialog.close() }, 'Ho capito'));
}

const button = h('button.menu-button', { type: 'button', 'aria-label': 'Menu', 'aria-haspopup': 'dialog', hidden: true, onclick: () => open() }, icon('menu'));
document.body.append(button);

let entries = null;
let panel = null;
let shown = '';

/**
 * Il contenuto cambia con la vista: { code, name, game, worth, actions }, dove worth sono i punti per le regole e actions sono le voci sotto agli interruttori,
 * { icon, text, run }. remote se la musica esce da uno schermo comune. Con null il pulsante sparisce.
 */
export function setMenu(next) {
  entries = next;
  button.hidden = !next;
  if (!panel) return;
  if (!next) panel.close();
  else fill();
}

function fill() {
  const { code, name, game, worth, actions, remote } = entries;
  const key = JSON.stringify([code, name, actions.map(a => a.text), remote]);
  if (key === shown) return;
  shown = key;
  const act = ({ icon: sign, text, run }) => h('button.entry', { type: 'button', onclick: () => { panel.close(); run(); } }, icon(sign), text);
  panel.firstChild.replaceChildren(...[
    h('div.settings-head', {}, h('h2', { id: 'menu-title' }, 'Menu'), h('p', {}, 'Stanza ', h('b', {}, code))),
    h('div.switches', {}, soundToggle(), musicToggle(), buzzToggle()),
    remote ? h('p.hint', {}, 'La musica esce già dallo schermo comune. Se giochi da lontano, riaccendila qui.') : null,
    game ? h('div.menu-rules', {}, h('h3', {}, `Come si gioca a ${name}`), howTo(game, worth)) : null,
    game?.option?.(),
    h('div.exits', {}, actions.map(act)),
    h('button.big', { type: 'button', onclick: () => panel.close() }, game ? 'Torna al gioco' : 'Torna alla stanza'),
  ].filter(Boolean));
}

function open() {
  panel = sheet('.menu', { 'aria-labelledby': 'menu-title' });
  panel.addEventListener('close', () => { panel = null; });
  shown = '';
  fill();
  panel.scrollTop = 0;
}
