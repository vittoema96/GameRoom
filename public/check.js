/*
 * Scritto apposta all'antica: su un browser troppo vecchio il resto non parte nemmeno, e senza questo file resterebbe una pagina
 * vuota. Serve più o meno Safari 16 o Chrome 105.
 */
(function () {
  var ok = window.fetch && window.WebSocket && window.CSS && CSS.supports && CSS.supports('selector(:has(a))')
    && window.AbortSignal && AbortSignal.timeout && window.HTMLDialogElement && Object.hasOwn;
  if (ok) return;
  window.tooOld = true;
  var box = document.createElement('section');
  box.className = 'fatal';
  box.innerHTML = '<h1>Browser da aggiornare</h1><p>Questa versione è troppo vecchia per giocare. Aggiorna il telefono o il browser, oppure apri il link con Chrome.</p>';
  document.getElementById('app').appendChild(box);
})();
