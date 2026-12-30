import { bugiardo } from './bugiardo/bugiardo.js';
import { falso } from './falso/falso.js';
import { impostore } from './impostore/impostore.js';
import { piuomeno } from './piuomeno/piuomeno.js';
import { stime } from './stime/stime.js';
import { tko } from './tko/tko.js';

/** Le schermate di ogni gioco, con gli stessi nomi di src/games/index.js. */
export const GAMES = { tko, piuomeno, bugiardo, impostore, falso, stime };
