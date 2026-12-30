// The prison barge as the boss of the rogues' space (docs/superpowers/specs/2026-12-29-prison-barge-design.md, Built PR 5): coming through between the great
// wrecks with the Breaking Shore below, her line, rockets and broadside among them, a riot line round a wreck from the side, an elite pair, her last stage and end.
// The fight itself is the game's; staged are the camera, where your ship is held, which attack begins, and how far down her hull is.
//
//   npm run film -- barge-rogue <out> --sound --mb 11 [--seed 3]
import { f, inShip, point, sector, sim, sw, taken, v } from '../kit.js';
import { STORM } from '../../../src/sim/bargestorm.js';

const FAR = 1e9;
let SEED = 3, b, ai, t = 0, base = null, balls = [];
const at = () => b.flight.position;
/** World coordinates of `x, y, z` in her own frame: right, up, astern. */
const by = (x, y, z) => v(x, y, z).applyQuaternion(b.flight.quaternion).add(at());
const hers = (e) => e === b || e.mount?.host === b || e.riot || e.pair;
const alone = () => { for (const e of sim.enemies) if (!hers(e) && !e.friendly) e.alive = false; };
/** How far `p` is from the nearest wreck. */
const room = (p) => balls.reduce((least, s) => Math.min(least, p.distanceTo(s.pos) - s.radius), Infinity);
/** Whether nothing of a wreck stands between `p` and `q`. */
const sees = (p, q) => { for (let u = 0; u <= 1; u += 0.02) if (room(p.clone().lerp(q, u)) < 8) return false; return true; };
/** The first of `places`, in her frame, that is clear of the wrecks and sees `to`. */
const open = (places, to = at()) => places.find((p) => room(by(...p)) > 40 && sees(by(...p), to)) ?? places[0];
const put = (place) => { f.position.copy(by(...place)); f.velocity.copy(b.flight.velocity); point(at()); };
const step = () => { alone(); sw.advance(1 / 60); };
const till = (place, done, most = 1500) => { for (let k = 0; k < most && !done(); k++) { put(place); step(); } if (!done()) throw new Error('it never came to that'); };
const on = (more) => () => { t += 1 / 60; alone(); more?.(); };
const smooth = (x) => { const c = Math.max(0, Math.min(1, x)); return c * c * (3 - 2 * c); };

/** The rogues' space laid out, she in it and under way, nothing of hers yet begun; `n`: the sector. */
function meet(n = 9) {
  inShip('wayfarer', { primary: 'pulse', side: 'compact' });
  sector(n);
  sw.rogueSpace(SEED, { leg: 'orbit' });
  taken();
  for (let k = 0; k < 1500 && !sim.boss; k++) step();
  if (!sim.boss) throw new Error('she never came');
  b = sim.boss; ai = b.ai;
  sim.waveIndex = sim.waveTotal;
  for (const k of [ai.turnIn, ai.scrap, ai.grip, ai.rockets, ai.broadside, ai.fuel, ai.waves]) k.wait = FAR;
  ai.rockets.winds = FAR;
  balls = sim.greatPieces.flatMap((p) => p.spheres);
  for (let k = 0; k < 240; k++) step();
  t = 0; base = null;
}
const BESIDE = [[620, 120, -420], [-620, 120, -420], [520, 320, -300], [-520, 320, -300], [0, 480, -600], [600, 0, 300]];
/** Held beside her where your own eye finds her. */
const beside = () => { const place = open(BESIDE); put(place); return place; };
const stage = (phase, share) => { b.phase = phase; b.dmg.hull = b.dmg.hullMax * share; };
const elites = () => ai.elites.ships.filter((s) => s.alive);
/** Between the first two of them. */
const middle = () => elites().slice(0, 2).reduce((sum, s) => sum.add(s.flight.position), v(0, 0, 0)).divideScalar(Math.min(2, elites().length) || 1);
/** The second held on the first's wing, as they keep by each other: both in one picture. */
const abreast = () => { const [p, q] = elites(); if (!q) return; q.flight.position.lerp(p.flight.position.clone().add(v(18, 3, 5).applyQuaternion(p.flight.quaternion)), 0.15); q.flight.quaternion.slerp(p.flight.quaternion, 0.15); q.flight.velocity.copy(p.flight.velocity); };
const line = () => ai.line.ships.filter((s) => s.alive);
const great = () => sim.greatPieces.filter((p) => !p.move).flatMap((p) => p.spheres);
/** You on ahead of the first of them: they come straight at you. */
const before = () => { const [p] = elites(); if (!p) return; f.position.copy(p.flight.position).add(v(0, 0, -300).applyQuaternion(p.flight.quaternion)); f.velocity.copy(p.flight.velocity); point(p.flight.position); };
const lineMiddle = () => line().reduce((sum, s) => sum.add(s.flight.position), v(0, 0, 0)).divideScalar(line().length || 1);

