// What the game's sound costs as it is played, in real time and not aloud: the unpacked sounds in memory through a run of three sectors, and the audio thread's milliseconds a second in a hot fight.
//
//   node tests/tools/soundlive.mjs memory [--html build.html] [--each 0.4]      one a while: what is held, piece by piece, at the most of each stage
//   node tests/tools/soundlive.mjs thread [--html build.html] [--seconds 20] [--parts yes] [--fight synth-fight]    the same fight for any build, main's too: run both one after the other, on a quiet machine
//
// memory: each sector has a seed of its own (so its own calm piece, and its fight a style), and is 6 s of calm flight, a real wave whose music is taken up through its levels, you badly hurt at 3 and at 4, and 16 s of calm again. What no one holds any more is
// collected before each count, so this is what the game itself keeps: `music`, what was unpacked from a pack; `others`, every other buffer made. thread: the seven ships of a wave about
// you, which you cannot be shot down by nor shoot, the music of a build that has it recorded held at its top level; the time is the audio thread's own, by Chrome's trace. --fight: this style in every fight.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../scripts/shot-lib.mjs';
import { readPack } from '../../src/audio/pack.js';
import { builtPage, launch, onlyPiece, openPage, root, setScene, toDock } from './gamepage.mjs';

const [what, ...args] = process.argv.slice(2), opt = { each: 0.4, seconds: 20 };
for (let i = 0; i < args.length; i += 2) opt[args[i].slice(2)] = args[i + 1];
if (!['memory', 'thread'].includes(what)) throw new Error('memory or thread?');

/** Page code: every buffer made is known for as long as it is held, and by how many packed bytes it came from. */
const COUNTED = `{
  const made = [], know = (buffer, from) => { made.push({ ref: new WeakRef(buffer), from, size: buffer.length * buffer.numberOfChannels * 4 }); return buffer; };
  const { decodeAudioData, createBuffer } = BaseAudioContext.prototype;
  BaseAudioContext.prototype.decodeAudioData = function (bytes, ...a) { const from = bytes.byteLength; return decodeAudioData.call(this, bytes, ...a).then((b) => know(b, from)); };
  BaseAudioContext.prototype.createBuffer = function (...a) { return know(createBuffer.apply(this, a), 0); };
  globalThis.heldNow = () => made.filter(({ ref }) => ref.deref()).map(({ from, size }) => [from, size]);
}`;
const SECTOR = (n) => `if (!sw.jumpToSector(${n}, { sectorSeed: ${n}, boss: null, planet: false, twist: null, battle: null, capital: null, mix: { kind: 'solo', wing: 0 } })) throw new Error('no sector'); sw.sim.invincible = true;
  sw.sim.phaseTimer = 1e3;`;
const WAVE = "sw.sim.phase = 'breather'; sw.sim.waveIndex = sw.sim.waveTotal - 2; sw.sim.phaseTimer = 0;";
/** Page code: the music's heat and your wounds are the tool's to say. */
const TOLD = `{ const { audio } = sw; if (audio.setHeat && !sw.say) { const { setHeat, setHurt } = audio; audio.setHeat = audio.setHurt = () => {}; sw.say = (level, hurt) => { setHeat(level); setHurt(hurt); }; } }`;
const STAGES = [['calm', 6, 'sw.say?.(0, false);'], ['level 1', 10, `sw.say?.(1, false); ${WAVE}`], ['level 2', 10, 'sw.say?.(2, false);'], ['level 3', 12, 'sw.say?.(3, false);'], ['3, hurt', 6, 'sw.say?.(3, true);'],
  ['level 4', 20, 'sw.say?.(4, false);'], ['4, hurt', 7, 'sw.say?.(4, true);'], ['level 4', 8, 'sw.say?.(4, false);'], ['over', 16, 'sw.sim.skipWave(); if (sw.sim.gate) sw.sim.gate.radius = 0;']];

