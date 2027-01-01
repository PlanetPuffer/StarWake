// The save slots: the file format and its validation, name sanitising, the merge-checked load, the autosave guard
// and the game's client. Nothing here touches a real browser or the network.
import { VOLUME_KEY } from '../src/audio/volume.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SAVE_FORMAT, SAVE_VERSION, buildSave, checkSave, cleanName, describeSave, isSaveId, parseSave, readAll, slugify, writeAll } from '../src/platform/savefmt.js';
import { sanitizeSave } from '../src/platform/savemerge.js';
import { createSaveClient } from '../src/platform/saveclient.js';
import { createStorage } from '../src/platform/storage.js';
import { mergeProgress } from '../src/sim/progress.js';
import { mergeVolume } from '../src/audio/volume.js';

/** A localStorage stand-in with the parts the save code uses. */
function fakeBacking(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    get length() { return map.size; },
    key: (i) => [...map.keys()][i] ?? null,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

const QUIET = { music: 0.4, effects: 0.75, off: false };
const richProgress = () => ({ ...mergeProgress(null, 7), credits: 1234, best: 5678, side: 'terran' });
const seeded = () => fakeBacking({
  'starwake:progress': JSON.stringify(richProgress()),
  'starwake:quality': JSON.stringify('low'),
  'starwake:volume': JSON.stringify(QUIET),
  'other:thing': '"not ours"',
});

test('the format round-trips every starwake key and nothing else', () => {
  const b = seeded();
  const keys = readAll(b, 'starwake');
  assert.deepEqual(Object.keys(keys).sort(), ['progress', 'quality', 'volume']);
  const parsed = parseSave(JSON.stringify(buildSave('Before the boss', keys, 1000)));
  assert.equal(parsed.ok, true);
  assert.equal(parsed.save.format, SAVE_FORMAT);
  assert.equal(parsed.save.version, SAVE_VERSION);
  assert.equal(parsed.save.name, 'Before the boss');
  assert.equal(parsed.save.savedAt, 1000);
  assert.deepEqual(parsed.save.keys, keys);
  const fresh = fakeBacking({ 'other:thing': '"keep"', 'starwake:stale': '1' });
  assert.equal(writeAll(fresh, 'starwake', parsed.save.keys), true);
  assert.deepEqual(readAll(fresh, 'starwake'), keys); // replaced: the stale key is gone
  assert.equal(fresh.getItem('other:thing'), '"keep"');
});

test('a corrupt value in storage is left out of a save', () => {
  const b = fakeBacking({ 'starwake:progress': '{oops', 'starwake:quality': '"high"' });
  assert.deepEqual(readAll(b, 'starwake'), { quality: 'high' });
});

const ok = { format: SAVE_FORMAT, version: 1, name: 'x', savedAt: 1, keys: { progress: {} } };
const bad = {
  'not json': '{nope',
  'an array': '[]',
  'a foreign json file': JSON.stringify({ name: 'package', version: '1.0.0' }),
  'another format': JSON.stringify({ ...ok, format: 'something-else' }),
  'a newer version': JSON.stringify({ ...ok, version: SAVE_VERSION + 1 }),
  'no version': JSON.stringify({ ...ok, version: undefined }),
  'no name': JSON.stringify({ ...ok, name: undefined }),
  'a blank name': JSON.stringify({ ...ok, name: '  ' }),
  'no timestamp': JSON.stringify({ ...ok, savedAt: undefined }),
  'no keys': JSON.stringify({ ...ok, keys: undefined }),
  'keys not a record': JSON.stringify({ ...ok, keys: [1] }),
  'no progress': JSON.stringify({ ...ok, keys: { quality: 'low' } }),
  'progress not a record': JSON.stringify({ ...ok, keys: { progress: 5 } }),
  'a hostile key name': '{"format":"starwake-save","version":1,"name":"x","savedAt":1,"keys":{"progress":{},"__proto__":{"x":1}}}',
  'a key with a colon': JSON.stringify({ ...ok, keys: { progress: {}, 'a:b': 1 } }),
  empty: '',
};
for (const [name, text] of Object.entries(bad)) {
  test(`parseSave rejects ${name} with a message`, () => {
    const r = parseSave(text);
    assert.equal(r.ok, false);
    assert.match(r.message, /\S{5}/);
  });
}

test('parseSave refuses an oversized file, and takes a good one', () => {
  assert.equal(parseSave(JSON.stringify({ ...ok, keys: { progress: {}, junk: 'x'.repeat(2_000_000) } })).ok, false);
  assert.equal(parseSave(JSON.stringify(ok)).ok, true);
  assert.equal(checkSave(null).ok, false);
});

test('names: slugs are safe file ids, and traversal or odd names are refused', () => {
  assert.equal(slugify('Before the boss!'), 'before-the-boss');
  assert.equal(slugify('  Run 2 / try 3  '), 'run-2-try-3');
  assert.equal(slugify('x'.repeat(100)).length, 40);
  for (const n of ['', '   ', '!!!', '../../etc/passwd/..', null, 5, undefined]) {
    const s = slugify(n);
    assert.ok(s === null || isSaveId(s), `${n} -> ${s}`);
  }
  assert.equal(slugify('../..'), null);
  assert.equal(slugify('日本語'), null);
  for (const id of ['..', '../x', 'a/b', 'a\\b', '.hidden', 'Upper', 'a b', '', 'x'.repeat(41), 'a.json', null, 7]) assert.equal(isSaveId(id), false, String(id));
  for (const id of ['autosave', 'a', 'run-2', '2-fast']) assert.equal(isSaveId(id), true, id);
  assert.equal(cleanName('  a\u0000\n b <i>  '), 'a b i');
  assert.equal(cleanName('x'.repeat(90)).length, 40);
  assert.equal(cleanName('   '), null);
});

test('the list line names the save, its credits, best, side and ships', () => {
  const d = describeSave(buildSave('Boss', { progress: richProgress() }, 42));
  assert.deepEqual(d, { name: 'Boss', savedAt: 42, credits: 1234, best: 5678, side: 'terran', ships: Object.keys(richProgress().fleet).length });
  const odd = describeSave(buildSave('Odd', { progress: { credits: -3, best: 'x', side: 4, fleet: 'no' } }, 1));
  assert.deepEqual([odd.credits, odd.best, odd.side], [0, 0, null]);
});

test('a load goes through the merge functions: junk and old saves repair to a valid state', () => {
  const messy = buildSave('m', {
    progress: { credits: -5, best: 'lots', ship: 'ghost', side: 'nobody', items: 3, fleet: 'x', shipSeed: 'nope' },
    loadouts: 'junk',
    loadout: { primary: 'nonsense' },
    tuning: { turn: 'fast' },
    bindings: { fire: 42 },
    quality: 'ultra',
    frameRate: 'fastest',
    volume: { music: 'loud', effects: 3, off: 'no' },
    lastRun: 17,
    mystery: { a: 1 },
  }, 5);
  const { keys } = sanitizeSave(messy, 99);
  assert.equal(keys.progress.credits, 0);
  assert.equal(keys.progress.ship, 'wayfarer');
  assert.equal(keys.progress.side, null);
  assert.equal(keys.progress.shipSeed, 99);
  assert.ok(keys.loadouts.wayfarer);
  assert.equal(keys.quality, 'high');
  assert.equal(keys.frameRate, '60');
  assert.deepEqual(keys.volume, mergeVolume(null, true), 'it starts silent');
  assert.equal(keys.lastRun, null);
  assert.equal('mystery' in keys, false);
  assert.ok(keys.tuning && typeof keys.tuning === 'object');
  assert.ok(keys.bindings && typeof keys.bindings === 'object');
  assert.deepEqual(sanitizeSave(buildSave('m', keys, 5), 1).keys, keys); // stable
});

test('a save keeps its frame rate setting, and one from before it gets the default', () => {
  const kept = (frameRate) => sanitizeSave(buildSave('s', { progress: richProgress(), ...frameRate }, 5), 1).keys.frameRate;
  assert.equal(kept({ frameRate: 'display' }), 'display');
  assert.equal(kept({}), '60');
});

test('a save keeps its volume, and one from before the sliders comes back as loud as it was, or as silent', () => {
  const kept = (keys) => sanitizeSave(buildSave('s', { progress: richProgress(), ...keys }, 5), 1).keys;
  assert.deepEqual(kept({ volume: QUIET, muted: true }).volume, mergeVolume(QUIET), 'the two sliders of old');
  assert.deepEqual(kept({ muted: false }).volume, mergeVolume(null, false));
  assert.deepEqual(kept({ muted: true }).volume, mergeVolume(null, true));
  assert.deepEqual(kept({}).volume, mergeVolume(null, true));
  assert.ok(!('muted' in kept({ muted: false })));
});

test('a write that fails half way leaves the old save in place', () => {
  const b = seeded();
  const before = JSON.stringify([...b.map]);
  const realSet = b.setItem;
  let n = 0;
  b.setItem = (k, v) => { if (++n === 2) throw new Error('quota'); realSet(k, v); };
  assert.equal(writeAll(b, 'starwake', { progress: { credits: 1 }, quality: 'low', volume: QUIET }), false);
  assert.equal(JSON.stringify([...b.map].sort()), JSON.stringify(JSON.parse(before).sort()));
});

test('storage tells onChange only about a real change', () => {
  let changes = 0;
  const s = createStorage('starwake', fakeBacking(), { onChange: () => { changes++; } });
  s.set('quality', 'low');
  s.set('quality', 'low');
  s.set('quality', 'high');
  assert.equal(changes, 2);
  assert.equal(s.get('quality', null), 'high');
});

test('with no server (the published build) there is no client at all', () => {
  assert.equal(createSaveClient({}, () => assert.fail('no network'), () => assert.fail('no beacon')), null);
  assert.equal(createSaveClient(undefined, () => {}, () => {}), null);
});

const reply = (status, body) => ({ ok: status < 300, status, json: async () => JSON.parse(body), text: async () => body });

test('the client lists, reads (checked), writes, and survives a server that is gone', async () => {
  const calls = [];
  const good = JSON.stringify(ok);
  const fetchFn = async (url, opts = {}) => {
    calls.push([url, opts.method ?? 'GET']);
    if (url === '/saves') return reply(200, JSON.stringify({ saves: [{ id: 'a' }] }));
    if (url === '/saves/a') return reply(200, good);
    if (url === '/saves/foreign') return reply(200, '{"hello":1}');
    if (url.startsWith('/saves/dup')) return reply(409, '{}');
    if (url === '/saves/w') return reply(204, '');
    throw new Error('down');
  };
  const beacons = [];
  const c = createSaveClient({ __starwakeSaves: true }, fetchFn, (u, b) => beacons.push([u, b]));
  assert.deepEqual(await c.list(), { ok: true, saves: [{ id: 'a' }] });
  assert.equal((await c.read('a')).ok, true);
  assert.equal((await c.read('foreign')).ok, false); // never loadable
  assert.equal((await c.read('missing')).ok, false);
  assert.equal((await c.write('w', ok)).ok, true);
  const dup = await c.write('dup', ok, { create: true });
  assert.equal(dup.ok, false);
  assert.equal(dup.exists, true);
  assert.ok(calls.some(([u]) => u === '/saves/dup?new=1'));
  c.beaconAutosave(ok);
  assert.equal(beacons[0][0], '/saves/autosave');
  assert.deepEqual(JSON.parse(beacons[0][1]), ok);
  const dead = createSaveClient({ __starwakeSaves: true }, async () => { throw new Error('x'); }, () => {});
  assert.equal((await dead.list()).ok, false);
  assert.equal((await dead.write('w', ok)).ok, false);
});

test('strange sights and having been through Communion are kept by a save, and full and not yet when it says nothing', () => {
  const kept = (keys) => { const { strange, communed } = sanitizeSave(buildSave('s', { progress: richProgress(), ...keys }, 5), 1).keys; return [strange, communed]; };
  assert.deepEqual(kept({ strange: 'less', communed: true }), ['less', true]);
  assert.deepEqual(kept({ strange: 'odd', communed: 'yes' }), ['full', false]);
  assert.deepEqual(kept({}), ['full', false]);
});

test('every key the game writes to storage survives a load (a new key must be added to sanitizeSave)', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const written = new Set([...src.matchAll(/storage\.set\((?:'(\w+)'|VOLUME_KEY)/g)].map((m) => m[1] ?? VOLUME_KEY));
  assert.ok(written.has(VOLUME_KEY), 'the volume is not kept');
  const { keys } = sanitizeSave(buildSave('k', { progress: {} }, 1), 1);
  for (const k of written) assert.ok(k in keys, `storage key "${k}" is dropped by a Load`);
});
