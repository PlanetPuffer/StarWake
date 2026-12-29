// What a prison barge does in a fight, second by second: `node tests/tools/bargerun.mjs [--sector 8] [--seconds 60] [--stage 3] [--at x,y,z] [--seed 3] [--wing 0]`.
// You are kept at a place of her frame (or, with none given, circle her), she at a stage of your choosing, nobody dying; it prints what she began and when, how
// often each of her attacks came, the hits each did, and how many ships the field held at most.
import { Vector3 } from 'three';
import { DT, arena, controls } from '../simkit.js';

const args = process.argv.slice(2), given = (name, or) => { const i = args.indexOf(`--${name}`); return i < 0 ? or : args[i + 1]; };
const seconds = Number(given('seconds', 60)), stage = Number(given('stage', 3)), at = given('at', null)?.split(',').map(Number), wing = Number(given('wing', 0));
const sim = arena({}, wing ? { wing } : {}, Number(given('seed', 3)));
sim.sector = Number(given('sector', 8));
const f = sim.player.flight, boss = sim.spawnBoss(new Vector3(), 'barge');
f.position.set(0, 60, 700);
for (const s of [boss, ...boss.parts]) s.arrival = 0;
sim.invincible = false;
sim.player.dmg.hullMax = 1e9; // (nobody dying)
const counts = {}, log = [], was = new Vector3();
let most = 0, harm = 0, hurt = 0;
for (let t = 0; t < seconds; t += DT) {
  boss.phase = stage;
  boss.dmg.hull = boss.dmg.hullMax * (1 - (stage - 1) / 4 - 0.02);
  if (at) f.position.set(...at).applyQuaternion(boss.flight.quaternion).add(boss.flight.position);
  else f.position.set(Math.cos(t * 0.25) * 620, 80 * Math.sin(t * 0.4), Math.sin(t * 0.25) * 620).add(boss.flight.position);
  f.velocity.copy(f.position).sub(t > 0 ? was : f.position).divideScalar(DT);
  was.copy(f.position);
  Object.assign(sim.player.dmg, { hull: 1e9, shield: 0 });
  sim.step(DT, controls(sim));
  hurt += 1e9 - sim.player.dmg.hull;
  for (const e of sim.drainEvents()) {
    if (e.type === 'playerHit') harm++;
    if (e.type !== 'barge') continue;
    counts[e.what] = (counts[e.what] ?? 0) + 1;
    if (['finds', 'winds', 'opens', 'spins', 'lights', 'rattles', 'riot', 'elites', 'wall', 'breaks', 'early'].includes(e.what)) log.push(`${t.toFixed(1)} ${e.what}${e.mate !== undefined ? ' (a wingman)' : ''}`);
  }
  most = Math.max(most, sim.enemies.filter((e) => e.alive && (!e.mount || e.ai?.ride < Infinity)).length);
}
console.log(log.join(' · '));
console.log(JSON.stringify(counts), `hits on you ${harm} (${hurt.toFixed(0)} hull), ships at most ${most}`);
