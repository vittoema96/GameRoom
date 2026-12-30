/**
 * Schermo acceso finché si è in una stanza: un telefono che si blocca perde la connessione. Il browser lo rilascia quando
 * la pagina va in secondo piano, e iPhone lo concede solo dopo un tocco: per questo si riprova al ritorno e a ogni tocco.
 */
let wanted = false;
let lock = null;
let asking = false;

export function keepAwake(on) {
  wanted = on;
  if (on) ask();
  else {
    lock?.release();
    lock = null;
  }
}

async function ask() {
  if (!wanted || lock || asking || document.hidden || !navigator.wakeLock) return;
  asking = true;
  try {
    const got = await navigator.wakeLock.request('screen');
    got.addEventListener('release', () => { if (lock === got) lock = null; });
    if (wanted) lock = got;
    else got.release();
  } catch { /* risparmio energetico, o serve un tocco: si riprova al prossimo */ }
  asking = false;
}

document.addEventListener('visibilitychange', ask);
document.addEventListener('pointerup', ask);