const browser = await chromium.launch({ executablePath: findChrome(), headless: true, args: chromeArgs({ gpu: true }) });
try {
  const tab = await openPage(browser, opt.html ?? builtPage(), { size: [960, 600], ratio: 1, scripts: [COUNTED, ...(opt.fight ? [onlyPiece(opt.fight)] : [])] });
  const cdp = await tab.context().newCDPSession(tab), wait = (s) => tab.waitForTimeout(1000 * s);
  const scene = async (code) => { await setScene(tab, code); await tab.evaluate(() => starwake.loop.setPaused(false)); };
  await toDock(tab);
  await launch(tab);
  await tab.evaluate(() => starwake.audio.setVolume({ ...starwake.audio.volume, off: false })); // a new player's is off
  await (what === 'memory' ? memory : thread)({ tab, cdp, wait, scene });
  await tab.evaluate(() => starwake.loop.setPaused(true));
} finally {
  await browser.close();
}

async function memory({ tab, cdp, scene }) {
  const names = new Map();
  for (const file of readdirSync(join(root, 'music'))) if (file.endsWith('.pack')) {
    for (const [name, { pieces }] of Object.entries(readPack(new Uint8Array(readFileSync(join(root, 'music', file))).buffer).layers)) pieces.forEach((p, n) => names.set(p.byteLength, `${file.split('.')[0]} ${name}${n}`));
  }
  const mb = (x) => (x / 1e6).toFixed(1), sum = (list) => list.reduce((a, [, size]) => a + size, 0);
  let most = null;
  for (const n of [9, 10, 11]) for (const [stage, seconds, code] of STAGES) {
    await scene(`${stage === 'calm' ? SECTOR(n) : ''} ${TOLD} ${code}`);
    const until = Date.now() + 1000 * seconds;
    let top = null, count = 0, total = 0;
    while (Date.now() < until) {
      await cdp.send('HeapProfiler.collectGarbage');
      const [held, level] = await tab.evaluate(() => [heldNow(), starwake.audio.fightLevel?.()]), all = sum(held);
      count++;
      total += all;
      if (!top || all > top.all) top = { all, held, level };
      await tab.waitForTimeout(1000 * opt.each);
    }
    const music = top.held.filter(([from]) => from), list = Object.entries(Object.groupBy(music, ([from]) => (names.get(from) ?? '? ?').split(' ')[0])).map(([pack, of]) => `${pack} ${mb(sum(of))} (${of.map(([from]) => (names.get(from) ?? '?').split(' ')[1]).join(' ')})`);
    console.log(`sector ${n}, ${stage.padEnd(8)} most ${mb(top.all)} MB, middle ${mb(total / count)}: music ${mb(sum(music))}, others ${mb(top.all - sum(music))}; at level ${top.level ?? '-'}: ${list.join(', ')}`);
    if (!most || top.all > most) most = top.all;
  }
  console.log(`the most held at once: ${mb(most)} MB`);
}

async function thread({ tab, cdp, wait, scene }) {
  await scene(`${SECTOR(9)} ${TOLD} sw.say?.(4, false);`);
  await wait(6); // what has no recorded music by the time a fight begins leaves it to the band
  await scene(WAVE);
  await wait(30); // up through the levels
  const events = [];
  cdp.on('Tracing.dataCollected', ({ value }) => events.push(...value));
  await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['webaudio', 'audio', ...(opt.parts ? ['disabled-by-default-webaudio.audionode'] : [])], excludedCategories: ['*'] } });
  await wait(Number(opt.seconds));
  const done = new Promise((resolve) => { cdp.once('Tracing.tracingComplete', resolve); });
  await cdp.send('Tracing.end');
  await done;
  const by = {};
  for (const { ph, name, dur = 0, tdur = 0 } of events) if (ph === 'X') { const x = by[name] ??= { n: 0, dur: 0, tdur: 0 }; x.n++; x.dur += dur; x.tdur += tdur; }
  console.log(`level ${await tab.evaluate(() => starwake.audio.fightLevel?.())}, heard ${await tab.evaluate(() => starwake.audio.music?.())}, ${await tab.evaluate(() => starwake.sim.enemies.filter((e) => e.alive).length)} of theirs`);
  for (const [name, { n, dur, tdur }] of Object.entries(by).sort(([, a], [, b]) => b.dur - a.dur).slice(0, opt.parts ? 20 : 4)) console.log(`  ${name}: ${(dur / 1000 / opt.seconds).toFixed(1)} ms a second, ${(tdur / 1000 / opt.seconds).toFixed(1)} of it the thread's own, ${(n / opt.seconds).toFixed(0)} times`);
}
