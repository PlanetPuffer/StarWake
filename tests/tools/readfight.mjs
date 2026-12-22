// How a fleet battle reads (the fleet war design §2), over whole battles flown in the sim: how long NEXT stays on a
// part and why it leaves, the news lines a minute, and the centre's cards.
//
//   node tests/tools/readfight.mjs [--seeds n] [--side compact,hegemony] [--pilot still,follows,circles]
//
// The pilot (invincible) `still` waits by its own capital; `follows` flies at NEXT and shoots it; `circles` rounds the
// rival's capital, past the other side and back, shooting the nearest open part it passes, never looking at the mark. A
// hit is DPS a second put straight onto the part, from just off it. The HUD's own pieces do the reading: nextPart,
// messageFor through a board, reservesDue. About 10 s a battle.
import { Vector3 } from 'three';
import { battleSector, capitalsOf, fly } from '../battlekit.js';
import { DT, controls } from '../simkit.js';
import { nextPart } from '../../src/sim/battlenext.js';
import { ENGINE, open } from '../../src/sim/capitalraid.js';
import { battleBars, reservesDue } from '../../src/ui/hud.js';
import { createBoard, messageFor, reservesMessage } from '../../src/ui/messages.js';

const DPS = 40, SHOT_EVERY = 0.25, SPEED = 90, OFF = 200, REACH = 320, ROUND = 450, ROUND_TIME = 60;

const args = process.argv.slice(2), opts = {};
for (let i = 0; i < args.length; i += 2) opts[args[i].slice(2)] = args[i + 1];
const seeds = Number(opts.seeds ?? 3);
const sides = (opts.side ?? 'compact,hegemony').split(',');
const pilots = (opts.pilot ?? 'still,follows,circles').split(',');

const _at = new Vector3(), _to = new Vector3(), _up = new Vector3();
const out = (p, off, into) => into.copy(p.mount.up).applyQuaternion(p.mount.host.flight.quaternion).multiplyScalar(off).add(p.flight.position);

function shoot(sim, p) {
  out(p, p.radius + 4, _at);
  _up.copy(_at).sub(p.flight.position).normalize();
  sim.projectiles.spawn({ pos: _at.clone(), vel: _up.clone().multiplyScalar(-400), damage: DPS * SHOT_EVERY, owner: 'player', life: 1, radius: 0.6 });
}

function flyOne(side, pilot, seed) {
  const sim = battleSector({ seed, side, rival: side === 'compact' ? 'hegemony' : 'compact' });
  const board = createBoard(), me = sim.player.flight, where = new Vector3();
  const stays = [], cards = [], whys = { died: 0, nearer: 0 }, seen = new Set();
  let next = null, since = 0, card = null, lines = 0, ours = null, theirs = null, launched = false, shot = 0, t = 0;
  fly(sim, 12 * 60, (ev) => {
    board.show(messageFor(ev, sim));
    return ev.type === 'battleOver';
  }, () => {
    if (!ours && sim.capitals.length === 2) ({ ours, theirs } = capitalsOf(sim));
    if (!sim.opening && !sim.player.landing && theirs) {
      if (!launched) where.copy(me.position);
      launched = true;
      const was = next;
      next = sim.battleOver ? null : nextPart(theirs, me.position, next);
      if (was && next && next !== was) { // a move to another part; the mark going as the core is exposed is none
        stays.push(sim.time - since);
        whys[was.alive ? 'nearer' : 'died']++;
      }
      if (next !== was) since = sim.time;
      let target = null;
      if (pilot === 'follows' && next) {
        target = next;
        out(next, next.radius + OFF, _to);
      } else if (pilot === 'circles') {
        const a = ((sim.time / ROUND_TIME) * 2 * Math.PI);
        _to.set(Math.sin(a) * ROUND, 60 * Math.sin(a / 2), Math.cos(a) * ROUND).add(theirs.flight.position);
        let near = REACH * REACH;
        for (const p of theirs.parts) {
          const d = p.alive && p.role !== 'pdturret' && open(p) ? p.flight.position.distanceToSquared(me.position) : Infinity;
          if (d < near) [target, near] = [p, d];
        }
      } else _to.copy(where);
      const step = _to.sub(where);
      where.add(step.clampLength(0, SPEED * DT * (pilot === 'circles' ? 6 : 1)));
      me.position.copy(where);
      me.velocity.set(0, 0, 0);
      if (target && (shot -= DT) <= 0 && where.distanceTo(target.flight.position) < REACH) {
        shoot(sim, target);
        shot = SHOT_EVERY;
      }
    }
    if (theirs && !sim.battleOver && reservesDue(battleBars(sim))) board.show(reservesMessage(false));
    board.step(DT);
    if (board.centre && board.centre !== card) cards.push((card = board.centre).head);
    for (const l of board.news) if (!seen.has(l.id)) { seen.add(l.id); lines++; }
    return controls(sim);
  });
  if (next) stays.push(sim.time - since);
  return { stays, whys, cards, lines, minutes: sim.time / 60, engines: theirs.parts.filter((p) => p.role === ENGINE && !p.alive).length };
}

const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? NaN;
for (const side of sides) {
  for (const pilot of pilots) {
    const runs = Array.from({ length: seeds }, (_, i) => flyOne(side, pilot, i + 1));
    const stays = runs.flatMap((r) => r.stays), lines = runs.reduce((n, r) => n + r.lines, 0), minutes = runs.reduce((n, r) => n + r.minutes, 0);
    console.log(`${side} ${pilot}: NEXT on a part, median ${median(stays).toFixed(1)} s, shortest ${Math.min(...stays).toFixed(2)} s over ${stays.length}; left as it died ${runs.reduce((n, r) => n + r.whys.died, 0)}, for a nearer ${runs.reduce((n, r) => n + r.whys.nearer, 0)}; ${(lines / minutes).toFixed(1)} news a minute (most ${Math.max(...runs.map((r) => r.lines / r.minutes)).toFixed(1)}); ${(minutes / seeds).toFixed(1)} min`);
    for (const r of runs) console.log(`    centre: ${r.cards.join(', ')}`);
  }
}
