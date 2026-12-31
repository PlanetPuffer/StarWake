// How the rogues' cruiser flies round the pilots of tests/roguecruiserkit.js (src/sim/roguecruiserflight.js), over many seeds and with parts lost:
// for a change to its flying or to its weapons. The lasting limits: tests/roguecruiserflight.test.js.
//
//   node tests/tools/roguecruiserflown.mjs [--pilots still,c80,…] [--lost -,1,02,012,-e1] [--seeds 6] [--from 1] [--charge] [--within 0]
//   node tests/tools/roguecruiserflown.mjs --trace <pilot> [--lost 012] [--seed 3] [--from 20] [--to 40] [--charge]
//
// Pilots: still, straight, circles, weaves (the calm ones); c60, c80, c110, c150 (after it at that speed); sits (100 behind its stern); rams.
// Lost: the fins gone, 0 to 2, or - for none; then eN for the engines left (-e1: two engines gone). --charge: a charge is asked as soon as each
// glide has lasted 6 s. A row is one pilot and what is lost over --seeds flights of 120 s: the longest run, charge and opening and the shortest whole
// glide (s), the share of the time in the glide (mean, and the lowest seed's), the nearest its hull came, and the flights it touched them in.
// Under it, every flight that came nearer than --within: seed, when, its state, and how things stood. --trace: one flight, every half second.
// Six seeds of the whole matrix is some 40 s of work.
import { Vector3 } from 'three';
import { AGAINST, LOSSES, flown, hullBy, lost } from '../roguecruiserkit.js';

const args = process.argv.slice(2);
const opt = (name, or) => { const i = args.indexOf(`--${name}`); return i < 0 ? or : args[i + 1]; };
const charges = args.includes('--charge'), traced = opt('trace');
const way = (s) => new Vector3(0, 0, -1).applyQuaternion(s.q);

/** How things stand between flight `s` and pilot `p`: its state, how far, how fast, and how far off its nose they are. */
function stands(s, p) {
  const to = p.pos.clone().sub(s.pos), away = to.length();
  to.divideScalar(away);
  const rel = s.vel.clone().sub(p.vel);
  return `${s.state.padEnd(5)} ${s.since.toFixed(1).padStart(4)}s${s.charging ? ' charging' : ''} away ${away.toFixed(0)} off ${((way(s).angleTo(to) * 180) / Math.PI).toFixed(0)}° v ${s.vel.length().toFixed(0)} closes ${rel.dot(to).toFixed(0)} across ${rel.addScaledVector(to, -rel.dot(to)).length().toFixed(0)}`;
}

/** One flight, `each(t, s, p, gap)` after every step. */
function flight(who, code, seed, each) {
  const p = AGAINST[who](), how = lost(code);
  let hull;
  return flown(p, {
    ...how, seed, charges,
    each: (t, s) => { hull ??= hullBy(s, new Set(how.gone.map((i) => `fin ${i + 1}`))); each(t, s, p, () => hull.gap(p.pos)); },
  });
}

if (traced) {
  const from = Number(opt('from', 0)), to = Number(opt('to', 120));
  let step = 0;
  flight(traced, opt('lost', '-'), Number(opt('seed', 1)), (t, s, p, gap) => {
    if (t >= from && t <= to && step++ % 30 === 0) console.log(`${t.toFixed(1).padStart(6)} ${stands(s, p)} gap ${gap().toFixed(0)} engines ${s.engine.toFixed(2)} owes ${s.owes.toFixed(1)}`);
  });
} else {
  const pilots = opt('pilots')?.split(',') ?? Object.keys(AGAINST), codes = opt('lost')?.split(',') ?? LOSSES;
  const seeds = Number(opt('seeds', 6)), from = Number(opt('from', 1)), within = Number(opt('within', 0));
  console.log('pilot    lost   run  charge opening glide   share mean/low  nearest touched');
  for (const who of pilots) for (const code of codes) {
    const all = { run: 0, charge: 0, opening: 0, shortest: Infinity, mean: 0, low: 1, near: Infinity, touched: 0 }, close = [];
    for (let seed = from; seed < from + seeds; seed++) {
      let near = Infinity, when = '';
      const got = flight(who, code, seed, (t, s, p, gap) => {
        if (s.pos.distanceToSquared(p.pos) > 420 ** 2) return;
        const g = gap();
        if (g < near) { near = g; if (g < within) when = `t ${t.toFixed(1)} ${stands(s, p)}`; }
      });
      for (const k of ['run', 'charge', 'opening']) all[k] = Math.max(all[k], got[k]);
      all.shortest = Math.min(all.shortest, got.shortest); all.mean += got.glide / seeds; all.low = Math.min(all.low, got.glide); all.near = Math.min(all.near, got.near);
      all.touched += got.near < 0;
      if (got.near < within) close.push(`    seed ${seed}: ${got.near.toFixed(0)} at ${when}`);
    }
    const n = (v, w) => v.padStart(w);
    console.log(`${who.padEnd(8)} ${code.padEnd(5)} ${n(all.run.toFixed(1), 4)} ${n(all.charge.toFixed(1), 6)} ${n(all.opening.toFixed(1), 7)} ${n(all.shortest.toFixed(1), 5)}   ${n((all.mean * 100).toFixed(0), 9)}/${(all.low * 100).toFixed(0)}% ${n(all.near.toFixed(0), 8)} ${n(`${all.touched}/${seeds}`, 7)}`);
    for (const line of close) console.log(line);
  }
}
