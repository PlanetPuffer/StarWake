// Why a defend's station is held or lost: how often it is won with you idle and with the stand-in defender (tests/escortkit.js), who the
// attackers go for, what the station and the wing take of their fire, and who shoots them down.
//   node tests/tools/defendwhy.mjs [--shares 0,0.25,0.5] [--wings 0,2] [--from 1] [--to 24] [--set '{"defend.js":{"TURRET_DAMAGE":4}}']
import { spawnSync } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pilot } from '../curvekit.js';
import { flyDefend } from '../escortkit.js';
import { shipStats, startingProgress } from '../../src/sim/progress.js';
import { createRun, sectorOptions } from '../../src/sim/run.js';
import { fillTerritory } from '../../src/sim/territory.js';
import { createSim } from '../../src/sim/world.js';
import { tuned } from './tuned.mjs';

const args = process.argv.slice(2);
const opt = (name, value) => { const i = args.indexOf(`--${name}`); return i < 0 ? value : args[i + 1]; };
if (args.includes('--set')) {
  const at = tuned(JSON.parse(opt('set'))), i = args.indexOf('--set'), file = join(at, 'src/sim/objectives.js');
  writeFileSync(file, readFileSync(file, 'utf8').replace('weight: 0.93, field: 1', `weight: ${opt('weight', 0.93)}, field: ${opt('field', 1)}`));
  console.log(opt('set'), 'weight', opt('weight', 0.93), 'field', opt('field', 1));
  const { status } = spawnSync(process.execPath, [join(at, 'tests/tools/defendwhy.mjs'), ...args.toSpliced(i, 2)], { stdio: 'inherit' });
  rmSync(at, { recursive: true, force: true });
  process.exit(status ?? 1);
}
const FROM = +opt('from', 1), TO = +opt('to', 24), SIDES = ['compact', 'hegemony'], SECTORS = [4, 8, 12];
const layers = (s) => s.dmg.hull + s.dmg.shield;
for (const share of opt('shares', '0,0.25,0.5').split(',').map(Number)) for (const wing of opt('wings', '0,2').split(',').map(Number)) {
  const t = { n: 0, health: 0, station: 0, wing: 0, down: 0, came: 0, wingKills: 0, yourKills: 0, died: 0, late: 0, on: { station: 0, wing: 0, none: 0 } }, by = {};
  for (const side of SIDES) for (const number of SECTORS) for (let seed = FROM; seed <= TO; seed++) {
    const run = { ...createRun(seed, [], 'wayfarer', side), sector: number, planet: false, twist: null, territory: fillTerritory('yours', side, SIDES.find((s) => s !== side)), mix: { kind: 'defend', wing } };
    const sim = createSim({ ...sectorOptions(run), ship: shipStats({ ...startingProgress(seed), side }) });
    sim.invincible = true;
    const was = new Map(), came = new Set(), died = new Set(), { step, drainEvents } = sim;
    sim.step = (dt, c) => {
      step(dt, c);
      for (const [name, list] of [['station', [sim.station]], ['wing', sim.wing]]) for (const s of list) {
        const now = layers(s);
        t[name] += Math.max(0, (was.get(s) ?? now) - now);
        was.set(s, now);
      }
      for (const e of sim.enemies) if (e.attacker) {
        came.add(e);
        if (!e.alive) died.add(e);
        else if (e.ai) t.on[e.ai.quarry === sim.station ? 'station' : sim.wing.includes(e.ai.quarry) ? 'wing' : 'none'] += dt;
      }
    };
    sim.drainEvents = () => {
      const events = drainEvents.call(sim);
      for (const e of events) if (e.type === 'kill') t[e.by === 'wing' ? 'wingKills' : 'yourKills']++;
      return events;
    };
    const won = flyDefend(sim, share ? pilot(number <= 4 ? 3 : 5, 1, side) : null, share);
    t.n++; t.health += sim.station.alive ? layers(sim.station) / (sim.station.dmg.hullMax + sim.station.dmg.shieldMax) : 0;
    t.came += came.size; t.late += sim.enemies.filter((e) => e.alive && e.attacker).length; t.down += sim.wing.filter((w) => !w.alive).length;
    for (const e of came) if (!e.alive) t.died++;
    for (const k of ['all', side, `s${number}`]) { by[k] ??= [0, 0]; by[k][0] += won; by[k][1]++; }
  }
  const a = (x) => (x / t.n).toFixed(1), on = t.on.station + t.on.wing + t.on.none;
  console.log(`share ${share} wing ${wing}: won ${Object.entries(by).map(([k, [w, n]]) => `${k} ${w}/${n}`).join(' ')} (${(100 * by.all[0] / by.all[1]).toFixed(0)}%) | a fight: station health left ${(t.health / t.n).toFixed(2)}, harm to station ${a(t.station)}, to wing ${a(t.wing)}, mates down ${a(t.down)} | attackers ${a(t.came)}, dead ${a(t.died)} (wing ${a(t.wingKills)}, you ${a(t.yourKills)}, rest turrets and wrecks), up at the end ${a(t.late)} | on station ${(100 * t.on.station / on).toFixed(0)}% wing ${(100 * t.on.wing / on).toFixed(0)}% none ${(100 * t.on.none / on).toFixed(0)}%`);
}
