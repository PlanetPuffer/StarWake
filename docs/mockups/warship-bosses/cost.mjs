// What the two warships cost a frame: node docs/mockups/warship-bosses/cost.mjs [rounds]
// The real game on the GPU at a MacBook Pro's 1728x1000, ratio 2, as tests/tools/gpuframe.mjs times it: each view drawn six
// times a round, the views in turn, the best round kept. "none" is the same view with nobody in it.
import { open } from './draw.mjs';

const rounds = Number(process.argv[2] ?? 5);
const VIEWS = { // where you stand and look, with the ship at the middle, lying -z to +z
  far: [[420, 90, -160], [0, 0, 0]], near: [[150, 60, -60], [0, 10, 20]], deck: [[-8, 42, 60], [4, 26, -150]],
};
const { p, close } = await open({ width: 1728, height: 1000, ratio: 2 });
const stop = setTimeout(close, 500000);
try {
  const rows = {};
  for (let r = 0; r < rounds; r++) for (const quality of ['high', 'low']) for (const [view, [me, look]] of Object.entries(VIEWS)) for (const who of ['none', 'carrier today', 'carrier', 'dreadnought today', 'dreadnought']) {
    const got = await p.evaluate(([quality, me, look, who]) => {
      const w = warships, { gfx, view, sim } = starwake, gl = gfx.renderer.getContext(), pixel = new Uint8Array(4), [name, today] = who.split(' ');
      w.clear(); w.S.cast = null; w.stand({ bearing: 0.7 });
      sim.boss = null; // the last view's
      if (today) w.today(name, [0, 0, 0]); else if (who !== 'none') w.put(name);
      if (gfx.quality !== quality) { gfx.setQuality(quality); view.redraw(); }
      w.you(me, look, today ? 90 : 2); // today's is jumping in for its first second
      w.seat({ me, look, fov: 66 });
      const wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      gfx.render(); wait();
      const t = performance.now(); for (let i = 0; i < 6; i++) gfx.render(); wait();
      const ms = (performance.now() - t) / 6, { info } = gfx.renderer;
      info.autoReset = false; info.reset(); gfx.render(); info.autoReset = true;
      return { ms, draws: info.render.calls, triangles: info.render.triangles };
    }, [quality, me, look, who]);
    const key = `${quality} ${view} ${who}`, row = (rows[key] ??= { ...got, all: [] });
    row.all.push(got.ms); row.ms = Math.min(row.ms, got.ms);
  }
  for (const [k, { ms, all, draws, triangles }] of Object.entries(rows)) console.log(k.padEnd(32), ms.toFixed(1).padStart(6), all.sort((a, b) => a - b)[all.length >> 1].toFixed(1).padStart(6), String(draws).padStart(5), String(triangles).padStart(9));
} finally { clearTimeout(stop); await close(); }
