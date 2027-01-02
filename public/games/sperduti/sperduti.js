import { icon, svg } from '/art.js';
import { h } from '/dom.js';
import { act, confirmBar, draftSaver, finalScreen, header, me, number, parts, progress, roster, score, screen, tint, view, who } from '/room.js';
import { buzz, play } from '/sound.js';
import { absent, footer, heading, squeeze, table } from '/tv-parts.js';
import { cover } from './cover.js';
import { arc, closest, near, REVEAL_MS, revealMs, wrap } from './geo.js';
import { how } from './how.js';
import { drawLines, mapBox, WORLD } from './map.js';
import { finale, music } from './music.js';
import { timer } from './timer.js';

/** Le schermate di Sperduti. Le regole stanno in src/games/sperduti. */
export const sperduti = {
  cover,
  timer,
  music,
  finale,
  how,

  nickname: many => (many ? 'Bussole umane' : 'Bussola umana'),

  screens: { GUESS: guessScreen, RESULT: () => resultScreen(), FINAL: spotsScreen },
  tv: { GUESS: tvGuess, RESULT: () => resultScreen(true) },

  key: v => [v.phase, v.round].join('/'),

  announce: v => ({ GUESS: [`Posto ${v.round}`, 'Dove siete finiti?'] })[v.phase],

  summary: ({ ROUNDS }) => (ROUNDS === 1 ? '1 posto' : `${ROUNDS} posti`),
};

const title = () => `Posto ${view.round} di ${view.rounds}`;
const colorOf = name => tint(h('i'), name).style.getPropertyValue('--who');
const pin = name => {
  const art = svg('0 0 38 48', 'spe-pin', `<path d="M19 46C15 35 3 29 3 17a16 16 0 0132 0c0 12-12 18-16 29z"/><text x="19" y="23">${/^[\p{L}\p{N}]/u.exec(name)?.[0].toUpperCase() ?? '?'}</text>`);
  art.style.setProperty('--pin', colorOf(name));
  return art;
};
const km = d => (d < 1 ? `${Math.round(d * 100) * 10} m` : `${d < 10 ? d.toLocaleString('it-IT', { maximumFractionDigits: 1 }) : number(Math.round(d))} km`);

// ------------------------------------------------------------------ guardarsi intorno e puntare

/** Google disegna la foto un po' dopo aver caricato la pagina. Se la pagina non arriva non si resta davanti alla scritta. */
const DRAWN_MS = 1500;
const GIVE_UP_MS = 8000;

/**
 * Street View incorporato da Google Maps, senza chiave: l'indirizzo è quello di «Incorpora una mappa». La striscia in alto, con la via e
 * la città, esce dal riquadro (vedi .spe-photo iframe); logo e crediti in basso restano.
 */
function photo({ pano, lat, lng, see }) {
  const frame = h('iframe', { title: 'Street View', referrerpolicy: 'no-referrer', allow: 'accelerometer; gyroscope' });
  const loader = h('p.spe-loader', {}, 'Vi stiamo portando chissà dove…');
  const giveUp = setTimeout(() => loader.remove(), GIVE_UP_MS);
  let drawn = 0;
  frame.addEventListener('load', () => { drawn = setTimeout(() => loader.remove(), DRAWN_MS); });
  // Con pano si apre proprio quella foto; senza, quella che Google sceglie vicino alle coordinate.
  const where = `!2m2!1d${lat}!2d${lng}!3f${see}!4f0!5f1`;
  frame.src = `https://www.google.com/maps/embed?origin=mfe&pb=!3m1!1sit!5m1!1sit${pano ? `!6m8!1m7!1s${pano}` : '!6m6!1m5'}${where}`;
  return { frame, loader, close() { clearTimeout(giveUp); clearTimeout(drawn); } };
}

