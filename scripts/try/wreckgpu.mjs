// Scratch: the GPU's milliseconds a frame with the dead ship there and not, as gpuframe takes them (run pics.mjs with --size 1728x1000 --ratio 2).
import look from './wrecklook.mjs';
export default async (o) => {
  await look({ ...o, want: () => false, shot: async () => {} });
  for (const [name, set] of [['outside', `stage(at(V(-440, 330, -640)), at(V(-20, -110, -70)))`], ['near, from the side', `stage(at(V(230, 60, -200)), at(V(0, 0, 60)))`], ['inside, down its length', `stage(at(ship.userData.plan.rooms[1].center), at(ship.userData.plan.rooms[4].center))`]]) {
    console.log(name, JSON.stringify(await o.page.evaluate(`(() => { ${set}; const { gfx } = starwake, gl = gfx.renderer.getContext(), px = new Uint8Array(4), wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const out = { with: [], without: [] };
      for (let r = 0; r < 9; r++) for (const k of ['with', 'without']) { ship.visible = k === 'with'; gfx.render(); wait(); const t = performance.now(); for (let i = 0; i < 6; i++) gfx.render(); wait(); out[k].push((performance.now() - t) / 6); }
      ship.visible = true; const best = (a) => +Math.min(...a).toFixed(2), med = (a) => +a.sort((x, y) => x - y)[a.length >> 1].toFixed(2); return { with: [best(out.with), med(out.with)], without: [best(out.without), med(out.without)] }; })()`)), '[best, median] ms');
  }
};
