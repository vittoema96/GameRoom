import { h } from '/dom.js';
import { view, who } from '/room.js';
import { play } from '/sound.js';
import { footer, heading, squeeze } from '/tv-parts.js';
import { answered, chosen, lapLabel, meter, question, swing, turnLabel, verdicts } from './piuomeno.js';

/** Più o Meno sullo schermo comune: la domanda, la percentuale detta e la lancetta, coi tempi dei telefoni. */
export const tv = { PICK: pickScreen, GUESS: guessScreen, RESULT: resultScreen };

function pickScreen() {
  const foot = footer();
  const el = h('section.pom-tv', {}, heading(turnLabel()), question(),
    h('div.pom-tv-stage', {}, view.skipped ? h('p.hint', {}, `${view.skipped} non ha scelto in tempo: turno saltato.`) : null,
      h('div.pom-who', {}, h('h2', {}, 'Sta scegliendo'), who(view.pickerName)), lapLabel()), foot.el);
  squeeze(el);
  return { el, update: foot.update };
}

function guessScreen() {
  const foot = footer(answered);
  const el = h('section.pom-tv', {}, heading(turnLabel()), question(), h('div.pom-tv-stage', {}, chosen(who(view.pickerName), ' dice'), meter().el,
    h('p.pom-tv-say', {}, 'La risposta vera è di più o di meno?')), foot.el);
  squeeze(el);
  return { el, update: foot.update };
}

function resultScreen() {
  const outcome = h('div.pom-outcome', { hidden: true }, verdicts());
  const el = h('section.pom-tv', {}, heading(turnLabel()), question(), h('div.pom-tv-stage', {}));
  const show = swing(fresh => {
    outcome.hidden = false;
    if (fresh) play('hit');
    squeeze(el);
  });
  el.lastChild.append(...show.parts, outcome);
  show.start();
  squeeze(el);
  return { el, close: show.close };
}
