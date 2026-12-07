// The HUD's comms feed (squad voices, docs/superpowers/specs/2026-12-07-squad-voices-design.md): your mates' callouts
// in a small feed of their own atop the left column, never in the message slot the game's own messages use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { COMMS_FADE, COMMS_LINES, COMMS_TIME, ageComms, hearCallout } from '../src/ui/hud.js';

const call = (name, text) => ({ type: 'callout', what: 'kill', id: 'p1', name, text });

test('the feed keeps the newest few callouts, each for a while, fading at the end', () => {
  const feed = [];
  hearCallout(feed, call('Kite', 'splash one'));
  assert.deepEqual(feed.map((l) => [l.name, l.text, l.left]), [['Kite', 'splash one', COMMS_TIME]]);
  for (let i = 0; i < COMMS_LINES + 1; i++) hearCallout(feed, call('Wren', `line ${i}`));
  assert.equal(feed.length, COMMS_LINES, 'the oldest goes');
  assert.equal(feed.at(-1).text, `line ${COMMS_LINES}`, 'newest last');
  assert.equal(new Set(feed.map((l) => l.key)).size, COMMS_LINES, 'each line its own key');
  ageComms(feed, COMMS_TIME - COMMS_FADE / 2);
  assert.ok(feed.every((l) => l.fading));
  ageComms(feed, COMMS_FADE);
  assert.equal(feed.length, 0, 'gone once its time is up');
});

test("main.js puts a callout in the comms feed, never in the game's message slot", () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const route = main.match(/case 'callout':[^\n]*/)?.[0] ?? '';
  assert.match(route, /hud\.callout\(ev\)/);
  assert.doesNotMatch(route, /hud\.message/);
});

test('the feed sits atop the left column, over the roster, and shows only in flight', () => {
  const css = readFileSync(new URL('../src/index.template.html', import.meta.url), 'utf8');
  const order = (sel) => Number(css.match(new RegExp(`^\\${sel} \\{[^}]*order: (-?\\d+)`, 'm'))?.[1]);
  assert.ok(order('.comms') < order('.roster'), 'above the roster');
  const hidden = css.split('\n').find((l) => l.startsWith('body:not([data-mode="playing"]) .hud-svg'));
  assert.match(hidden, /body:not\(\[data-mode="playing"\]\) \.comms/);
});
