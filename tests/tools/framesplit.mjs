// Where the GPU time of a High frame goes, and what a lever would save of it, scene by scene: `node
// tests/tools/framesplit.mjs --scenes space,battle`. The built game stands in a scene (gamepage.mjs's, as gpuframe.mjs draws
// it) and one frame of it is drawn over and over, whole and with one thing left out or changed (S.ways below), in turn in the same
// page, so a busy machine slows them all alike. Prints the milliseconds of the whole frame and what each way takes off it.
//
//   --scenes a,b   the scenes (default the six below)     --ways a,b     only these of its ways (default all)
//   --rounds N     rounds, in turn (default 7)            --frames N     frames a reading (default 12)
//   --ratio N      device pixel ratio (default 2)         --size WxH     the window (default 1728x1000)
//   --shots dir    also save the frame each way, as PNGs
//   --html f       another build's dist/starwake.html     --what         also print what stands in the scene, by its part of
//                                                                        the view, with the draws and triangles of each
//
//   --html a=f,b=g builds compared, for ways: what each after the first takes off the first's frame
//
// What a way takes off is the middle of the rounds' differences, each to the whole frames before and after it; the ± is half the
// spread of their middle half: a saving under it is not one. Parts overlap (what one hides the next shows), so they do
// not add up to the whole. The time is what macOS counts for this Chrome alone, so what else draws only changes the chip's
// speed; for watts see heat.mjs. macOS only.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../scripts/shot-lib.mjs';
import { SCENES, builtPage, gpuMs, openGame, setScene } from './gamepage.mjs';

