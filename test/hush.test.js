import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

// I file di public si importano dalla radice del sito.
registerHooks({ resolve: (name, context, next) => next(name.startsWith('/') && context.parentURL?.includes('/public/') ? new URL(`../public${name}`, import.meta.url).href : name, context) });
const memory = () => {
  const map = new Map();
  return { getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) };
};
/** Quel che basta perché h() costruisca un pulsante. */
const element = () => ({ isConnected: true, style: {}, dataset: {}, attributes: {}, classList: { add() {} }, append() {}, replaceChildren() {}, addEventListener(type, run) { this[type] = run; },
  setAttribute(k, v) { this.attributes[k] = v; } });
Object.assign(globalThis, { localStorage: memory(), sessionStorage: memory(), window: globalThis,
  document: { hidden: false, addEventListener() {}, createElement: element, createElementNS: element } });
const { hush, musicOn, musicToggle, unhush } = await import('../public/music.js');

test('con uno schermo comune la musica del telefono parte spenta, e riaccenderla vale solo per quella stanza', () => {
  const button = musicToggle();
  const on = () => button.attributes['aria-checked'] === 'true';
  const tap = () => button.click();
  assert.equal(on(), true);
  hush(true);
  assert.deepEqual([on(), musicOn()], [false, true]);
  tap();
  assert.equal(on(), true);
  hush(false);
  hush(true);
  assert.equal(on(), true, 'resta accesa anche se lo schermo perde un attimo la connessione');
  unhush();
  hush(true);
  assert.equal(on(), false, 'in un\'altra stanza si riparte da spenta');
  hush(false);
  assert.equal(on(), true);
  // Chi la tiene sempre spenta la ritrova spenta quando lo schermo se ne va.
  tap();
  hush(true);
  tap();
  assert.equal(on(), true);
  unhush();
  assert.deepEqual([on(), musicOn()], [false, false]);
});
