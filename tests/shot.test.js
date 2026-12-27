// The screenshot tool's pure parts (scripts/shot-lib.mjs): arguments, the port rule, finding Chrome, the blank check.
// No browser here: `npm run shot` is run by hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OWNER_PORTS, SHEET, chromeCandidates, findChrome, holdHour, imageStats, isOwnerPort, parseArgs, pickPort, sheetLayout, sheetTries } from '../scripts/shot-lib.mjs';
import { SCENARIOS } from '../scripts/shot-scenarios.mjs';

test('parseArgs: defaults and every option', () => {
  const d = parseArgs(['title']);
  assert.deepEqual([d.scenario, d.side, d.seed, d.sector, d.out, d.port], ['title', 'compact', null, 1, 'shots', null]);
  assert.deepEqual(d.size, { width: 1280, height: 720 });
  const o = parseArgs(['route', '--side', 'bloom', '--seed=42', '--sector', '9', '--size', '800x600', '--out', 'x', '--port', '5300', '--hour', '17.5', '--gpu', '--fonts']);
  assert.deepEqual([o.scenario, o.side, o.seed, o.sector, o.out, o.port, o.gpu, o.fonts], ['route', 'bloom', 42, 9, 'x', 5300, true, true]);
  assert.deepEqual(o.size, { width: 800, height: 600 });
  assert.deepEqual([d.hour, o.hour], [12, 17.5]);
  assert.throws(() => parseArgs(['x', '--hour', '25']), /0 to 24/);
  assert.equal(parseArgs(['--list']).list, true);
});

test('the hour is held from the moment the page has a game, before it draws', () => {
  const set = [], day = { set: (...a) => set.push(a) }, window = {};
  new Function('window', holdHour(18.5))(window);
  assert.equal(window.starwake, undefined);
  window.starwake = { day, sim: 1 };
  assert.deepEqual([set, window.starwake.sim], [[[18.5, false]], 1]);
  const old = {};
  new Function('window', holdHour(0, true))(old);
  old.starwake = { sim: 2 }; // a build from before it had a day
  assert.equal(old.starwake.sim, 2);
});

test('parseArgs: refuses bad input with a message', () => {
  for (const bad of [[], ['a', 'b'], ['x', '--side', 'orc'], ['x', '--seed', 'abc'], ['x', '--seed'], ['x', '--sector', '0'],
    ['x', '--size', '10x10'], ['x', '--size', '800'], ['x', '--nope'], ['x', '--out']]) {
    assert.throws(() => parseArgs(bad), Error, JSON.stringify(bad));
  }
});

test('the owner ports are never used or accepted', () => {
  for (const p of OWNER_PORTS) {
    assert.equal(isOwnerPort(p), true);
    assert.throws(() => parseArgs(['x', '--port', String(p)]), /owner/);
  }
  assert.deepEqual([...OWNER_PORTS], [5173, 5182, 5183]);
});

test('pickPort: the first free port from the start, skipping owner ports even when "free"', async () => {
  const tried = [];
  assert.equal(await pickPort(async (p) => { tried.push(p); return p >= 5292; }), 5292);
  assert.deepEqual(tried, [5290, 5291, 5292]);
  for (const owner of OWNER_PORTS) {
    const seen = [];
    const got = await pickPort(async (p) => { seen.push(p); return true; }, owner - 1);
    assert.ok(!OWNER_PORTS.includes(got));
    assert.ok(!seen.some(isOwnerPort), 'an owner port was even probed');
  }
  await assert.rejects(pickPort(async () => false), /no free port/);
});

test('findChrome: CHROME first, then the usual places per platform, a clear error if none', () => {
  assert.equal(chromeCandidates('darwin', { CHROME: '/x/chrome' })[0], '/x/chrome');
  assert.ok(chromeCandidates('darwin', {}).includes('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'));
  const win = chromeCandidates('win32', { PROGRAMFILES: 'C:\\Program Files', LOCALAPPDATA: 'C:\\L' });
  assert.ok(win.some((p) => p.endsWith('chrome.exe') && p.includes('Program Files')));
  assert.ok(win.some((p) => p.includes('C:\\L')));
  assert.equal(findChrome('darwin', {}, (p) => p.includes('Google Chrome')), '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
  assert.throws(() => findChrome('darwin', {}, () => false), /CHROME/);
  assert.throws(() => findChrome('darwin', { CHROME: '/typo' }, (p) => p !== '/typo'), /does not exist/);
});

test('imageStats: a black or flat picture is blank, a varied one is not', () => {
  const flat = (v) => new Uint8Array(400).fill(v).map((x, i) => (i % 4 === 3 ? 255 : x));
  assert.equal(imageStats(flat(0)).blank, true);
  assert.equal(imageStats(flat(120)).blank, true);
  const varied = flat(0).map((x, i) => (i % 4 !== 3 && (i >> 2) % 2 ? 200 : x));
  assert.equal(imageStats(varied).blank, false);
});

test('every scenario is a function of the options returning steps with a known verb', () => {
  const verbs = ['click', 'key', 'wait', 'call', 'settle', 'hover', 'shot'];
  for (const [name, s] of Object.entries(SCENARIOS)) {
    assert.ok(s.describe, name);
    const steps = s.steps({ side: 'compact', seed: 1, sector: 1 });
    assert.ok(steps.length > 0 && steps.some((x) => x.shot), `${name} takes a shot`);
    for (const step of steps) assert.ok(verbs.some((v) => v in step), `${name}: ${JSON.stringify(step)}`);
  }
});

test('--sheet and --before (which implies it) are read', () => {
  assert.equal(parseArgs(['boss']).sheet, false);
  assert.equal(parseArgs(['boss', '--sheet']).sheet, true);
  const o = parseArgs(['boss', '--before', '../x/shots']);
  assert.deepEqual([o.sheet, o.before], [true, '../x/shots']);
  assert.throws(() => parseArgs(['boss', '--before']), /needs a value/);
});

test('a contact sheet is at most 1600 wide, two to a row, or before beside after', () => {
  const size = { width: 1280, height: 720 };
  assert.deepEqual([sheetLayout(1, size).width, sheetLayout(3, size).width, sheetLayout(3, size).cells.length], [1280, SHEET.width, 3]);
  const paired = sheetLayout(2, size, true);
  assert.equal(paired.width, SHEET.width);
  assert.equal(paired.cells.length, 4);
  assert.equal(paired.cells[0].y, paired.cells[1].y);
  assert.deepEqual([paired.cells[0].x, paired.cells[1].x], [0, 800]);
  const wide = sheetLayout(7, size, false, 3);
  assert.deepEqual([wide.width, wide.cells[2].x, wide.cells[3].x, wide.cells[6].y > wide.cells[5].y], [1599, 1066, 0, true]);
  assert.ok(sheetTries()[0].scale === 1 && sheetTries().at(-1).scale < 0.5);
});
