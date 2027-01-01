import { svg } from '/art.js';
import { h } from '/dom.js';
import { KIND, known, SPOKEN } from './marks.js';

const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];

/** La tastiera: onLetter(lettera), onErase e onSend. Funziona anche quella vera, se c'è. */
export function keyboard({ onLetter, onErase, onSend }) {
  // Conta quando il dito tocca: scrivendo in fretta con due pollici un click si può perdere. Da tastiera e lettori di schermo arriva solo il click.
  const key = (spec, label, content, run) => h(spec, {
    type: 'button', 'aria-label': label,
    onpointerdown: e => { if (!e.button) run(); },
    onclick: e => { if (!e.detail) run(); },
    oncontextmenu: e => e.preventDefault(),
  }, content);
  const letters = {};
  const rows = ROWS.map(row => [...row].map(c => (letters[c] = key('button.cin-key', c, c.toUpperCase(), () => onLetter(c)))));
  const send = key('button.cin-key.cin-send', 'Prova la parola', 'Prova', onSend);
  rows[2].unshift(send);
  rows[2].push(key('button.cin-key.cin-erase', 'Cancella', svg('0 0 24 24', 'icon', '<path d="M8 5h13v14H8l-6-7zM11.5 9l6 6M17.5 9l-6 6"/>'), onErase));
  const el = h('div.cin-keys', {}, rows.map(row => h('div', {}, row)));
  const typed = e => {
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
    if (/^[a-z]$/i.test(e.key)) onLetter(e.key.toLowerCase());
    else if (e.key === 'Backspace') onErase();
    // Invio su un pulsante lo preme già da solo.
    else if (e.key === 'Enter' && !e.target.closest?.('button')) onSend();
  };
  document.addEventListener('keydown', typed);
  return {
    el,
    update(rows, ready) {
      const best = known(rows);
      for (const [c, button] of Object.entries(letters)) {
        button.className = `cin-key ${KIND[best[c]] ?? ''}`;
        button.setAttribute('aria-label', best[c] ? `${c}, ${SPOKEN[best[c]]}` : c);
      }
      send.classList.toggle('cin-ready', ready);
    },
    close: () => document.removeEventListener('keydown', typed),
  };
}
