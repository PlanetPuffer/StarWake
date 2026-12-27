// Where the GPU time of a High frame goes, and what a lever would save of it, scene by scene: `node
// tests/tools/framesplit.mjs --scenes space,battle`. The built game stands in a scene (gamepage.mjs's, as gpuframe.mjs draws
// it) and one frame of it is drawn over and over, whole and with one thing left out or changed (S.ways below), a few frames
// of each at a time in a new order every round, so a busy machine slows them all alike. Each frame is timed by itself on
// the GPU (a timer query). Prints, for the whole frame and each way, the least (a twentieth are under it) and the middle
// of its frames in ms, and what its least takes off the whole's: the least is the one to trust, the middle shows how busy the
// machine was.
//
//   --scenes a,b   the scenes (default the six below)     --ways a,b     only these of its ways (default all), a+b: both at once
//   --rounds N     rounds (default 20)                    --frames N     frames of each a round (default 6)
//   --ratio N      device pixel ratio (default 2)         --size WxH     the window (default 1728x1000)
//   --shots dir    also save the frame each way, as PNGs
//   --html f       another build's dist/starwake.html     --what         also print what stands in the scene, by its part of
//                                                                        the view, with the draws and triangles of each
//   --more f.js    page code that adds ways of your own to `split.ways`, by `split.reshade(test, edit)`: the materials of
//                  the objects `test` picks with their fragment shader through `edit`, to find what in a shader costs
//   --html a=f,b=g builds compared, for ways: what each after the first takes off the first's frame
//
// Parts overlap (what one hides the next shows), so they do not add up to the whole. The chip's speed follows what else
// draws: compare the rows of one run, never two runs. For what a second of play costs, in watts too, see heat.mjs.
//
// Found with it (December 2026, M2 Pro, `space` at ratio 2, 5.7 ms): the scene's 4 samples of half floats cost 3.0 of it, 1.9
// of that their resolve, which reads them all back; what is in the scene 0.3; the output 0.6. invalidateFramebuffer, of the
// samples, their depth or what they are resolved into, takes nothing off: Chrome resolves in a pass of its own, after they are stored.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../scripts/shot-lib.mjs';
import { SCENES, builtPage, openGame, setScene } from './gamepage.mjs';

