// How much of the shape of each of the Gate's signs is on the screen, from the pilot's seat, as it lights and through it: for a change to how
// far off an attack begins (`near`, `far` in src/sim/gateattacks.js, gateunfolded.js), or to its sign.
//
//   node tests/tools/gatesigns.mjs [--stages 1,2,3] [--hands good] [--seeds 4] [--seconds 90]
//
// Fights flown by hands that take the way out of what they see (tests/gateways.js `heeder`), on a screen of 1280 by 720. For each: how far off it was as its sign lit,
// the share of its places (tests/gatesigns.js) then on the screen and on average through it, and how often its middle was, the rest being marked at the screen's edge.
import { PerspectiveCamera } from 'three';
import { BASE_FOV, createChaseRig, updateChaseCamera } from '../../src/render/camera.js';
import { projectToScreen } from '../../src/ui/aim.js';
import { BATTLE_ARENA_RADIUS } from '../../src/gen/scene.js';
import { BOSS_PHASES } from '../../src/sim/boss.js';
import { flyBoss } from '../bossquarrykit.js';
import { signOf } from '../gatesigns.js';
import { heeder } from '../gateways.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();
const args = process.argv.slice(2), option = (name, or) => (args.includes(name) ? args[args.indexOf(name) + 1] : or);
const WIDE = 1280, HIGH = 720, hands = option('--hands', 'good');
const mean = (list) => list.reduce((n, x) => n + x, 0) / (list.length || 1);
for (const stage of option('--stages', '1,2,3').split(',').map(Number)) {
  const by = {};
  for (let seed = 1; seed <= Number(option('--seeds', 4)); seed++) {
    const camera = new PerspectiveCamera(BASE_FOV, WIDE / HIGH, 0.1, 1e5), rig = createChaseRig(), met = new Map();
    let k = 0;
    flyBoss({ boss: 'greatgate', arena: BATTLE_ARENA_RADIUS, number: 12, wing: 0, mates: 0, tier: 'regular', hands: heeder(hands), seed, roster: seed, seconds: Number(option('--seconds', 90)), level: 5, watch(sim) {
      const { boss, player } = sim, f = player.flight;
      if (!boss?.alive) return;
      if (k++ === 0 && stage > 1) sim.wearGate(stage, true);
      boss.dmg.hull = Math.max(boss.dmg.hull, (BOSS_PHASES.greatgate[stage].at + 0.05) * boss.dmg.hullMax);
      updateChaseCamera(camera, rig, f.position, f.quaternion, 1 / 60, 0, 0);
      const { act } = boss.ai;
      if (act?.mode !== 'tell' || act.fire.who !== player) return;
      camera.updateMatrixWorld();
      const on = (p) => { const s = projectToScreen(p, camera, WIDE, HIGH); return s.inFront && s.x >= 0 && s.x <= WIDE && s.y >= 0 && s.y <= HIGH; };
      let m = met.get(act.fire);
      const places = signOf(boss, act.fire), share = places.filter(on).length / places.length;
      if (!m) { met.set(act.fire, (m = { far: boss.flight.position.distanceTo(f.position), first: null, all: [], mid: [] })); (by[act.fire.kind] ??= []).push(m); }
      if (m.first === null && act.t > 0.25) m.first = share;
      m.all.push(share);
      m.mid.push(on(boss.flight.position) ? 1 : 0);
    } });
  }
  for (const [kind, list] of Object.entries(by)) console.log(`stage ${stage} ${kind.padEnd(7)} ${String(list.length).padStart(3)} times, from ${mean(list.map((m) => m.far)).toFixed(0)} off: ${(100 * mean(list.map((m) => m.first ?? 0))).toFixed(0)}% of its sign on the screen as it lights, ${(100 * mean(list.map((m) => mean(m.all)))).toFixed(0)}% through it; its middle ${(100 * mean(list.map((m) => mean(m.mid)))).toFixed(0)}%`);
}
