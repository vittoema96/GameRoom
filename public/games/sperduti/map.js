import { h } from '/dom.js';

/**
 * La mappa di Sperduti: MapLibre GL con le tile di OpenFreeMap, gratis e senza chiave, disegnate con i colori del gioco. La libreria pesa
 * circa un megabyte e si scarica solo quando serve.
 */

const TILES = 'openmaptiles';
const NAME = ['coalesce', ['get', 'name:it'], ['get', 'name:latin'], ['get', 'name']];
const REGULAR = { 'text-font': ['Noto Sans Regular'] };
const isClass = (...names) => ['match', ['get', 'class'], names, true, false];

const fill = (id, layer, color, opacity = 1, filter = null) => ({
  id, type: 'fill', source: TILES, 'source-layer': layer, ...(filter && { filter }), paint: { 'fill-color': color, 'fill-opacity': opacity },
});
/** widths sono coppie di zoom e spessore. */
const road = (id, classes, color, widths, minzoom) => ({
  id, type: 'line', source: TILES, 'source-layer': 'transportation', minzoom, filter: isClass(...classes),
  layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': color, 'line-width': ['interpolate', ['exponential', 1.4], ['zoom'], ...widths] },
});
const label = (id, layer, filter, size, [minzoom, maxzoom], layout = {}, color = '#3b1d14') => ({
  id, type: 'symbol', source: TILES, 'source-layer': layer, minzoom, maxzoom, filter,
  layout: { 'text-field': NAME, 'text-font': ['Noto Sans Bold'], 'text-size': size, 'text-max-width': 7, ...layout },
  paint: { 'text-color': color, 'text-halo-color': '#fff6e6', 'text-halo-width': 1.6 },
});
const lines = features => ({ type: 'FeatureCollection', features });

const SMALL = ['minor', 'service', 'track'];
const MIDDLE = ['secondary', 'tertiary'];
const MAIN = ['motorway', 'trunk', 'primary'];

const STYLE = {
  version: 8,
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: { [TILES]: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' }, arcs: { type: 'geojson', data: lines([]) } },
  layers: [
    { id: 'land', type: 'background', paint: { 'background-color': '#fff3dd' } },
    fill('wood', 'landcover', '#dfe6b4', 0.7, isClass('wood', 'grass')),
    fill('park', 'park', '#d3e0a4', 0.5),
    fill('homes', 'landuse', '#fbe3c0', 1, isClass('residential')),
    fill('water', 'water', '#8ed0d8'),
    { id: 'river', type: 'line', source: TILES, 'source-layer': 'waterway', minzoom: 7, paint: { 'line-color': '#8ed0d8', 'line-width': 1.4 } },
    road('small-case', SMALL, '#d9b48f', [12, 0.6, 18, 16], 12),
    road('small', SMALL, '#fff', [12, 0.3, 18, 13], 13),
    road('middle-case', MIDDLE, '#c98f5e', [8, 0.6, 12, 2.6, 18, 22], 8),
    road('middle', MIDDLE, '#fff', [8, 0.2, 12, 1.6, 18, 18], 10),
    road('main-case', MAIN, '#b0481c', [4, 0.4, 8, 1.8, 12, 4.5, 18, 28], 4),
    road('main', MAIN, '#ffb067', [4, 0.2, 8, 1, 12, 3, 18, 24], 6),
    {
      id: 'region', type: 'line', source: TILES, 'source-layer': 'boundary', minzoom: 4, filter: ['==', ['get', 'admin_level'], 4],
      paint: { 'line-color': '#a5836f', 'line-width': 0.8, 'line-dasharray': [3, 2] },
    },
    {
      id: 'border', type: 'line', source: TILES, 'source-layer': 'boundary', filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]],
      paint: { 'line-color': '#6d3a28', 'line-width': ['interpolate', ['linear'], ['zoom'], 0, 0.6, 6, 2] },
    },
    label('street', 'transportation_name', ['has', 'name'], 12, [13, 24], { 'symbol-placement': 'line', ...REGULAR }),
    label('village', 'place', isClass('village', 'suburb'), 12, [10, 24], REGULAR),
    label('town', 'place', isClass('town'), 13, [7, 24], REGULAR),
    label('city', 'place', isClass('city'), ['interpolate', ['linear'], ['zoom'], 3, 11, 10, 18], [3, 14], { 'symbol-sort-key': ['get', 'rank'] }),
    label('country', 'place', isClass('country'), ['interpolate', ['linear'], ['zoom'], 1, 10, 6, 17], [1.4, 8],
      { 'symbol-sort-key': ['get', 'rank'], 'text-transform': 'uppercase', 'text-letter-spacing': 0.06 }, '#8a2412'),
    { id: 'arc-case', type: 'line', source: 'arcs', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#3b1d14', 'line-width': 6 } },
    { id: 'arc', type: 'line', source: 'arcs', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'color'], 'line-width': 3 } },
  ],
};

/** Senza una puntina: il mondo intero. */
export const WORLD = { center: [12, 25], zoom: 0.7 };

let library = null;

/** La libreria, una volta sola. Se non arriva, la prossima chiamata ci riprova. */
export function loadMaps() {
  library ??= new Promise((resolve, reject) => {
    const script = h('script', { src: '/vendor/maplibre-gl-csp.js' });
    script.onload = () => {
      window.maplibregl.setWorkerUrl('/vendor/maplibre-gl-csp-worker.js');
      resolve(window.maplibregl);
    };
    script.onerror = () => { script.remove(); reject(new Error('mappa non scaricata')); };
    document.head.append(h('link', { rel: 'stylesheet', href: '/vendor/maplibre-gl.css' }), script);
  }).catch(error => { library = null; throw error; });
  return library;
}

/**
 * Un riquadro { el, close } con dentro una mappa. ready(map, maplibregl) arriva quando si può usare; se non si riesce, al suo posto compare un
 * avviso con «Riprova».
 */
export function mapBox({ center, zoom, interactive }, ready) {
  const holder = h('div.spe-map');
  const el = h('div.spe-mapbox', {}, holder);
  let map = null;
  let closed = false;
  const size = new ResizeObserver(() => map?.resize());
  const open = async () => {
    try {
      const maps = await loadMaps();
      if (closed) return;
      map = new maps.Map({
        container: holder, style: STYLE, center, zoom, minZoom: 0, maxZoom: 17, interactive, dragRotate: false, pitchWithRotate: false, touchPitch: false,
        attributionControl: false,
      });
      map.touchZoomRotate.disableRotation();
      map.keyboard.disableRotation();
      map.addControl(new maps.AttributionControl({ compact: false }), 'bottom-left');
      size.observe(holder);
      ready(map, maps);
    } catch {
      const again = h('button.small', { type: 'button', onclick: () => { failed.remove(); open(); } }, 'Riprova');
      const failed = h('div.spe-failed', {}, h('p', {}, 'La mappa non si apre'), again);
      if (!closed) el.append(failed);
    }
  };
  open();
  return { el, close() { closed = true; size.disconnect(); map?.remove(); } };
}

/** Disegna le linee { color, points }, con i punti in [lng, lat]. Prima che lo stile sia pronto non fa niente. */
export const drawLines = (map, list) => map.getSource('arcs')?.setData(lines(list.map(({ color, points }) => ({
  type: 'Feature', properties: { color }, geometry: { type: 'LineString', coordinates: points },
}))));
