import { Bugiardo } from './bugiardo/game.js';
import { Cattive } from './cattive/game.js';
import { Falso } from './falso/game.js';
import { Impostore } from './impostore/game.js';
import { PiuOMeno } from './piuomeno/game.js';
import { Secondo } from './secondo/game.js';
import { Stime } from './stime/game.js';
import { Tko } from './tko/game.js';

/**
 * I giochi della Game Room, nell'ordine in cui li vede l'host. Per aggiungerne uno: una riga qui e una in
 * public/games/index.js, con lo stesso nome.
 */
export const GAMES = { tko: Tko, piuomeno: PiuOMeno, bugiardo: Bugiardo, impostore: Impostore, falso: Falso, stime: Stime, secondo: Secondo, cattive: Cattive };
