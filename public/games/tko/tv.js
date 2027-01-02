import { h } from '/dom.js';
import { clock, cutShort, endBar, progress, ranking, view } from '/room.js';
import { basic, footer } from '/tv-parts.js';
import { shirt } from './shirt.js';
import { between, bracket, card, CORNERS, duelTitle, fresh, resultScreen, roundWinners, single, streakTag, winners } from './tko.js';

/** T-KO sullo schermo comune: il ring a tutto schermo e le premiazioni. Chi ha fatto cosa si sa solo col verdetto, come sui telefoni. */
export const tv = { DRAW: drawScreen, SLOGANS: sloganScreen, LOOK: duelScreen, VOTE: duelScreen, RESULT: resultScreen, BREAK: breakScreen, FINAL: finalScreen };

const round = () => (view.gameRounds > 1 ? `Round ${view.gameRound} di ${view.gameRounds}` : 'T-KO');

function drawScreen() {
  return basic({ title: round(), big: view.rounds > 1 ? `Disegno ${view.round} di ${view.rounds}` : 'Disegno', text: () => 'Disegnate quello che vi pare' });
}

function sloganScreen() {
  const text = () => {
    const written = view.players.reduce((sum, p) => sum + (p.count ?? 0), 0);
    return written ? `${written === 1 ? '1 slogan scritto' : `${written} slogan scritti`} finora` : 'Scrivetene quanti ne volete';
  };
  return basic({ title: round(), big: 'Slogan!', text });
}

/** Prima si guardano, poi si vota, sulla stessa schermata. */
function duelScreen() {
  const { match } = view;
  const foot = footer(progress);
  const el = h('section.tko-duel', {}, h('h1.tko-tag', {}, duelTitle()),
    CORNERS.map(([color], side) => h(`div.corner.${color}${match.streaks[side] ? '.reigning' : ''}`, {}, shirt(view.code, match[color]), streakTag(match.streaks[side]))),
    clock(), foot.el);
  return {
    el,
    still: () => (view.phase === 'LOOK' ? 'VS' : null),
    update() {
      el.classList.toggle('looking', view.phase === 'LOOK');
      foot.update();
    },
  };
}

/** A fine round si premia; nelle altre pause si aspetta e basta. */
function breakScreen() {
  const result = view.results?.at(-1);
  if (!result) {
    const [big, text] = between();
    return basic({ title: round(), big, text: () => text });
  }
  const foot = footer();
  return {
    el: h(`section.final.tko-prize${fresh()}`, {}, h('p.title', {}, `Round ${result.round}: ${single(result) ? 'la vincitrice' : 'le vincitrici'}`),
      h(`div.tko-halves${view.semifinals ? '' : '.alone'}`, {}, winners(result), view.semifinals ? h('div', {}, h('h2', {}, 'E ora le semifinali'), bracket(view.semifinals)) : null), foot.el),
    update: foot.update,
  };
}

function finalScreen() {
  const { champion, results, standings } = view;
  const end = endBar();
  const [title, shirts] = champion ? ['La campionessa', h('div.winners.double', {}, card(champion, 'Vince la finale!', '600 punti a chi l\'ha composta'))]
    : view.stopped ? ['Classifica', results.length ? h('div', {}, roundWinners(results)) : null]
      : [single(results[0]) ? 'E la vincitrice è…' : 'E le vincitrici sono…', winners(results[0])];
  return {
    el: h(`section.final.tko-prize${champion || view.stopped ? '' : fresh()}`, {}, h('p.title', {}, title), cutShort(), h(`div.tko-halves${shirts ? '' : '.alone'}`, {}, shirts, ranking(standings)), end.el),
    update: end.update,
  };
}
