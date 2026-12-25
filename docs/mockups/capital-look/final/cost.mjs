// What a frame with a final capital in it costs the GPU, beside today's and the bosses: node docs/mockups/capital-look/final/cost.mjs [rounds] [name …]
// As ../cost.mjs: a MacBook Pro's 1728x1000 at ratio 2 on High, each filling the view as a capital would, in turn, the GPU waited for.
import { open } from '../draw.mjs';
import { empty } from '../scenes.mjs';

const [rounds = '5', ...names] = process.argv.slice(2), CASES = names.length ? names : ['empty sector', 'meridian', 'bastion', 'hiveark', 'axe', 'axe-glacis', 'axe-ram', 'axe-gate', 'dreadnought'], FRAMES = 6;
const { p, close } = await open({ stage: 'final/stage.js', width: 1728, height: 1000, scale: 2 });
const stop = setTimeout(close, 540000), got = {};
try {
  for (let round = 0; round < Number(rounds); round++) for (const name of CASES) {
    await empty(p, { sky: 'blue', bearing: 1.0 });
    (got[name] ??= []).push(await p.evaluate(async ([name, FRAMES]) => {
      const { gfx, view } = starwake, gl = gfx.renderer.getContext(), pixel = new Uint8Array(4), { info } = gfx.renderer, to = [0, 0, 0];
      if (gfx.quality !== 'high') { gfx.setQuality('high'); view.redraw(); }
      if (['meridian', 'bastion', 'hiveark'].includes(name)) ships.capital(name, to); else if (['talon', 'axe'].includes(name)) ships.put(name); else if (name !== 'empty sector') ships.warship(name);
      ships.you([560, 80, -420], to, 20);
      const { camera } = gfx; camera.position.copy(ships.at([560, 170, -560])); camera.lookAt(ships.at(to)); camera.fov = 50; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
      const wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      view.redraw(); wait();
      const t = performance.now();
      for (let i = 0; i < FRAMES; i++) { gfx.render(); wait(); }
      const ms = (performance.now() - t) / FRAMES;
      info.autoReset = false; info.reset(); gfx.render(); info.autoReset = true;
      return { ms, draws: info.render.calls, triangles: info.render.triangles };
    }, [name, FRAMES]));
  }
  for (const [name, r] of Object.entries(got)) { const ms = r.map((x) => x.ms).sort((a, b) => a - b); console.log(name.padEnd(14), `best ${ms[0].toFixed(1)} ms, median ${ms[ms.length >> 1].toFixed(1)}, ${r[0].draws} draws, ${Math.round(r[0].triangles / 1000)}k triangles`); }
} finally { clearTimeout(stop); await close(); }
