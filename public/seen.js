/**
 * Le domande che questo telefono ha già visto, gioco per gioco: { gioco: { codice: [quante volte, quando l'ultima] } }. Le manda
 * alla stanza entrando, e la stanza pesca quelle che i presenti hanno visto meno.
 */
const STORE = 'game-room-seen';

export function history() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE));
    return saved && typeof saved === 'object' ? saved : {};
  } catch { return {}; }
}

/** I conti li fa la stanza: ricaricando la pagina sulla stessa domanda non si conta due volte. */
export function remember(game, [code, times, at]) {
  const all = history();
  const [before, last] = all[game]?.[code] ?? [0, 0];
  if (before >= times && last >= at) return;
  all[game] = { ...all[game], [code]: [Math.max(before, times), Math.max(last, at)] };
  try { localStorage.setItem(STORE, JSON.stringify(all)); } catch { /* memoria piena o bloccata: le domande potranno tornare */ }
}
