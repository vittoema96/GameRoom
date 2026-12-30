import { Bugiardo } from './bugiardo/game.js';
import { PiuOMeno } from './piuomeno/game.js';
import { Tko } from './tko/game.js';

/**
 * I giochi della Game Room, nell'ordine in cui li vede l'host. Per aggiungerne uno: una riga qui e una in
 * public/games/index.js, con lo stesso nome.
 */
export const GAMES = { tko: Tko, piuomeno: PiuOMeno, bugiardo: Bugiardo };
