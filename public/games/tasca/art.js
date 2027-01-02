import { svg } from '/art.js';
import { h } from '/dom.js';
import { tint } from '/room.js';

/** Le figure di Mani in Tasca: i personaggi hanno il colore del giocatore, com'è nel resto dell'app. */

const paint = (el, name) => { if (name) tint(el.querySelector('.skin'), name); return el; };

/**
 * La casa di qualcuno. Al buio di base; con la classe lit sulla casa o su chi la contiene si accende e alla finestra c'è il padrone, con
 * open la porta è spalancata e dentro non c'è nessuno. Vedi style.css.
 */
export const house = (name, className = '') => paint(svg('0 0 120 106', `tas-home${className}`, `
  <path class="wall" d="M84 12H98V36H84Z"/><path class="roof" d="M4 50L60 6L116 50Z"/><path class="wall" d="M16 50H104V102H16Z"/>
  <path class="pane" d="M24 58H62V88H24Z"/>
  <g class="owner"><path class="skin" d="M31 88V76Q31 64 43 64Q55 64 55 76V88Z"/><circle class="ink" cx="39" cy="75" r="2.4"/><circle class="ink" cx="48" cy="75" r="2.4"/><path class="pen" d="M35 70L41 72M52 70L46 72M39 82H48"/></g>
  <path class="frame" d="M24 58H62V88H24Z"/>
  <path class="hole" d="M72 62H96V102H72Z"/><path class="door" d="M72 62H96V102H72Z"/><circle class="knob" cx="91" cy="83" r="2.2"/>
  <path class="ajar" d="M96 62L112 56V106L96 102Z"/>`), name);

/** Un ladro. swag mostra il sacco pieno, caught le mani alzate: tutte e due si vedono solo a casa scoperta. */
export const thief = (name, swag, caught) => paint(svg('0 0 76 84', `tas-thief-art${swag ? ' swag' : ''}${caught ? ' caught' : ''}`, `
  <path class="sack" d="M14 44C-2 54 -2 80 16 80C34 80 34 54 20 44L25 36H9Z"/>
  <path class="arms" d="M24 52L14 30M62 52L72 30"/>
  <rect class="skin" x="24" y="24" width="38" height="56" rx="17"/><path class="pen" d="M24.500 62H61.500M26 71H60"/>
  <path class="cap" d="M25 34C25 12 61 12 61 34Z"/><rect class="mask" x="23" y="35" width="40" height="14" rx="3"/>
  <circle class="eye" cx="36" cy="42" r="4"/><circle class="eye" cx="51" cy="42" r="4"/><circle class="dot" cx="37.500" cy="42" r="1.800"/><circle class="dot" cx="52.500" cy="42" r="1.800"/>`), name);

/** La luna, in cima alle notti. */
export const moon = () => h('div.tas-sky', { 'aria-hidden': 'true' }, svg('0 0 60 60', 'tas-moon', '<path d="M38 6A25 25 0 1 0 54 40A21 21 0 0 1 38 6Z"/>'));
