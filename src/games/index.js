import { Alveare } from './alveare/game.js';
import { Bugiardo } from './bugiardo/game.js';
import { Cattive } from './cattive/game.js';
import { Cinquina } from './cinquina/game.js';
import { Falso } from './falso/game.js';
import { Impostore } from './impostore/game.js';
import { Lastre } from './lastre/game.js';
import { Lumache } from './lumache/game.js';
import { PiuOMeno } from './piuomeno/game.js';
import { Ruota } from './ruota/game.js';
import { Secondo } from './secondo/game.js';
import { Sfumature } from './sfumature/game.js';
import { Sperduti } from './sperduti/game.js';
import { Stella } from './stella/game.js';
import { Stime } from './stime/game.js';
import { Tasca } from './tasca/game.js';
import { Tko } from './tko/game.js';

/**
 * I giochi della Game Room, nell'ordine in cui li vede l'host. Per aggiungerne uno: una riga qui e una in
 * public/games/index.js, con lo stesso nome. Quelli con closing in INFO sono i Gran Finali: non si
 * scelgono come gli altri, se ne fa uno solo e chiude la serata.
 */
export const GAMES = { tko: Tko, piuomeno: PiuOMeno, bugiardo: Bugiardo, impostore: Impostore, falso: Falso, stime: Stime, secondo: Secondo, cattive: Cattive, sperduti: Sperduti, stella: Stella, sfumature: Sfumature, cinquina: Cinquina, alveare: Alveare, ruota: Ruota, lastre: Lastre, tasca: Tasca, lumache: Lumache };
