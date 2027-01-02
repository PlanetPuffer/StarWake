// What you buy, fit and gain, heard (src/audio/dock.js; the sound design, §6): which sound each asks for, in a menu and in
// the fight, and how a flight of ships out of your bay is one sound.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createAudio } from '../src/audio/audio.js';
import { mergeVolume } from '../src/audio/volume.js';
import { DOCK_SOUNDS, soundGains, soundPurchase } from '../src/audio/dock.js';
import { BUSES } from '../src/audio/mix.js';
import { RANKS, SHIPS, buy, startingProgress } from '../src/sim/progress.js';
import { improveCapital } from '../src/sim/capitalstate.js';
import { MAX_LEVEL } from '../src/sim/arsenal.js';
import { fakeContext, fakeTimer } from './audiokit.js';

const ON = mergeVolume({ music: 1, effects: 1, off: false });
/** What is asked of an audio, as `[sound, ...arguments]`. */
function asking() {
  const asked = [];
  return { asked, audio: new Proxy({}, { get: (_, name) => (...args) => { asked.push([name, ...args]); } }) };
}

test('what you buy is heard as what it is: a level by the one reached, a ship, or anything else', () => {
  let progress = { ...startingProgress(1), credits: 1e7, defeated: Object.fromEntries(Object.values(SHIPS).filter((s) => s.milestone).map((s) => [s.milestone, 1])) };
  const { audio, asked } = asking(), { ship } = progress;
  const other = Object.keys(SHIPS).find((id) => id !== ship && !SHIPS[id].side);
  for (const purchase of [...Array(4).fill({ kind: 'track', id: 'hull', ship }), { kind: 'level', id: 'pulse' }, { kind: 'unlock', id: 'flak' }, { kind: 'slot', group: 'module', ship }, { kind: 'ship', id: other }, { kind: 'consumable', id: 'repairkit' }]) {
    const r = buy(progress, purchase);
    assert.ok(r.ok, `${purchase.kind}: ${r.reason}`);
    progress = r.progress;
    soundPurchase(audio, purchase, progress);
  }
  soundPurchase(audio, { kind: 'seed', id: 'mimic' }, progress); // a Bloom pilot's, sold elsewhere (broodshop.js)
  assert.deepEqual(asked, [['levelUp', 2], ['levelUp', 3], ['levelUp', 4], ['levelUp', MAX_LEVEL], ['levelUp', 2], ['buy'], ['buy'], ['shipBought'], ['buy'], ['buy']]);
});

test("improving a part of your capital is heard as a high level reached, the second and last ringing on", () => {
  let progress = { ...startingProgress(1), side: 'hegemony', credits: 1e6, warsWon: { hegemony: 1 } };
  const { audio, asked } = asking();
  for (let i = 0; i < 2; i++) {
    progress = improveCapital(progress, 'engines').progress;
    soundPurchase(audio, { kind: 'part', id: 'engines' }, progress);
  }
  assert.deepEqual(asked, [['levelUp', MAX_LEVEL - 1], ['levelUp', MAX_LEVEL]]);
});

test("a run's summary sounds the rank it reached: your side's before a ship's, and nothing for a run that reached none", () => {
  const { audio, asked } = asking(), ship = (rank, reached) => ({ ship: 'wayfarer', rank, reached });
  soundGains(audio, { standing: { side: 'bloom', reached: true }, mastery: [ship(1, true)] });
  soundGains(audio, { standing: { side: 'compact', reached: false }, mastery: [ship(1, false), ship(RANKS.length, true)] });
  soundGains(audio, { standing: null, mastery: [] });
  soundGains(audio, { standing: null, mastery: [ship(2, false)] });
  assert.deepEqual(asked, [['rankUp', 'bloom'], ['levelUp', MAX_LEVEL]]);
});

test('each is heard in a menu, where the fight is not, and in the bay with the fight going on; with the sound off none makes a context', () => {
  const args = { levelUp: [3], rankUp: ['hegemony'] };
  for (const name of Object.keys(DOCK_SOUNDS)) for (const flying of [false, true]) {
    const fake = fakeContext(), audio = createAudio(fake.Ctx, { volume: ON, ...fakeTimer() });
    if (flying) audio.resume();
    audio[name](...(args[name] ?? []));
    assert.equal(audio.playing('dock'), 1, `${name}, ${flying ? 'flying' : 'in a menu'}`);
    const off = fakeContext(), silent = createAudio(off.Ctx, { volume: { ...ON, off: true }, ...fakeTimer() });
    if (flying) silent.resume();
    silent[name](...(args[name] ?? []));
    assert.equal(off.contexts.length, 0, name);
  }
});

test('several of your wing at your bay are one sound; an order is always heard, however soon after', () => {
  const fake = fakeContext(), audio = createAudio(fake.Ctx, { volume: ON, ...fakeTimer() }), there = { near: 0.5, side: 0.3, level: 1, theirs: true };
  audio.resume();
  /** Whether `play` makes a sound `after` seconds. */
  const heard = (after, play) => { fake.clock().currentTime += after; const n = fake.log.length; play(); return fake.log.length > n; };
  assert.deepEqual([[0, there], [0.45, there], [0.2, undefined], [0.1, there], [0.8, there]].map(([after, place]) => heard(after, () => audio.order(place))), [true, false, true, false, true]);
  assert.deepEqual([0, 1 / 60, 1].map((after) => heard(after, () => audio.mend())), [true, false, true], 'a patch bought and done at once is one sound');
});

test('buying as fast as you can click never fills the dock', () => {
  const fake = fakeContext(), audio = createAudio(fake.Ctx, { volume: ON, ...fakeTimer() });
  for (let i = 0; i < 40; i++) {
    audio.levelUp(5);
    fake.clock().currentTime += 0.1;
    assert.ok(audio.playing('dock') <= BUSES.dock.cap + 2);
  }
});

test('each thing main.js does in the dock, the bay, the warp shop and a trap asks for its own sound, once it is done', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const does = {
    repairInBay: ['mend'], rearmInBay: ['arm'], sendInBay: ['order'], mendInBay: ['mend'], fetchInBay: ['order'], hurryInBay: ['mend'], swapInBay: ['shipBought'],
    buyInWarp: ['buy'], callInBay: [], stayInBay: [], finishRun: ['setPlace', 'soundGains'], arrive: ['snared'],
    onBuy: ['soundPurchase'], onChooseShip: ['fit'], onChooseSide: [], onChoosePerk: ['fit'], onPickMate: ['fit'], onFitRelic: ['fit'], redrawRoute: ['fit'], onBuyMate: ['levelUp'], onFix: ['mend'], onImprove: ['soundPurchase'], onBuyOwn: ['soundPurchase'], onLoadout: ['fit'],
  };
  for (const [name, sounds] of Object.entries(does)) {
    const body = main.match(new RegExp(`\\n( *)(?:function )?${name}\\(.*\\) \\{.*(\\n[^]*?)\\n\\1\\}`))?.[2];
    assert.ok(body, `main.js has no ${name}`);
    const asked = [...body.matchAll(/\baudio\.(\w+)\(|\b(sound(?:Gains|Purchase))\(/g)];
    assert.deepEqual(asked.map((m) => m[1] ?? m[2]), sounds, name);
    if (asked.length) assert.ok(asked[0].index > body.lastIndexOf('return;'), `${name} sounds before it knows it can`);
  }
});
