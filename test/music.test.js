import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { duration, notes } from '../public/score.js';
import { theme } from '../public/theme.js';

const games = readdirSync(new URL('../public/games', import.meta.url), { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name);
const scores = [['Game Room', theme]];
for (const game of games) scores.push([game, (await import(`../public/games/${game}/music.js`)).music]);

for (const [name, score] of scores) {
  test(`${name}: lo spartito è scritto bene e il giro non stanca subito`, () => {
    const { all, steps } = notes(score);
    const seconds = duration(score);
    assert.ok(seconds >= 25 && seconds <= 60, `dura ${seconds} s`);
    assert.ok(all.every(n => n.at + n.length <= steps));
    const lead = all.filter(n => n.part === 'lead');
    assert.ok(lead.length > 20 && lead.every(n => n.midi >= 60 && n.midi <= 86), 'melodia fuori dagli altoparlanti dei telefoni');
  });
}

for (const game of games) {
  const { finale } = await import(`../public/games/${game}/music.js`);
  // In Al Secondo il finale direbbe quanto manca.
  if (game === 'secondo') { test('secondo: niente finale', () => assert.equal(finale, undefined)); continue; }
  test(`${game}: il finale dura 10 secondi esatti e arriva fino in fondo`, () => {
    const { all, steps } = notes(finale);
    assert.equal(duration(finale), 10);
    const lead = all.filter(n => n.part === 'lead');
    assert.ok(lead.every(n => n.midi >= 60 && n.midi <= 88), 'melodia fuori dagli altoparlanti dei telefoni');
    assert.ok(lead.at(-1).at + lead.at(-1).length >= steps - 1);
    assert.ok(finale.bpm > scores.find(([name]) => name === game)[1].bpm);
    assert.match(readFileSync(new URL(`../public/games/${game}/${game}.js`, import.meta.url), 'utf8'), /^ {2}finale,$/m);
  });
}

test('ogni gioco ha la sua musichetta', () => {
  assert.equal(new Set(scores.map(([, s]) => s.sections.A.lead)).size, games.length + 1);
  for (const game of games) assert.match(readFileSync(new URL(`../public/games/${game}/${game}.js`, import.meta.url), 'utf8'), /^ {2}music,$/m);
});

test('una battuta con i passi sbagliati si nota subito', () => {
  const broken = { ...theme, sections: { ...theme.sections, A: { chords: 'Fmaj7', lead: 'A4 . .' } } };
  assert.throws(() => notes(broken), /3 passi invece di 8/);
});
