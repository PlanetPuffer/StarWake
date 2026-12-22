// The pilots' voices in the log (squad voices, docs/superpowers/specs/2026-12-07-squad-voices-design.md, shown as the
// messages in flight design's Part 2): a mate's callout is a voice line, never a card in the centre, drawn atop nothing
// but the left column, over the roster.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { showLines } from '../src/ui/hud.js';
import { createBoard, messageFor } from '../src/ui/messages.js';
import { FakeElement, installDom } from './domkit.js';

const call = (name, text) => ({ type: 'callout', what: 'kill', id: 'p1', name, text });

test('a callout is a voice line, never the centre', () => {
  const board = createBoard();
  board.show(messageFor(call('Kite', 'splash one'), {}));
  assert.equal(board.centre, null);
  assert.deepEqual(board.voices.flatMap((b) => b.lines.map((l) => [l.name, l.text])), [['KITE', 'splash one']]);
});

test('the lines on screen: one joins and leaves as itself, never rebuilt', () => {
  installDom();
  const box = new FakeElement('div'), shown = new Map();
  const build = (l) => { const node = new FakeElement('div'); node.textContent = l.text; return node; };
  showLines(box, [{ id: 1, text: 'a' }], shown, build);
  const [first] = box.children;
  showLines(box, [{ id: 1, text: 'a' }, { id: 2, text: 'b' }], shown, build);
  assert.equal(box.children[0], first, 'the same line, not one built again');
  showLines(box, [{ id: 2, text: 'b' }, { id: 1, text: 'a' }], shown, build);
  assert.deepEqual(box.children.map((l) => l.textContent), ['b', 'a'], 'in the list\'s order');
  showLines(box, [{ id: 2, text: 'b' }], shown, build);
  assert.deepEqual(box.children.map((l) => l.textContent), ['b'], 'the old one gone');
  assert.equal(shown.size, 1);
});

test("main.js says every event's words in one call", () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /hud\.show\(messageFor\(ev, sim\)\)/);
  assert.doesNotMatch(main, /hud\.(message|callout)\(/);
});

test('the log stands on the left column over the roster without widening it, and shows in flight and aboard', () => {
  const css = readFileSync(new URL('../src/index.template.html', import.meta.url), 'utf8');
  const log = css.match(/^\.log \{([^}]*)\}/m)?.[1] ?? '';
  assert.match(log, /position: absolute/);
  assert.match(log, /bottom: calc\(100% \+ \d+px\)/);
  assert.match(log, /width: 372px/);
  assert.match(css, /@media \(max-width: 580px\) \{ \.log \{ width: 50vw; \}/);
});
