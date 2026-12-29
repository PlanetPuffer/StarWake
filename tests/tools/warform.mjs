// How two armies on the ground (src/sim/groundwar.js) stand, fire and fall, by seed: what a film shows and a test cannot say in a word.
//
//   node tests/tools/warform.mjs [--seeds 1-6] [--seconds 200] [--role push] [--side compact] [--sector 5] [--calm] [--over] [--marks n] [--walker siege|keep|gantry|any [--busy] [--fell s]] [--waves]
// `--calm`: with nobody in the air over them; `--over`: you go round over the front, 130 up, for all to fire at, and do nothing (else you stay where you came in); `--waves`: the squads and waves the game sends, not armies without end; `--marks`: so many of theirs hit by you all the time, the foremost.
//
// A line a seed: how much they are `lined` up (of the pairs of one army within 180 of each other, the share that lies within 7 degrees of straight along or straight across the strip: 0.16 is chance),
// the rounds in the air (the mean, and what 1 moment in 20 has more than; of the mean, what the armies fire at each other, `up` at whoever flies, and what the ships fire and drop, `sky`; `mines` lie apart; how many ships `fly`), great shells aloft at the most, pairs of great rockets (`lots`, from sector 7) and those `blown` up on their rails, an arc gun's `strokes` and their `jumps` (from 8), salvos of rockets a minute (from sector 6) and the most racks of one army firing at once, shots a minute, the share of moments with nothing in the air, vehicles lost (yours, theirs), the least room between
// two hulls of one army (below 0: one in the other) and between two foes, the share dug in, the most new ways one made from one spot, barred by another, the steepest ground one stood on (degrees), and how far the front went, posts `taken`, and how many more than at the start are yours at the end (`won`);
// of either side's walls of light the share of the time a vehicle with one `wall` lives and it is `up`, how often one `bursts`, and the shots `stopped`.
// `--walker`: a great walker leads theirs (`any`: by the seed's lot): its `strikes`, how many of your vehicles `fell to it`, how near a foot of its on the ground came to a vehicle (`foot`: from the middle of one to the middle of the other), and `at` how far along the strip it ended; `--busy`: you keep it at you all the time from when it has set out; `--fell`: it falls so many s in.
import { Vector3 } from 'three';
import { createWarLine } from '../../src/render/warline.js';
import { circle, hullGap, warSim } from '../groundwarkit.js';
import { DT, controls } from '../simkit.js';

const arg = (name, usual) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? usual : process.argv[i + 1]; };
const [from, to = from] = arg('seeds', '1-6').split('-').map(Number), seconds = Number(arg('seconds', 200)), role = arg('role', 'push'), calm = process.argv.includes('--calm'), over = process.argv.includes('--over'), side = arg('side', 'compact'), sector = Number(arg('sector', 5)), marks = Number(arg('marks', 0)), shape = arg('walker', null), busy = process.argv.includes('--busy'), waves = process.argv.includes('--waves'), fell = Number(arg('fell', Infinity));
const ALONG = /^(cannon|light|rattle) /; // what one army fires at the other
const mean = (a) => a.reduce((n, x) => n + x, 0) / Math.max(1, a.length), sums = [];

