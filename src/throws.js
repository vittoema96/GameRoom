/** Pomodori e reazioni: si lanciano a chiunque e in ogni momento di un gioco. Gli effetti, con gli stessi nomi, stanno in public/effects.js. */
export const ITEMS = ['pomodoro', 'uovo', 'torta', 'piccione', 'mosca', 'gatto', 'puzzetta', 'sasso', 'applauso', 'risata', 'buu', 'bacio'];

/** Quanti colpi si tengono da parte al massimo, e dopo quanto ne torna uno. Si ricaricano uno alla volta, anche da una fase all'altra. */
export const MAX_THROWS = 3;
export const RECHARGE_MS = 10_000;
/** Chi è appena stato colpito è al sicuro: niente tiri tutti insieme. */
export const SAFE_MS = 3000;
/** Un bot tira una cosa sola per fase, tra il minimo e il massimo: così si prova anche da soli. */
export const BOT_MS = [3000, 8000];