/** Page code: the levers, `ways[name]() -> undo`. Quads are counted as the frame draws them: bright, ten blurs, their sum, output. */
const PAGE = `(() => {
  const sw = starwake, { gfx } = sw, r = gfx.renderer, gl = r.getContext(), render = r.render.bind(r), setTarget = r.setRenderTarget.bind(r);
  const S = window.split = { target: null, skip: null, quad: 0, before: null };
  const glow = new Set();
  r.setRenderTarget = (t, ...a) => { if (t?.samples) S.target = t; else if (t && t !== S.target && S.quads) glow.add(t); setTarget(t, ...a); };
  r.render = (scene, camera) => {
    if (scene === gfx.scene) { S.quad = 0; S.quads = true; return render(scene, camera); }
    if (!S.skip?.(S.quad++)) render(scene, camera);
    if (S.quad === 13) S.quads = false;
  };
  const hide = (test) => () => {
    const hidden = [];
    gfx.scene.traverse((o) => { if (o.material && o.layers.mask && test(o)) { hidden.push([o, o.layers.mask]); o.layers.mask = 0; } });
    return () => { for (const [o, m] of hidden) o.layers.mask = m; };
  };
  const first = (o) => [o.material].flat()[0];
  const skip = (test) => () => { S.skip = test; return () => { S.skip = null; }; };
  const samples = (n) => () => { const t = S.target, was = t.samples; t.dispose(); t.samples = n; return () => { t.dispose(); t.samples = was; }; };
  const small = (list) => () => { // 4 bytes a pixel for 8, and no alpha
    const all = list().map((t) => [t, t.texture.format]);
    for (const [t] of all) { t.dispose(); t.texture.format = 1022; t.texture.internalFormat = 'R11F_G11F_B10F'; }
    return () => { for (const [t, f] of all) { t.dispose(); t.texture.format = f; t.texture.internalFormat = null; } };
  };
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
    points: hide((o) => o.isPoints), instanced: hide((o) => o.isInstancedMesh),
    bloom: skip((q) => q < 12),
    bright: skip((q) => q === 0), blur1: skip((q) => q === 1 || q === 2), blur2: skip((q) => q === 3 || q === 4), blur3to5: skip((q) => q >= 5 && q <= 10), sum: skip((q) => q === 11),
    samples2: samples(2), samples1: samples(0),
    'x1.75': ratio(1.75), 'x1.6': ratio(1.6), 'x1.5': ratio(1.5), x1: ratio(1),
    dropdepth: wrap('blitFramebuffer', (blit) => (...a) => { gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]); blit(...a); }),
    dropboth: wrap('blitFramebuffer', (blit) => (...a) => { gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]); blit(...a); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0]); }),
    smallframe: small(() => [S.target]), smallbloom: small(() => [...glow]), smallall: small(() => [S.target, ...glow]),
    nodepth: () => { const t = S.target; t.dispose(); t.depthBuffer = false; return () => { t.dispose(); t.depthBuffer = true; }; },
    nothing: () => () => {},
  };
  const pixel = new Uint8Array(4), wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
  let undo = null;
  S.set = (way) => { undo = way ? S.ways[way]() : null; gfx.render(); wait(); gfx.render(); wait(); };
  S.time = (frames) => {
    try {
      const t = performance.now();
      for (let i = 0; i < frames; i++) gfx.render();
      const cpu = performance.now() - t;
      wait();
      return cpu / frames;
    } finally { undo?.(); }
  };
  S.shoot = (way) => { S.set(way); try { gfx.render(); return gfx.renderer.domElement.toDataURL('image/png'); } finally { undo?.(); } };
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

const o = { scenes: ['space', 'battle', 'fullbattle', 'rocky', 'city', 'homeground'], ways: null, rounds: 7, frames: 12, ratio: 2, size: [1728, 1000], html: null, what: false, shots: null };
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  const flag = argv[i], value = () => argv[++i] ?? (() => { throw new Error(`${flag} needs a value`); })();
  if (flag === '--scenes') o.scenes = value().split(',');
  else if (flag === '--ways') o.ways = value().split(',');
  else if (flag === '--rounds' || flag === '--frames' || flag === '--ratio') o[flag.slice(2)] = Number(value());
  else if (flag === '--size') o.size = value().split('x').map(Number);
  else if (flag === '--html') o.html = value().split(',').map((h) => h.split('=')).map(([name, file]) => (file ? [name, file] : ['', name]));
  else if (flag === '--shots') { o.shots = resolve(value()); mkdirSync(o.shots, { recursive: true }); }
  else if (flag === '--what') o.what = true;
  else throw new Error(`unknown option ${flag}`);
}
const middle = (list, at = 0.5) => list.sort((a, b) => a - b)[Math.floor((list.length - 1) * at)];
const browser = await chromium.launch({ executablePath: findChrome(), headless: true, args: [...chromeArgs({ gpu: true }), '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
try {
  const tabs = {};
  for (const [name, file] of o.html ?? [['', builtPage()]]) {
    tabs[name] = await openGame(browser, file, o);
    await tabs[name].evaluate(PAGE);
  }
  const [tab, ...others] = Object.values(tabs);
  const gpu = (await (await browser.newBrowserCDPSession()).send('SystemInfo.getProcessInfo')).processInfo.find((p) => p.type === 'GPU').id;
  const ways = others.length ? Object.keys(tabs).slice(1) : o.ways ?? await tab.evaluate(() => Object.keys(split.ways));
  console.log(`ms off a High frame, ${o.size.join('x')} at ${o.ratio}x, ${o.rounds} rounds`);
  for (const scene of o.scenes) {
    for (const t of Object.values(tabs)) {
      await setScene(t, SCENES[scene]);
      await t.evaluate('starwake.gfx.render()');
    }
    const saved = Object.fromEntries(ways.map((w) => [w, []])), whole = [], cpu = [];
    const time = async (way) => {
      const on = tabs[way] ?? tab;
      await on.evaluate((w) => split.set(w), tabs[way] ? null : way);
      const before = gpuMs(gpu), cpu = await on.evaluate((n) => split.time(n), o.frames);
      return [(gpuMs(gpu) - before) / o.frames, cpu];
    };
    for (let round = 0; round < o.rounds; round++) {
      let [last, c] = await time(null);
      whole.push(last); cpu.push(c);
      for (const w of ways) {
        const [ms] = await time(w), [next, c2] = await time(null);
        saved[w].push((last + next) / 2 - ms);
        whole.push(next); cpu.push(c2);
        last = next;
      }
    }
    console.log(`${scene}: whole ${Math.min(...whole).toFixed(2)} best, ${middle(whole).toFixed(2)} middle; the CPU's share ${middle(cpu).toFixed(2)}`);
    for (const w of ways) console.log(`  ${w.padEnd(12)}${middle(saved[w]).toFixed(2).padStart(7)} ±${((middle(saved[w], 0.75) - middle(saved[w], 0.25)) / 2).toFixed(2)}`);
    if (o.shots) for (const w of [null, ...ways]) writeFileSync(join(o.shots, `${scene}-${w ?? 'whole'}.png`), Buffer.from((await (tabs[w] ?? tab).evaluate((w) => split.shoot(w), tabs[w] ? null : w)).split(',')[1], 'base64'));
    if (o.what) for (const [k, [calls, tris]] of Object.entries(await tab.evaluate('split.what()')).sort((a, b) => b[1][1] - a[1][1]).slice(0, 25)) console.log(`    ${String(calls).padStart(5)} draws ${String(tris).padStart(9)} tris  ${k}`);
  }
} finally {
  await browser.close();
}