for (let seed = from; seed <= to; seed++) {
  const sim = warSim({ seed, role, side, sector, ...(waves && { forces: null }), walker: shape === 'any' ? true : shape ?? false });
  sim.invincible = true;
  if (calm) sim.groundFight.air.step = () => {}; // nobody flies but you
  const { armies, field: { at } } = sim.groundFight, line = createWarLine(sim), air = [], waits = new Map(), firing = new Map(), sides = new Map(), lost = [0, 0], up = new Vector3();
  const aloft = { up: 0, sky: 0, mines: 0, theirs: 0, ours: 0 }, ours = () => sim.groundFight.places.filter((p) => p.side === side).length, held = ours(), posts = new Set(sim.groundFight.places.flatMap((p) => [p.gun?.id, p.bunker?.id]));
  const walls = [0, 1].map(() => ({ stood: 0, up: 0, bursts: 0, hits: 0 }));
  const heavy = { lots: 0, blown: 0, strokes: 0, leapt: 0, jumps: 0 };
  const strode = { strikes: 0, 'fell to it': 0, foot: Infinity }, w = sim.walker;
  let taken = 0, salvos = 0, racks = 0, great = 0, dug = 0, stood = 0, shots = 0, lined = 0, pairs = 0, near = Infinity, foes = Infinity, ways = 0, steep = 0, f0 = Infinity, f1 = -Infinity;
  for (let i = 0; i < seconds / DT; i++) {
    if (marks && i % 30 === 0) for (const v of armies[1].driven.list.filter((o) => o.ship.alive).sort((p, q) => at.u(p.ship.flight.position.x, p.ship.flight.position.z) - at.u(q.ship.flight.position.x, q.ship.flight.position.z)).slice(0, marks)) sim.groundFight.mark(v.ship);
    if (over) circle(sim);
    if (w && busy && w.army.out && w.mode !== 'dead') { w.takes(w.knees[0], 'player', 99); }
    if (w && i === Math.round(fell / DT)) w.down(w.core, 'player');
    const burning = w?.army.shot?.phase === 'burns';
    let struck = burning;
    const died = [];
    sim.step(DT, controls(sim));
    line.step(DT);
    for (const a of armies) for (const v of a.driven.list) if (!sides.has(v.ship.id)) sides.set(v.ship.id, a);
    for (const ev of sim.drainEvents()) {
      if (ev.type === 'shot' || ev.type === 'mortarFire' || ev.type === 'flakFire') shots++;
      if (ev.type === 'placeTaken') taken++;
      if (w && ev.type === 'walker' && ev.what === 'lays') strode.strikes++;
      if (w && ev.type === 'burst' && ev.by === w.core.id) struck = true;
      if (w && ev.type === 'explode' && sides.get(ev.id) === armies[0]) died.push(ev);
      if (ev.type === 'wallHit') walls[ev.yours ? 0 : 1].hits++;
      if (ev.type === 'rails') heavy[ev.what === 'rise' ? 'lots' : 'blown']++;
      if (ev.type === 'warArc' && ev.what === 'strikes') { heavy.strokes++; heavy.jumps += ev.links.length - 1; if (ev.links.length > 1) heavy.leapt++; }
      if (ev.type === 'wallBreak') walls[ev.yours ? 0 : 1].bursts++;
      if (ev.type === 'explode' && sides.has(ev.id)) lost[armies.indexOf(sides.get(ev.id))]++;
    }
    if (struck) strode['fell to it'] += died.length;
    if (w && i % 6 === 0) for (const { foot, t } of w.gait.legs) if (t >= 1) for (const a of armies) for (const v of a.driven.list) { const p = v.ship.flight.position; strode.foot = Math.min(strode.foot, Math.hypot(p.x - foot[0], p.z - foot[2])); }
    for (const a of armies) for (const v of a.driven.list) {
      const p = v.ship.flight.position, was = waits.get(v) ?? { lane: v.lane, x: p.x, z: p.z, ways: 0 };
      if (Math.hypot(p.x - was.x, p.z - was.z) > 40) Object.assign(was, { x: p.x, z: p.z, ways: 0 });
      if (v.lane !== was.lane) { was.lane = v.lane; was.ways++; }
      waits.set(v, was);
      ways = Math.max(ways, was.ways);
    }
    for (const a of armies) { let n = 0; for (const v of a.driven.list) if (v.kind === 'rack' && v.ship.alive && v.salvo.mode === 'fire') { n++; if (firing.get(v) !== v.salvo.sent && v.salvo.sent === 1) salvos++; firing.set(v, v.salvo.sent); } racks = Math.max(racks, n); }
    if (i % 6) continue;
    let n = 0, big = 0;
    sim.projectiles.forEachActive((o) => { n++; if (o.kind.startsWith('tracer') || posts.has(o.source) && !ALONG.test(o.kind)) aloft.up++; else if (!ALONG.test(o.kind)) aloft.sky++; });
    sim.ordnance.forEachActive((o) => { n++; if (o.great) big++; else if (o.rack) return; else if (sides.has(o.source) || posts.has(o.source)) aloft.up++; else if (o.kind === 'mine') { n--; aloft.mines++; } else aloft.sky++; });
    great = Math.max(great, big);
    aloft.theirs += sim.groundFight.air.theirs.length; aloft.ours += sim.groundFight.air.ours.length;
    air.push(n);
    if (i % 60) continue;
    for (const w of sim.walls ?? []) { const s = walls[w.yours ? 0 : 1]; s.stood++; if (w.up) s.up++; }
    f0 = Math.min(f0, line.front); f1 = Math.max(f1, line.front);
    const all = armies.map((a) => a.driven.list.filter((v) => v.ship.alive).map((v) => { const p = v.ship.flight.position; steep = Math.max(steep, up.set(0, 1, 0).applyQuaternion(v.ship.flight.quaternion).angleTo(up.clone().set(0, 1, 0)) * 180 / Math.PI); return [at.u(p.x, p.z), at.v(p.x, p.z)]; }));
    for (const own of all) own.forEach(([u, v], k) => { for (const [a, b] of own.slice(k + 1)) {
      const d = Math.hypot(a - u, b - v), way = Math.atan2(Math.abs(b - v), Math.abs(a - u)) * 180 / Math.PI;
            if (d < 180) { pairs++; if (way < 7 || way > 83) lined++; }
    } });
    for (const { driven: { list } } of armies) list.forEach((v, k) => { stood++; if (v.war.dug) dug++; for (const o of list.slice(k + 1)) near = Math.min(near, hullGap(v, o)); });
    for (const [u, v] of all[0]) for (const [a, b] of all[1]) foes = Math.min(foes, Math.hypot(a - u, b - v));
  }
  const whole = [...air].sort((a, b) => a - b), row = { lined: lined / pairs, air: mean(air), up: aloft.up / air.length, sky: aloft.sky / air.length, mines: aloft.mines / air.length, 'fly theirs': aloft.theirs / air.length, 'fly yours': aloft.ours / air.length, most: whole[Math.floor(whole.length * 0.95)], great, salvos: (salvos * 60) / seconds, racks, ...heavy, 'shots/min': (shots * 60) / seconds, quiet: whole.filter((n) => n === 0).length / whole.length, yours: lost[0], theirs: lost[1], near, foes, dug: dug / stood, ways, steep, front: f1 - f0, taken, won: ours() - held, ...Object.assign({}, ...walls.map((w, k) => ({ [`wall${k ? ' theirs' : ' yours'}`]: w.stood / seconds, [`up${k ? ' theirs' : ' yours'}`]: w.up / seconds, [`bursts${k ? ' theirs' : ' yours'}`]: w.bursts, [`stopped${k ? ' theirs' : ' yours'}`]: w.hits }))), ...(w && { ...strode, at: at.u(w.body.flight.position.x, w.body.flight.position.z) }) };
  sums.push(row);
  console.log(`seed ${seed}: ${Object.entries(row).map(([k, x]) => `${k} ${+x.toFixed(2)}`).join('  ')}`);
}
console.log(`mean: ${Object.keys(sums[0]).map((k) => `${k} ${+mean(sums.map((s) => s[k])).toFixed(2)}`).join('  ')}`);