function guessScreen() {
  const { round, draft } = view;
  const others = roster();
  const scene = photo(view.spot);
  /** Dove sta puntando. Vuoto finché non tocca la mappa, che parte dal mondo intero. */
  let at = draft;
  let map = null;
  let open = !!draft;

  const send = done => act('guess', () => ({ round, at, done }), { quiet: !done });
  const saver = draftSaver(() => send(false));
  const frozen = () => me().done || !!screen?.expired;
  const read = () => {
    if (!at && !stage.classList.contains('spe-dragging')) return;
    const { lat, lng } = map.getCenter();
    at = { lat, lng: wrap(lng) };
    saver.touch();
  };
  const box = mapBox({ ...(at ? { center: [at.lng, at.lat], zoom: 4 } : WORLD), interactive: true }, ready => {
    map = ready;
    // originalEvent c'è solo se a muoverla è una persona. I pulsanti + e - tengono fermo il centro, quindi non puntano niente.
    map.on('movestart', e => { if (e.originalEvent) stage.classList.add('spe-dragging'); });
    map.on('moveend', () => {
      if (!frozen()) read();
      stage.classList.remove('spe-dragging');
      paint();
    });
    map.on('click', e => { if (!frozen()) { stage.classList.add('spe-dragging'); map.easeTo({ center: e.lngLat, duration: 250 }); } });
  });

  const show = mapping => { open = mapping; paint(); };
  const zoom = (name, sign, by) => h('button', { type: 'button', 'aria-label': name, onclick: () => map?.zoomTo(map.getZoom() + by, { duration: 250 }) }, icon(sign));
  const tip = h('p.spe-tip', {}, 'Trascina la mappa sotto la puntina, o tocca un punto');
  const zooms = h('div.spe-zoom', {}, zoom('Ingrandisci', 'plus', 1.5), zoom('Riduci', 'minus', -1.5));
  const stage = h('div.spe-stage', {}, box.el, h('div.spe-center', { 'aria-hidden': 'true' }, pin(me().name)), tip, zooms,
    h('div.spe-photo', {}, scene.frame, scene.loader, h('button.spe-unfold', { type: 'button', 'aria-label': 'Torna alla foto', onclick: () => show(false) })));

  const toPhoto = h('button.second.spe-back', { type: 'button', onclick: () => show(false) }, 'Foto');
  const toMap = h('button.big', { type: 'button', onclick: () => show(true) });
  const confirm = () => {
    if (!at) {
      tip.animate([{ transform: 'translateX(-50%) scale(1.14)' }, { transform: 'translateX(-50%)' }], 250);
      return;
    }
    // Se la mappa sta ancora scivolando si ferma qui, e vale questo punto.
    map?.stop();
    saver.cancel();
    send(true);
  };
  const bar = confirmBar('Sono qui!', confirm, () => send(false), { extras: [toPhoto, toMap] });

  const paint = () => {
    const { done } = me();
    stage.classList.toggle('spe-mapping', open);
    stage.classList.toggle('spe-frozen', frozen());
    bar.el.classList.toggle('spe-looking', !open);
    toPhoto.hidden = !open;
    toMap.hidden = open;
    toMap.textContent = at ? 'Torna alla mappa' : 'Apri la mappa';
    tip.hidden = !!at;
    zooms.hidden = frozen();
    bar.update(done, !!at);
  };
  return {
    el: h('section.spe-guess', {}, header(title()), others.el, stage, bar.el),
    update() { others.update(); paint(); },
    // Chi sta ancora trascinando non ha una bozza aggiornata: vale dove è arrivato.
    expire() { if (map && !me().done) read(); saver.flush(); },
    close() { saver.cancel(); scene.close(); box.close(); },
  };
}

/** Sullo schermo comune la stessa foto, in grande. Sul computer ci si guarda intorno col mouse. */
function tvGuess() {
  const scene = photo(view.spot);
  const foot = footer(() => progress());
  return {
    el: h('section.spe-tv', {}, heading(title()), h('div.spe-stage', {}, h('div.spe-photo', {}, scene.frame, scene.loader)), foot.el),
    update: foot.update,
    close: scene.close,
  };
}

// ------------------------------------------------------------------ rivelazione

/** Le tappe: cadono le puntine, dalla più lontana, poi si scopre il posto e partono le linee. Se qualcuno è andato vicino, a REVEAL_MS la mappa si stringe lì. Alla fine escono i punti. */
const DROP_MS = 600;
const SPOT_MS = 3700;
const LINES_MS = 4600;
const DRAW_MS = 1000;
const FLY_MS = 1900;

