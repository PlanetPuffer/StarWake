// What a frame with either warship in it costs the GPU: node docs/mockups/arsenal-ghost/cost.mjs [rounds]
// At a MacBook Pro's 1728x1000 and ratio 2 on High, drawn in turn so a busy machine slows them alike: an empty sector,
// today's dreadnought, the Arsenal whole and with its wave in the air (trailed by the game's own puffs, then by one mesh
// of ribbons), and the Ghost seen and veiled. Wall time with the GPU waited for, as tests/tools/gpuframe.mjs reads it.
import { open } from './draw.mjs';
import { empty } from './scenes.mjs';

const ROUNDS = Number(process.argv[2] ?? 5), FRAMES = 6;
const CASES = {
  'empty sector': {}, 'dreadnought (today)': { boss: 'dreadnought' },
  'Arsenal': { ship: 'arsenal-a' },
  'Arsenal, 24 missiles, puffs': { ship: 'arsenal-a', missiles: 24, puffs: true }, 'Arsenal, 24 missiles, ribbons': { ship: 'arsenal-a', missiles: 24 }, 'Arsenal, 36 missiles, ribbons': { ship: 'arsenal-a', missiles: 36 },
  'Ghost': { ship: 'ghost-b' }, 'Ghost, veiled': { ship: 'ghost-b', veil: true },
};
const { p, close } = await open({ width: 1728, height: 1000, ratio: 2 });
const stop = setTimeout(close, 540000), got = {};
try {
  for (let round = 0; round < ROUNDS; round++) for (const [name, spec] of Object.entries(CASES)) {
    await empty(p, { sky: 'blue', bearing: 1.0 });
    const r = await p.evaluate(async ([spec, FRAMES]) => {
      const w = warships, { gfx, view, sim } = starwake, { effects } = view, gl = gfx.renderer.getContext(), pixel = new Uint8Array(4), { info } = gfx.renderer, me = [230, 40, -60], to = [0, 0, 0], real = { smoke: effects.smoke, flame: effects.flame };
      if (gfx.quality !== 'high') { gfx.setQuality('high'); view.redraw(); }
      if (spec.ship) w.put(spec.ship);
      if (!spec.puffs) effects.smoke = effects.flame = () => {};
      w.you(me, to, 20);
      if (spec.missiles) { for (let b = 0; b < 3; b++) { w.setBank(spec.ship, b, [1, 0, 1.3, 1]); w.launch(spec.ship, b, spec.missiles / 3, { spread: 0.9, turnRate: 0.8, seed: 2 + b }); w.you(me, to, 14); } w.you(me, to, 60); }
      if (spec.puffs) w.S.wave.object.visible = false;
      if (spec.veil) w.setVeil(spec.ship, [400, 1, 0.3]);
      if (spec.boss) { const b = sim.spawnBoss(w.at(to), spec.boss); b.arrival = 0; for (const q of b.parts) q.arrival = 0; b.flight.quaternion.copy(w.S.turn); starwake.advance(1 / 60); }
      const { camera } = gfx; camera.position.copy(w.at([250, 60, -110])); camera.lookAt(w.at([0, 4, 0])); camera.fov = 50; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
      const wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      view.redraw(); wait();
      const t = performance.now();
      for (let i = 0; i < FRAMES; i++) { gfx.render(); wait(); }
      const ms = (performance.now() - t) / FRAMES;
      info.autoReset = false; info.reset(); gfx.render(); info.autoReset = true;
      Object.assign(effects, real);
      return { ms, draws: info.render.calls, flying: w.missiles() };
    }, [spec, FRAMES]);
    (got[name] ??= []).push(r);
  }
  for (const [name, r] of Object.entries(got)) { const ms = r.map((x) => x.ms).sort((a, b) => a - b); console.log(name.padEnd(32), `best ${ms[0].toFixed(1)} ms, median ${ms[ms.length >> 1].toFixed(1)}, ${r[0].draws} draws${r[0].flying ? `, ${r[0].flying} missiles` : ''}`); }
} finally { clearTimeout(stop); await close(); }