/** Page code: the levers, `ways[name]() -> undo`. Quads are counted as the frame draws them: bright, ten blurs, their sum, output. */
const PAGE = `(() => {
  const sw = starwake, { gfx } = sw, r = gfx.renderer, gl = r.getContext(), render = r.render.bind(r), setTarget = r.setRenderTarget.bind(r);
  const S = window.split = { target: null, skip: null, quad: 0 };
  r.setRenderTarget = (t, ...a) => { if (t?.samples) S.target = t; setTarget(t, ...a); };
  r.render = (scene, camera) => {
    if (scene === gfx.scene) { S.quad = 0; return render(scene, camera); }
    if (!S.skip?.(S.quad++)) render(scene, camera);
    else if (S.shooting) r.clear(); // timed, what it left last stays: a picture must not show it
  };
  const hide = (test) => () => {
    const hidden = [];
    gfx.scene.traverse((o) => { if (o.material && o.layers.mask && test(o)) { hidden.push([o, o.layers.mask]); o.layers.mask = 0; } });
    return () => { for (const [o, m] of hidden) o.layers.mask = m; };
  };
  // What a kind of shading costs over a plain lit surface in its place: every material \`test\` picks, shaded plainly.
  const plain = (test) => () => {
    const was = [], made = new Map();
    const stand = (m) => { if (!made.has(m)) { const p = new m.constructor(); p.copy(m); p.defines = p.constructor === m.constructor && m.isMeshStandardMaterial ? { STANDARD: '' } : undefined; p.onBeforeCompile = () => {}; p.customProgramCacheKey = () => 'plain'; p.map = p.bumpMap = null; made.set(m, p); } return made.get(m); };
    gfx.scene.traverse((o) => { if (o.isMesh && [o.material].flat().some((m) => m.isMeshLambertMaterial || m.isMeshStandardMaterial) && test(o)) { was.push([o, o.material]); o.material = Array.isArray(o.material) ? o.material.map(stand) : stand(o.material); } });
    return () => { for (const [o, m] of was) o.material = m; for (const p of made.values()) p.dispose(); };
  };
  const key = (o) => first(o).customProgramCacheKey?.() ?? '';
  const first = (o) => [o.material].flat()[0];
  const skip = (test) => () => { S.skip = test; return () => { S.skip = null; }; };
  const samples = (n) => () => { const t = S.target, was = t.samples; t.dispose(); t.samples = n; return () => { t.dispose(); t.samples = was; }; };
  const ratio = (n) => () => {
    const was = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio');
    Object.defineProperty(window, 'devicePixelRatio', { value: n, configurable: true, writable: true });
    gfx.resize();
    return () => { Object.defineProperty(window, 'devicePixelRatio', was); gfx.resize(); };
  };
  const wrap = (name, make) => () => { const own = gl[name]; gl[name] = make(own.bind(gl)); return () => { delete gl[name]; }; };
  S.ways = {
    sky: hide((o) => /sky|backdrop/i.test(o.name) || first(o).side === 1 && o.frustumCulled === false),
    seethrough: hide((o) => first(o).transparent),
    solid: hide((o) => !first(o).transparent),
    everything: hide(() => true),
    ground: plain((o) => /groundDetail/.test(key(o)) && !o.isInstancedMesh), props: plain((o) => o.isInstancedMesh), hulls: plain((o) => first(o).isMeshStandardMaterial), surfaces: plain(() => true),
    points: hide((o) => o.isPoints), instanced: hide((o) => o.isInstancedMesh),
    bloom: skip((q) => q < 12),
    bright: skip((q) => q === 0), blur1: skip((q) => q === 1 || q === 2), blur2: skip((q) => q === 3 || q === 4), blur3to5: skip((q) => q >= 5 && q <= 10), sum: skip((q) => q === 11), output: skip((q) => q === 12),
    samples2: samples(2), samples1: samples(0),
    'x1.85': ratio(1.85), 'x1.75': ratio(1.75), 'x1.6': ratio(1.6), 'x1.5': ratio(1.5), x1: ratio(1),
    resolve: wrap('blitFramebuffer', () => () => {}),
    nothing: () => () => {},
  };
  S.key = key;
  S.reshade = (test, edit, name = edit.toString()) => () => {
    const was = new Map();
    gfx.scene.traverse((o) => { if (o.isMesh && test(o)) for (const m of [o.material].flat()) if (!was.has(m)) was.set(m, [m.onBeforeCompile, m.customProgramCacheKey]); });
    for (const [m, [before, own]] of was) {
      m.onBeforeCompile = (shader, renderer) => { before.call(m, shader, renderer); shader.fragmentShader = edit(shader.fragmentShader); };
      m.customProgramCacheKey = () => own.call(m) + name;
      m.needsUpdate = true;
    }
    return () => { for (const [m, [before, own]] of was) { m.onBeforeCompile = before; m.customProgramCacheKey = own; m.needsUpdate = true; } };
  };
  S.go = (way) => { const undos = way.split('+').map((w) => S.ways[w]()); return () => { for (const undo of undos.reverse()) undo(); }; };
  const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2'), pixel = new Uint8Array(4);
  S.time = async (way, frames) => {
    const undo = way && S.go(way), asked = [], ms = [];
    try {
      gfx.render(); // what changed is made anew
      for (let i = 0; i < frames; i++) {
        asked.push(gl.createQuery());
        gl.beginQuery(timer.TIME_ELAPSED_EXT, asked[i]);
        gfx.render();
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); // waits for it
        gl.endQuery(timer.TIME_ELAPSED_EXT);
      }
    } finally { undo?.(); }
    for (const q of asked) {
      while (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) await new Promise((r) => setTimeout(r, 1));
      ms.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
      gl.deleteQuery(q);
    }
    if (gl.getParameter(timer.GPU_DISJOINT_EXT)) return []; // the chip's clock broke off: none of these count
    return ms;
  };
  S.shoot = (way) => { const undo = way && S.go(way); S.shooting = true; try { gfx.render(); return r.domElement.toDataURL('image/png'); } finally { S.shooting = false; undo?.(); } };
  S.what = () => {
    const out = {}, { info } = r;
    const count = (label, objects) => {
      const on = new Set(objects), undo = hide((o) => !on.has(o))();
      info.autoReset = false; info.reset(); r.setRenderTarget(S.target); render(gfx.scene, gfx.camera); r.setRenderTarget(null); info.autoReset = true; undo();
      if (info.render.calls) out[label] = [info.render.calls, info.render.triangles];
    };
    const list = (o) => { const all = []; o.traverse((c) => { if (c.material) all.push(c); }); return all; };
    for (const top of [...gfx.scene.children, ...gfx.scene.children[0].children]) if (top !== gfx.scene.children[0]) {
      const all = list(top); if (!all.length) continue;
      const m = first(all[0]);
      count((top.name || all[0].name || top.type) + ' ' + m.type + (m.name ? ':' + m.name : '') + (m.transparent ? ' see-through' : '') + ' x' + all.length + ' #' + Object.keys(out).length, all);
    }
    return out;
  };
})()`;