/** Uguale sui telefoni e, con tv, sullo schermo comune, dove la mappa è più grande e non si tocca. */
function resultScreen(tv = false) {
  const { spot, results, missing } = view;
  // Da soli non c'è un ordine: i punti sono solo per la vicinanza.
  const split = results[0]?.order > 0;
  const endAt = performance.now() + view.remainingMs;
  const past = () => view.totalMs - (endAt - performance.now());
  // Tutto si srotola attorno al posto vero, così le linee non attraversano mezza mappa.
  const rows = results.map(r => ({ ...r, x: near(r.lng, spot.lng), color: colorOf(r.name), line: arc(r, spot).map(([lng, lat]) => [near(lng, spot.lng), lat]) }));
  const drops = [...rows].reverse().map((r, k) => ({ ...r, from: DROP_MS + k * Math.min(500, 2600 / rows.length) }));
  const everything = [[spot.lng, spot.lat], ...rows.flatMap(r => r.line)];
  const winners = rows.slice(0, closest(results).length);
  const closeUp = [[spot.lng, spot.lat], ...winners.map(r => [r.x, r.lat])];
  const endMs = revealMs(results);

  const name = h('h2.spe-where', { 'aria-live': 'polite' }, 'Eravate a…');
  const note = h('div.spe-note');
  const list = h('ol.spe-list');
  let frame = 0;
  let map = null;
  let maps = null;
  let dropped = 0;
  let found = false;
  let drawn = 0;
  let close = false;
  let zoomed = false;

  const fit = (points, options) => map.fitBounds(points.reduce((b, p) => b.extend(p), new maps.LngLatBounds()), {
    padding: tv ? { top: 110, bottom: 90, left: 80, right: 80 } : { top: 60, bottom: winners.length ? 62 : 34, left: 34, right: 34 }, maxZoom: 9, ...options,
  });
  const mark = (x, y, art, anchor, own = false) => {
    const marker = new maps.Marker({ element: h('div.spe-mark', {}, art), anchor }).setLngLat([x, y]).addTo(map);
    if (own) marker.getElement().classList.add('spe-own');
  };
  /** Porta la mappa a com'è dopo ms. Si può chiamare quando si vuole: ogni cosa compare una volta sola. */
  const draw = (ms, quick = false) => {
    if (!map) return;
    for (; dropped < drops.length && ms >= drops[dropped].from; dropped++) {
      const { x, lat, name: from, mine } = drops[dropped];
      mark(x, lat, h('div.spe-drop', {}, pin(from)), 'bottom', mine);
      if (!quick) play('pop');
    }
    if (!found && ms >= SPOT_MS) {
      found = true;
      mark(spot.lng, spot.lat, h('div.spe-star', {}, svg('0 0 40 40', 'star', '<path d="M20 3l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z"/>')), 'center');
      fit(everything, { duration: quick ? 0 : 800 });
    }
    const share = Math.min(1, (ms - LINES_MS) / DRAW_MS);
    if (share > 0 && drawn < 1 && map.isStyleLoaded()) {
      drawn = share;
      drawLines(map, rows.map(({ color, line }) => ({ color, points: line.slice(0, 2 + Math.round(share * (line.length - 2))) })));
    }
    if (winners.length && !close && ms >= REVEAL_MS) {
      close = true;
      for (const { x, lat, km: far, mine } of winners) mark(x, lat, h('div.spe-far', {}, km(far)), 'top', mine);
      zoom(true, quick ? 0 : FLY_MS);
      if (!quick) play('pop');
    }
  };
  /** Stringe la mappa sui più vicini, o la riallarga su tutti. Le distanze si leggono solo da vicino, da lontano si coprirebbero. */
  const zoom = (on, duration) => {
    zoomed = on;
    stage.classList.toggle('spe-close', on);
    look.textContent = on ? 'Vedi tutti' : 'Vedi da vicino';
    fit(on ? closeUp : everything, { duration, ...(on && { maxZoom: 15, padding: tv ? { top: 130, bottom: 120, left: 120, right: 120 } : { top: 64, bottom: 64, left: 56, right: 56 } }) });
  };
  const look = h('button.small.spe-look', { type: 'button', hidden: true, onclick: () => zoom(!zoomed, 900) });
  const box = mapBox({ ...WORLD, interactive: false }, (ready, library) => {
    map = ready;
    maps = library;
    // All'inizio si inquadrano solo le risposte, per non svelare da che parte sta il posto.
    if (rows.length) fit(rows.map(r => [r.x, r.lat]), { animate: false, maxZoom: 4 });
    // In secondo piano i fotogrammi non arrivano: si salta alla situazione giusta.
    map.on('idle', () => draw(past(), document.hidden));
    draw(past(), true);
    look.hidden = tv || !winners.length || past() < endMs;
  });

  const stage = h('div.spe-stage', {}, box.el, look);
  const side = h('div.spe-tv-side');
  const body = h('div.tv-body', {}, stage, side);
  const foot = tv ? footer(undefined, false) : null;
  const el = tv ? h('section.spe-tv', {}, heading(title()), name, body, foot.el) : h('section.spe-result', {}, header(title(), false), name, stage, note, list);

  const reveal = () => { name.textContent = nameOf(spot); name.classList.add('spe-found'); };
  const finish = () => {
    draw(endMs, true);
    if (tv) {
      note.replaceChildren(absent('Senza puntina: ', missing) ?? '');
      side.append(table(results.map(r => ({ name: r.name, place: r.place + 1, text: km(r.km), points: r.order + r.close, more: split ? `vicinanza ${number(r.close)}${r.order ? ` · podio ${number(r.order)}` : ''}` : null }))), note);
      body.classList.add('tv-sides');
      squeeze(el, '.tv-body, .spe-tv-side');
      // La tabella ha stretto la mappa: si inquadra di nuovo.
      requestAnimationFrame(() => {
        if (!map || !el.isConnected) return;
        map.resize();
        if (winners.length) zoom(true, 600);
        else fit(everything, { duration: 600 });
      });
      return;
    }
    look.hidden = !winners.length || !map;
    const mine = results.find(r => r.mine);
    note.replaceChildren(score(mine ? mine.order + mine.close : 0, { none: mine ? 'Niente punti' : 'Non hai puntato' }));
    const most = Math.max(...results.map(r => r.order + r.close));
    list.replaceChildren(...results.map(r => h(`li.spe-row${r.place ? '' : '.spe-best'}${r.mine ? '.spe-own' : ''}`, {},
      h('i', {}, `${r.place + 1}º`), who(r.name), h('b', {}, km(r.km)), h('span', {}, h('strong', {}, `+${number(r.order + r.close)}`)), split ? parts([['vicinanza', r.close], ['podio', r.order]], most) : null)),
    ...(missing.length ? [h('li.spe-missing', {}, 'Senza puntina: ', missing.map(who))] : []));
  };
  const step = () => { draw(past()); frame = requestAnimationFrame(step); };
  // Il nome e i punti escono col timer e non coi fotogrammi, che in secondo piano non arrivano.
  const timers = [];
  const left = endMs - past();
  if (past() < SPOT_MS) timers.push(setTimeout(() => { reveal(); play('hit'); buzz(120); }, SPOT_MS - past()));
  else reveal();
  if (left > 0) {
    frame = requestAnimationFrame(step);
    timers.push(setTimeout(() => {
      cancelAnimationFrame(frame);
      finish();
      if (results.some(r => r.mine && r.place === 0)) play('right');
    }, left));
  } else finish();
  return {
    el,
    update: foot?.update,
    close() { cancelAnimationFrame(frame); timers.forEach(clearTimeout); box.close(); },
  };
}

// ------------------------------------------------------------------ classifica

/** «Napoli, Italia», ma non «Singapore, Singapore». */
const nameOf = ({ city, country }) => (city.endsWith(country) || country.includes(city) ? city : `${city}, ${country}`);

const streetView = ({ pano, lat, lng, see }) => `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lng}&heading=${see}${pano ? `&pano=${pano}` : ''}`;

function spotsScreen() {
  const spots = view.spots.map(s => h('li', {}, h('a', { href: streetView(s), target: '_blank', rel: 'noopener noreferrer' }, nameOf(s))));
  return finalScreen(h('details.facts', {}, h('summary', {}, 'Dove siete stati'), h('ul.spe-spots', {}, spots)));
}
