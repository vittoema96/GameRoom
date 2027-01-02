import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

/** Le classi citate da ogni selettore di un foglio di stile. */
function selectors(path) {
  const css = readFileSync(new URL(path, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  return [...css.matchAll(/([^{}]+)\{/g)].map(m => m[1].trim()).filter(s => !s.startsWith('@') && !/^(from|to|[\d.%, ]+)$/.test(s))
    // Le virgole dentro :is() non separano selettori.
    .flatMap(s => s.split(/,(?![^(]*\))/)).map(s => ({ text: s.trim(), classes: [...s.matchAll(/\.([a-z][\w-]*)/g)].map(m => m[1]) }));
}

test('Lo stile di un gioco non tocca le schermate degli altri', () => {
  const games = readdirSync(new URL('../public/games', import.meta.url), { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name);
  const sheets = new Map(games.map(g => [g, selectors(`../public/games/${g}/style.css`)]));
  // I fogli sono caricati tutti insieme: un selettore fatto solo di classi che usa anche un altro gioco cambia pure quello.
  const users = new Map();
  for (const [game, list] of [['room', selectors('../public/style.css')], ...sheets]) {
    for (const { classes } of list) for (const c of classes) users.set(c, (users.get(c) ?? new Set()).add(game));
  }
  const loose = [...sheets].flatMap(([game, list]) => list
    .filter(({ text, classes }) => {
      const others = classes.map(c => [...users.get(c)].filter(user => user !== game));
      return !text.includes('[data-') && others.every(o => o.length) && others.some(o => o.some(user => user !== 'room'));
    })
    .map(({ text }) => `${game}: ${text}`));
  assert.deepEqual(loose, []);
});

test('Ogni gioco ha il suo timer e il suo pulsante; le corde e la cucitura sono solo di T-KO', () => {
  const read = path => readFileSync(new URL(`../public/${path}`, import.meta.url), 'utf8');
  for (const game of readdirSync(new URL('../public/games', import.meta.url), { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name)) {
    if (game === 'tko') continue;
    assert.match(read(`games/${game}/timer.js`), /tip: \(\) => svg\(/, game);
    assert.match(read(`games/${game}/${game}.js`), /^ {2}timer,$/m, game);
    const css = read(`games/${game}/style.css`);
    assert.ok(css.includes(`[data-skin=${game}] .track > i {`), `${game}: manca il filo`);
    assert.ok(css.includes(`[data-skin=${game}] .big`), `${game}: manca il pulsante`);
  }
});