const o = { scenes: ['space', 'battle', 'fullbattle', 'rocky', 'city', 'homeground'], ways: null, rounds: 20, frames: 6, ratio: 2, size: [1728, 1000], html: null, more: null, what: false, shots: null };
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  const flag = argv[i], value = () => argv[++i] ?? (() => { throw new Error(`${flag} needs a value`); })();
  if (flag === '--scenes') o.scenes = value().split(',');
  else if (flag === '--ways') o.ways = value().split(',');
  else if (flag === '--rounds' || flag === '--frames' || flag === '--ratio') o[flag.slice(2)] = Number(value());
  else if (flag === '--size') o.size = value().split('x').map(Number);
  else if (flag === '--html') o.html = value().split(',').map((h) => h.split('=')).map(([name, file]) => (file ? [name, file] : ['', name]));
  else if (flag === '--shots') { o.shots = resolve(value()); mkdirSync(o.shots, { recursive: true }); }
  else if (flag === '--more') o.more = readFileSync(value(), 'utf8');
  else if (flag === '--what') o.what = true;
  else throw new Error(`unknown option ${flag}`);
}
const known = (names, all, what) => { for (const n of names) if (!all.includes(n)) throw new Error(`no ${what} ${n}: ${all.join(', ')}`); };
known(o.scenes, Object.keys(SCENES), 'scene');
if (o.ways && o.html?.length > 1) throw new Error('--ways or two builds, not both');
const share = (list, at) => list.toSorted((a, b) => a - b)[Math.floor((list.length - 1) * at)];
const browser = await chromium.launch({ executablePath: findChrome(), headless: true, args: [...chromeArgs({ gpu: true }), '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
try {
  const tabs = {};
  for (const [name, file] of o.html ?? [['', builtPage()]]) {
    tabs[name] = await openGame(browser, file, o);
    await tabs[name].evaluate(PAGE);
    if (o.more) await tabs[name].evaluate(o.more);
  }
  const [tab, ...others] = Object.values(tabs);
  const whole = others.length ? Object.keys(tabs)[0] : 'whole';
  const ways = others.length ? Object.keys(tabs).slice(1) : o.ways ?? await tab.evaluate(() => Object.keys(split.ways));
  if (!others.length) known(ways.flatMap((w) => w.split('+')), await tab.evaluate(() => Object.keys(split.ways)), 'way');
  console.log(`ms of GPU a High frame, ${o.size.join('x')} at ${o.ratio}x, ${o.rounds} rounds`);
  for (const scene of o.scenes) {
    for (const t of Object.values(tabs)) {
      await setScene(t, SCENES[scene]);
      await t.evaluate('starwake.gfx.render()');
    }
    const read = Object.fromEntries([whole, ...ways].map((w) => [w, []]));
    for (let round = 0; round < o.rounds; round++) {
      for (const w of Object.keys(read).sort(() => Math.random() - 0.5)) read[w].push(...await (tabs[w] ?? tab).evaluate(([w, n]) => split.time(w, n), [tabs[w] || w === whole ? null : w, o.frames]));
    }
    console.log(`${scene.padEnd(14)}  least  middle  takes off`);
    for (const [w, ms] of Object.entries(read)) console.log(`  ${w.padEnd(12)}${share(ms, 0.05).toFixed(2).padStart(7)}${share(ms, 0.5).toFixed(2).padStart(8)}${w === whole ? '' : (share(read[whole], 0.05) - share(ms, 0.05)).toFixed(2).padStart(11)}`);
    if (o.shots) for (const w of [whole, ...ways]) writeFileSync(join(o.shots, `${scene}-${w}.png`), Buffer.from((await (tabs[w] ?? tab).evaluate((w) => split.shoot(w), tabs[w] || w === whole ? null : w)).split(',')[1], 'base64'));
    if (o.what) for (const [k, [calls, tris]] of Object.entries(await tab.evaluate('split.what()')).sort((a, b) => b[1][1] - a[1][1]).slice(0, 25)) console.log(`    ${String(calls).padStart(5)} draws ${String(tris).padStart(9)} tris  ${k}`);
  }
} finally {
  await browser.close();
}
