import { icon } from '/art.js';
import { h } from '/dom.js';
import { act, draftSaver, me, screen, toast, view, who } from '/room.js';
import { game, turnTop } from '../impostore/shared.js';
import { cover } from './cover.js';
import { how } from './how.js';
import { finale, music } from './music.js';
import { timer } from './timer.js';
import { Brush, ink, painting } from './painting.js';

/** Le schermate di Falso d'Autore. Le regole stanno in src/games/falso e src/games/impostore/base.js. */

const terms = {
  one: 'falsario', many: 'falsari', a: 'un falsario', the: 'il falsario', The: 'Il falsario', theMany: 'i falsari', TheMany: 'I falsari',
  theGood: 'i pittori', wasGood: 'Era un vero pittore!', doing: 'sta dipingendo',
  advice: many => `Quando tocca a te aggiungi un dettaglio al quadro: gli altri devono capire che la sai, ${many ? 'i falsari' : 'il falsario'} no.`,
};

/** Un giocatore con accanto il colore dei suoi tratti. */
function signature(name) {
  const dot = h('i.fal-dot');
  dot.style.background = ink(name);
  return h('span.fal-sign', {}, dot, who(name));
}

const legend = marks => h('div.fal-legend', {}, [...new Set(marks.map(m => m.name))].map(signature));

function turnScreen() {
  const { mine, turn, turnOf, marks, maxStrokes, maxNumbers } = view;
  const top = turnTop(terms);
  if (!mine) {
    const picture = painting(marks);
    return {
      el: h('section.fal-turn', {}, top, picture.el, legend(marks)),
      update() { picture.live(view.live ?? [], turnOf); },
    };
  }
  const left = h('p.hint', { 'aria-live': 'polite' });
  const send = done => act('turn', () => ({ turn, strokes: pad.strokes, done }), { quiet: !done });
  const saver = draftSaver(() => send(false));
  const pad = new Brush({ marks, strokes: view.draft ?? [], name: me().name, maxStrokes, maxNumbers }, () => { saver.touch(); paint(); });
  const sizes = h('div.sizes', { role: 'group', 'aria-label': 'Spessore' }, ['Tratto fine', 'Tratto medio', 'Tratto grosso'].map((label, k) =>
    h('button.size', { type: 'button', 'aria-label': label, onclick: () => { pad.width = k; paint(); } }, h('i'))));
  const undo = h('button.square', { type: 'button', 'aria-label': 'Annulla l\'ultimo tratto', onclick: () => { pad.undo(); paint(); } }, icon('undo'));
  const go = h('button.big', {
    type: 'button',
    onclick: () => {
      if (!pad.strokes.length) { toast('Aggiungi almeno un tratto'); return; }
      saver.cancel();
      send(true);
    },
  }, 'Fatto');
  const paint = () => {
    const closed = me().done || !!screen?.expired;
    pad.lock(closed);
    const n = maxStrokes - pad.strokes.length;
    left.textContent = screen?.expired ? 'Tempo scaduto!' : n ? `${n === 1 ? 'Ti resta 1 tratto' : `Ti restano ${n} tratti`}. Niente lettere né numeri` : 'Tratti finiti: conferma o annulla';
    [...sizes.children].forEach((b, k) => b.setAttribute('aria-pressed', String(pad.width === k)));
    undo.disabled = go.disabled = closed;
    go.classList.toggle('unready', closed || !pad.strokes.length);
  };
  sizes.style.setProperty('--mine', ink(me().name));
  return {
    el: h('section.fal-turn.fal-mine', {}, top, h('div.fal-frame', {}, pad.canvas), left, h('footer', {}, h('div.actions', {}, sizes, undo, go))),
    update: paint,
    expire: () => saver.flush(),
    close: () => saver.cancel(),
  };
}

function gallery() {
  return h('div.fal-gallery', {}, view.gallery.map(({ word, winner, culprits, marks }) => h('figure', {}, painting(marks).el,
    h('figcaption', {}, h('b', {}, word), h('span', {}, `${winner === 'impostors' ? 'Falso riuscito' : 'Falso scoperto'}: ${new Intl.ListFormat('it').format(culprits)}`)))));
}

export const falso = game({
  cover,
  timer,
  music,
  finale,
  terms,
  how,
  banner: 'Aggiungi un dettaglio al quadro',
  nickname: 'Mano da maestro',
  turn: turnScreen,
  scene() {
    const picture = painting(view.marks);
    const out = new Set(view.out.map(o => o.name));
    const able = new Set((view.candidates ?? view.players).map(p => p.name));
    const painted = new Set(view.marks.map(m => m.name));
    return {
      el: h(`div.imp-tv-scene.fal-tv${view.phase === 'RESULT' ? '.fal-small' : ''}`, {}, picture.el, h(`ul${view.players.length > 12 ? '.many' : ''}`, {}, view.players.map(({ name }) => h(`li${out.has(name) ? '.gone' : able.has(name) ? '' : '.safe'}${view.turnOf === name ? '.now' : ''}`, {},
        painted.has(name) || view.turnOf === name ? signature(name) : who(name), view.turnOf === name ? h('small', {}, 'sta dipingendo') : null)))),
      update() { if (view.phase === 'TURN') picture.live(view.live ?? [], view.turnOf); },
    };
  },
  evidence() {
    const picture = painting(view.marks);
    if (view.phase === 'RESULT') return { el: h('div.fal-shown', {}, picture.el, legend(view.marks)) };
    return {
      ...picture,
      of: name => {
        const dot = h('i.fal-dot');
        dot.style.background = ink(name);
        return h('span.fal-stroke', {}, dot, 'i suoi tratti');
      },
    };
  },
  extra: gallery,
});