export const SCENES = ({ seed = 3 } = {}) => {
  SEED = Number(seed);
  return {
    comes: { // from behind a great wreck as she winds past it, the shore under her
      words: 'THE PRISON BARGE, among the wrecks over the Breaking Shore', seconds: 9, rigid: true, fov: 68,
      set: () => {
        meet();
        const hold = () => put([0, 250, -950]);
        const views = () => great().filter((ball) => ball.pos.distanceTo(at()) < 1500 && ball.pos.y > at().y - 500).flatMap((ball) => {
          const away = ball.pos.clone().sub(at()).normalize(), side = away.clone().cross(v(0, 1, 0)).normalize();
          return [1, -1].map((n) => ({ ball, eye: ball.pos.clone().addScaledVector(away, ball.radius + 260).addScaledVector(side, n * (ball.radius + 130)).add(v(0, ball.radius + 170, 0)) }));
        }).filter(({ eye }) => room(eye) > 60 && sees(eye, at()) && eye.distanceTo(at()) < 2000);
        let found = views();
        for (let k = 0; k < 2400 && !found.length; k++) { hold(); step(); if (k % 60 === 0) found = views(); }
        if (!found.length) throw new Error('no wreck to see her past');
        base = found.sort((p, q) => q.ball.radius - p.ball.radius)[0].eye;
        hold();
      },
      fly: on(() => put([0, 250, -950])),
      eye: () => base.clone().lerp(at(), 0.1 * smooth(t / 9)), at: () => at(),
    },
    beam: {
      words: 'Her beam reaches for you', seconds: 7, rigid: true, seat: true, hud: 'comms',
      set: () => { meet(); base = open([[760, 260, -200], [-760, 260, -200], [700, 420, 0], [-700, 420, 0], [0, 700, -400]]); ai.grip.wait = 2.4; put(base); },
      fly: on(() => { if (!ai.grip.held) put(base); else point(at()); }),
    },
    rockets: {
      words: 'Rockets', seconds: 6, rigid: true, seat: true, hud: 'comms',
      set: () => { meet(); base = open(BESIDE); Object.assign(ai.rockets, { wait: 0, winds: 0 }); put(base); },
      fly: on(() => put(base)),
    },
    broadside: {
      words: 'Her broadside', seconds: 5.5, rigid: true, seat: true, hud: 'comms',
      set: () => { meet(); stage(2, 0.7); base = open([[570, 80, -100], [-570, 80, -100], [560, 0, 100], [-560, 0, 100]]); ai.broadside.wait = 0; till(base, () => ai.broadside.mode !== 'rest', 600); },
      fly: on(() => put(base)),
    },
    riot: { // you behind a wreck from her: the line, watched from the side as it comes past the wreck
      words: 'A riot line comes round a wreck for you', seconds: 9, rigid: true, fov: 40,
      set: () => {
        meet();
        stage(2, 0.7);
        const ball = great().filter((s) => s.radius > 25 && s.pos.distanceTo(at()) < 1400).sort((p, q) => p.pos.distanceTo(at()) - q.pos.distanceTo(at()))[0];
        if (!ball) throw new Error('no wreck by her');
        const away = ball.pos.clone().sub(at()).normalize(), hide = ball.pos.clone().addScaledVector(away, ball.radius + 220);
        const hold = () => { f.position.copy(hide); f.velocity.set(0, 0, 0); point(ball.pos); };
        Object.assign(ai.waves, { kind: 'line', wait: 0 });
        for (let k = 0; k < 2400 && !(line().length && lineMiddle().distanceTo(ball.pos) < ball.radius + 260); k++) { hold(); step(); }
        if (!line().length) throw new Error('no line');
        const side = away.clone().cross(v(0, 1, 0)).normalize(), mid = lineMiddle();
        const eyes = [1, -1].flatMap((n) => [150, 220, 100, 300].map((far) => mid.clone().lerp(ball.pos, 0.35).addScaledVector(side, n * (ball.radius + far)).add(v(0, 70, 0))));
        base = { hold, ball, eye: eyes.find((e) => room(e) > 30 && sees(e, mid)) ?? eyes[0], look: mid.clone().lerp(ball.pos, 0.3) };
      },
      fly: on(() => { base.hold(); if (line().length) base.look.lerp(lineMiddle().lerp(base.ball.pos, 0.2), 0.05); }),
      eye: () => base.eye, at: () => base.look,
    },
    elites: { // before the two of them as they come for you and fire
      words: 'Two aces, flying as a pair', seconds: 6, rigid: true, fov: 50,
      set: () => {
        meet();
        stage(2, 0.7);
        Object.assign(ai.waves, { kind: 'elites', wait: 0 });
        const place = open(BESIDE);
        till(place, () => ai.elites.mode === 'rest' && elites().length >= 2);
        for (let k = 0; k < 240; k++) { put(place); step(); }
        for (let k = 0; k < 90; k++) { before(); abreast(); step(); }
      },
      fly: on(() => { before(); abreast(); }),
      eye: () => middle().add(v(3, -11, -28).applyQuaternion(elites()[0]?.flight.quaternion ?? b.flight.quaternion)), at: () => middle(),
    },
    storm: {
      words: 'Her last stage: her own scrap storms round her', seconds: 7, rigid: true, fov: 62,
      set: () => {
        meet();
        ai.block.side = 1;
        stage(4, 0.23);
        const place = open(BESIDE);
        till(place, () => ai.storm.mode === 'turns');
        base = { place, eye: by(...open([[860, 420, -760], [-860, 420, -760], [860, 420, 500], [-860, 420, 500], [0, 900, -700]])) };
      },
      fly: on(() => put(base.place)),
      eye: () => base.eye, at: () => at(),
    },
    ends: {
      words: 'Beaten, she comes apart', seconds: 8, rigid: true, fov: 55,
      set: () => {
        meet();
        ai.block.side = -1;
        stage(4, 0.23);
        const place = [0, STORM.over + 700, -200];
        till(place, () => ai.storm.mode === 'turns');
        b.dmg.hull = 1;
        if (b.dmg.staying) Object.assign(b.dmg.staying, { marks: [], seal: 0 });
        base = { eye: by(...open([[960, 330, -60], [-960, 330, -60], [800, 450, -500], [-800, 450, -500]])), at: by(0, 0, -70) };
      },
      fly: () => { t += 1 / 60; if (t > 0.1 && b.alive && Math.round(t * 60) % 6 === 0) sim.projectiles.spawn({ pos: by(180, 900, 100), vel: v(0, -900, 0).applyQuaternion(b.flight.quaternion), damage: 1e5, owner: 'player', by: sim.player.id, life: 2, radius: 2 }); f.velocity.set(0, 0, 0); },
      eye: () => base.eye, at: () => base.at,
    },
  };
};
