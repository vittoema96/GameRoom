/** Pomodori e reazioni: chi ha già finito li lancia a chi sta ancora facendo qualcosa. Gli effetti, con gli stessi nomi, stanno in public/effects.js. */
export const ITEMS = ['pomodoro', 'uovo', 'torta', 'piccione', 'mosca', 'gatto', 'puzzetta', 'sasso', 'applauso', 'risata', 'buu', 'bacio'];

/** Quanti lanci ha ognuno in una fase, e quanto passa tra uno e l'altro. */
export const MAX_THROWS = 3;
export const GAP_MS = 5000;
/** Chi è appena stato colpito è al sicuro: niente tiri tutti insieme. */
export const SAFE_MS = 8000;
/** Dopo quanto un bot tira qualcosa, una volta per fase: così si prova anche da soli. */
export const BOT_MS = 5000;

const SHORT_PHASE_MS = 20_000;
/** Negli ultimi secondi non si disturba più nessuno: 5 nelle fasi brevi come i voti, 10 nelle altre. */
export const quietMs = phaseMs => (phaseMs <= SHORT_PHASE_MS ? 5000 : 10_000);
