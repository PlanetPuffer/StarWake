// What becomes of every shot fired at the Gate, and what its mending gives back: for a fight that lasts too long with one ship, to find whether it is the ship, the hands or the Gate.
//
//   node tests/tools/gateshots.mjs [--ship wayfarer,mattock] [--stages 3,4] [--hands good] [--sector 12] [--seeds 2] [--from 1] [--seconds 150]
//
// Each stage is begun afresh and fought for `--seconds`, or till its end, by hands that take the ways out (tests/gateways.js `heeder`). Of the seconds: `on`: their nose is on something of it within the shot's reach; `far`: all of it is out of reach;
// `heeds`: they are on their way out of something. Of the shots: what each hit (`hull`, a part's role, `dead or rock`: a dead ring, a thrown warship, a rock), or why it hit nothing: `far` (its line
// met it beyond its reach), `moved` (it would have met it had all stood still) or `wide` (its line met nothing). `after`: what the hands went for as they fired. Damage and mending are of its hull, in points a second.
import { Vector3 } from 'three';
import { flyBoss } from '../bossquarrykit.js';
import { heeder } from '../gateways.js';
import { BATTLE_ARENA_RADIUS } from '../../src/gen/scene.js';
import { isShut, shipGap, shipHit } from '../../src/sim/boss.js';
import { forwardOf } from '../../src/sim/flight.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2), option = (name, or) => (args.includes(name) ? args[args.indexOf(name) + 1] : or);
const seeds = Number(option('--seeds', 2)), from = Number(option('--from', 1)), seconds = Number(option('--seconds', 150)), hands = option('--hands', 'good');
const add = (o, k, n = 1) => { o[k] = (o[k] ?? 0) + n; }, share = (o, of) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${(100 * n / of).toFixed(0)}`).join(', ');
const _end = new Vector3(), _way = new Vector3();
/** How far along `at` + `way` the first of `boss` lies that a shot can hurt, as it stands, or null. */
function meets(boss, at, way) {
  _end.copy(at).add(way);
  let first = null;
  for (const s of [boss, ...boss.parts]) if (s.alive && !isShut(s)) { const t = shipHit(s, at, _end, 0.6, 1); if (t !== null && (first === null || t < first)) first = t; }
  return first;
}
for (const ship of option('--ship', 'wayfarer,gunship,mattock').split(',')) for (const stage of option('--stages', '3,4').split(',').map(Number)) {
  const sum = { t: 0, on: 0, far: 0, heeds: 0, gap: 0, dealt: 0, mended: 0, shots: 0, over: 0, waits: 0 }, became = {}, after = {};
  for (let seed = from; seed < from + seeds; seed++) {
    let set = false, end = false, last = 0, me = null, fly = null, reach = 0;
    const live = new Map(), stopped = new Map();
    flyBoss({ boss: 'greatgate', arena: BATTLE_ARENA_RADIUS, number: Number(option('--sector', 12)), hull: ship, wing: 0, mates: 0, tier: 'regular', hands: (s) => (fly = heeder(hands)(s)), seed, roster: seed, seconds, level: hands === 'good' ? 5 : 3, watch(sim) {
      const boss = sim.boss;
      if (!boss?.alive || end) return;
      if (!set) {
        set = true;
        me = sim.player;
        sim.wearGate(stage, true);
        last = boss.dmg.hull;
        const { kill } = sim.projectiles;
        sim.projectiles.kill = (s, at = null) => { if (s.active && at) stopped.set(`${s.index} ${s.serial}`, [...s.hits]); kill(s, at); };
        return;
      }
      if (boss.ai.at !== stage) { end = true; sum.over++; boss.alive = false; return; }
      if (boss.ai.change !== null) { last = boss.dmg.hull; return; }
      const lost = last - boss.dmg.hull, foe = fly.foe(), f = me.flight, gap = shipGap(boss, f.position);
      last = boss.dmg.hull;
      if (lost > 0) sum.dealt += lost; else sum.mended -= lost;
      if (sim.time - boss.ai.hitAt >= 8) sum.waits++;
      sum.t++;
      sum.gap += gap;
      if (fly.heeds(sim)) sum.heeds++;
      const seen = new Set();
      sim.projectiles.forEachActive((b) => {
        if (b.owner !== 'player') return;
        const key = `${b.index} ${b.serial}`;
        seen.add(key);
        if (live.has(key)) return;
        const t = meets(boss, b.pos, b.vel.clone().sub(boss.flight.velocity).multiplyScalar(b.life * 4));
        reach = b.vel.clone().sub(f.velocity).length() * b.life;
        live.set(key, t === null ? 'wide' : t > 0.25 ? 'far' : 'moved');
        sum.shots++;
        add(after, foe === boss ? 'its middle' : foe?.role ?? 'nobody');
      });
      if (reach > 0) {
        if (gap > reach) sum.far++;
        if (meets(boss, f.position, forwardOf(f.quaternion, _way).multiplyScalar(reach)) !== null) sum.on++;
      }
      for (const [key, why] of live) {
        if (seen.has(key)) continue;
        live.delete(key);
        const hits = stopped.get(key);
        if (!hits) { add(became, why); continue; }
        const s = hits.map((id) => (id === boss.id ? boss : boss.parts.find((p) => p.id === id))).findLast(Boolean);
        add(became, s === boss ? 'hull' : s ? s.role : hits.length > 0 ? 'other' : 'dead or rock');
      }
    } });
  }
  const { t } = sum, pc = (n) => `${(100 * n / t).toFixed(0)}%`;
  console.log(`${ship}, stage ${stage}: ${(t / 60 / seeds).toFixed(0)} s a fight, gone through in ${sum.over} of ${seeds}; dealt ${(60 * sum.dealt / t).toFixed(1)} a second, mended ${(60 * sum.mended / t).toFixed(1)}, mending ${pc(sum.waits)} of the time; ${(sum.gap / t).toFixed(0)} off; on ${pc(sum.on)}, far ${pc(sum.far)}, heeds ${pc(sum.heeds)}`);
  console.log(`  ${(60 * sum.shots / t).toFixed(1)} shots a second, of 100: ${share(became, sum.shots)}`);
  console.log(`  after: ${share(after, sum.shots)}`);
}
