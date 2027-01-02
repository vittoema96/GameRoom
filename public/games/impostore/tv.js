import { h } from '/dom.js';
import { number, progress, tint, view, who } from '/room.js';
import { basic, footer, heading, squeeze } from '/tv-parts.js';
import { lapTitle, plural, stage, stakes, verdictScreen, whoIs, word } from './shared.js';

/**
 * Impostore e Falso d'Autore sullo schermo comune. Il server non gli manda mai i ruoli, né la parola prima del risultato. scene() è ciò che
 * hanno fatto tutti finora, in grande: { el, update }, con in evidenza chi è di turno o chi si può votare.
 */
export function tvScreens(terms, scene) {
  const framed = (title, text, body, foot = footer(undefined, false)) => {
    const el = h('section.imp-tv', {}, heading(title), h('div.imp-tv-line', {}, stakes(terms), typeof text === 'string' ? h('p', {}, text) : text), body.el, foot.el);
    squeeze(el, '.imp-tv-scene');
    return { el, update() { body.update?.(); foot.update(); } };
  };
  return {
    ROLE: () => basic({
      title: word(), big: view.impostors === 1 ? `Tra voi c'è ${terms.a}` : `Tra voi ci sono ${view.impostors} ${terms.many}`,
      text: () => 'Guardate la vostra parola sul telefono, senza farla vedere a nessuno',
    }),
    TURN: () => framed(lapTitle(), stage(terms.doing), scene()),
    VOTE() {
      const votes = p => !view.out.some(o => o.name === p.name);
      return framed(view.runoff ? 'Spareggio' : whoIs(terms, view.hidden), view.runoff ? 'Si rivota tra chi è in testa' : 'Parlatene, poi votate dal telefono', scene(), footer(() => progress('risposto', votes)));
    },
    VERDICT: () => verdictScreen(terms, true),
    GUESS() {
      const foot = footer(undefined, false);
      const el = h('section.imp-tv', {}, heading('Ultima occasione'), h('div.imp-out', {}, tint(h('h1', {}, view.name), view.name), h('p', {}, 'sta provando a indovinare la parola.'), h('p', {}, 'Com\'è andata si scopre alla fine.')), foot.el);
      squeeze(el);
      return { el, update: foot.update };
    },
    RESULT() {
      const { winner, word: secret, hint, culprits, guesses, guessPoints } = view;
      const foot = footer(undefined, false);
      const el = h('section.imp-tv', {}, heading(winner === 'impostors' ? plural(culprits.length, `Vince ${terms.the}!`, `Vincono ${terms.theMany}!`) : `Vincono ${terms.theGood}!`),
        h('div.imp-tv-end', {}, h('div.imp-secret.told', {}, h('small', {}, 'La parola era'), h('strong', {}, secret), h('p', {}, `Indizio: ${hint}`)),
          h('div.imp-tv-who', {}, h('div.imp-culprits', {}, h('span', {}, plural(culprits.length, `${terms.The} era`, `${terms.TheMany} erano`)), culprits.map(who)),
            guesses.map(g => h('p.imp-try', {}, who(g.name), g.right ? ` ha indovinato la parola: +${number(guessPoints)}` : ` ha tentato con «${g.text}»`)))),
        scene().el, foot.el);
      squeeze(el, '.imp-tv-scene');
      return { el, update: foot.update };
    },
  };
}
