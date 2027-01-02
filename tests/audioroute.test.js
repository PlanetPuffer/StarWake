// Every sound main.js asks for, as it is asked for: nothing else would notice a call with its place in the wrong argument.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SOUNDS } from '../src/audio/sounds.js';

const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');

/** The arguments of the call whose bracket opens at `from`, as written. */
function argsAt(from) {
  const args = [''];
  for (let i = from + 1, depth = 0; ; i++) {
    const c = main[i];
    if (depth === 0 && c === ')') return args[0].trim() ? args.map((a) => a.trim()) : [];
    if ('([{'.includes(c)) depth++;
    if (')]}'.includes(c)) depth--;
    if (depth === 0 && c === ',') args.push('');
    else args[args.length - 1] += c;
  }
}

test("every sound the game asks for is one there is, its place after its own arguments", () => {
  const calls = [...main.matchAll(/\baudio\.(\w+)\(/g)].filter(([, name]) => name in SOUNDS);
  assert.ok(calls.length > 100, `${calls.length} calls`);
  for (const call of calls) {
    const name = call[1], args = argsAt(call.index + call[0].length - 1), { takes } = SOUNDS[name], as = `${name}(${args.join(', ')})`;
    assert.ok(args.length <= takes + 1, `${as}: it takes ${takes} and a place`);
    args.forEach((a, i) => assert.equal(/^(\{ \.\.\.)?(heard|from)\(|^\{ level/.test(a), i === takes, as));
  }
  const known = new Set([...Object.keys(SOUNDS), 'sayWaiting', 'sounding', 'also', 'resume', 'suspend', 'pause', 'setHidden', 'setPage', 'setMusic', 'setPlace', 'wakenBy', 'setVolume', 'sample', 'volume', 'cut', 'setEngine', 'setWind', 'setBurner', 'setFlare', 'setGuns', 'setCharge', 'setCarbine', 'setSnare', 'setTunnel', 'setChord', 'finish', 'carry', 'expect', 'js']);
  for (const [, name] of main.matchAll(/\baudio\.(\w+)/g)) assert.ok(known.has(name), `audio.${name}`);
});

test("the weather, the wind and a dead ship's hull are asked for as they are to be heard", () => {
  const said = (what) => assert.ok(main.includes(what), what);
  said('audio.gustTell(tellSeconds(ev))');
  said('audio.groundTell(tellSeconds(ev), heard(ev.pos))'); // far off it is not heard
  said('audio.setEngine(p.alive ? speedShare(p.flight.velocity.length(), sim.playerParams) : 0, boosting, 1 - cover)'); // the tunnel shuts it out whole, its idling too
  said('audio.setWind(Math.max(windOn(sim), takeoff ? takeoff.flown.wind : 0) * (1 - cover))'); // over your base too; the tunnel shuts it out
  said('if (groans(sim)) audio.hullGroan(heard(sim.deadShip.flight.position, FULL))');
});
