import { h } from '/dom.js';
import { act, me, view, who } from '/room.js';
import { cover } from './cover.js';
import { finale, music } from './music.js';
import { game, turnTop, wordField } from './shared.js';

/** Le schermate di Impostore. Le regole stanno in src/games/impostore. */

const terms = {
  one: 'impostore', many: 'impostori', a: 'un impostore', the: "l'impostore", The: "L'impostore", theMany: 'gli impostori', TheMany: 'Gli impostori',
  theGood: 'gli innocenti', wasGood: 'Era innocente!',
  advice: many => `Quando tocca a te scrivi una parola collegata: abbastanza chiara per gli altri, non troppo per ${many ? 'gli impostori' : "l'impostore"}.`,
};

const NONE = '(niente)';

/** Le parole dette da ognuno, nell'ordine in cui hanno cominciato. */
function byPlayer() {
  const map = new Map();
  for (const { name, text } of view.said) map.set(name, [...(map.get(name) ?? []), text ?? NONE]);
  return map;
}

const wordsOf = list => h('span.imp-words', {}, (list ?? []).map(text => h(`i${text === NONE ? '.none' : ''}`, {}, text)));

function board() {
  const out = new Set(view.out.map(o => o.name));
  return h('ul.imp-board', {}, [...byPlayer()].map(([name, list]) => h(`li${out.has(name) ? '.gone' : ''}`, {}, who(name), wordsOf(list))));
}

function turnScreen() {
  const { mine, turn, turnOf, maxLength, draft, said } = view;
  const top = turnTop(terms);
  const words = said.length ? board() : h('p.hint', {}, 'Qui compaiono le parole di tutti.');
  if (!mine) return { el: h('section.imp-turn', {}, top, words, h('p.imp-writing', {}, who(turnOf), ' sta scrivendo', h('span.imp-dots', { 'aria-hidden': 'true' }, h('i'), h('i'), h('i')))) };
  const field = wordField({
    id: 'imp-word', label: 'La tua parola collegata', placeholder: 'Una parola sola', button: 'Dilla a tutti', maxLength, draft, empty: 'Scrivi una parola',
    send: (text, done) => act('turn', { turn, text, done }, { quiet: !done }),
  });
  return { ...field, el: h('section.imp-turn', {}, top, field.el, words), update() { if (me()) field.update(); } };
}

export const impostore = game({
  cover,
  music,
  finale,
  terms,
  how: [
    ['bulb', 'Quasi tutti sanno la parola segreta. Chi è impostore ha solo un indizio'],
    ['pen', 'A turno scrivi una parola collegata, ma non troppo facile'],
    ['speech', 'Discutete e votate chi vi sembra un impostore'],
    ['crown', 'Se fate uscire troppi innocenti, vince chi è impostore'],
  ],
  banner: 'Una parola collegata, non troppo facile',
  nickname: 'Fiuto e faccia tosta',
  turn: turnScreen,
  evidence() {
    const map = byPlayer();
    return { el: view.phase === 'RESULT' ? board() : null, of: name => wordsOf(map.get(name)) };
  },
});
