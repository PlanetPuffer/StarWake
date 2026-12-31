// When the rogues' cruiser is heard, by its events: its launch, its skin clacking open and home, the hiss of its fins' jets, by how hard
// they push, and its guns (rogueguns.js): their warnings, their strikes, and a warning cut short when its attack fires nothing. One hiss at a time: a jet that flickers, or a second fin's, adds none.
// What lasts is followed frame by frame in the sim (`listen`), and ends with what makes it: the charge's engines and each
// of its beams with the ship; its great rockets coming and the great shot's slug going by you with themselves, which fly on without it.
import { Vector3 } from 'three';
import { PEAKS } from '../gen/roguecruiserplan.js';
import { FLIGHT } from '../sim/roguecruiserflight.js';
import { ROCKETS } from '../sim/roguecruiserguns.js';
const HISS = 1.1;       // s from one hiss to the next: as long as one lasts
const PUSHES = 0.45;    // the share of a hiss's loudness its hardest push adds to the rest
const FAINT = { opens: 0.15, launch: 0.3 }; // how loud, at the least, however far
const WARNING = { lamps: 'rogueLamps', lightning: 'rogueBolt', thorns: 'rogueThorns', spit: 'rogueSpit', great: 'rogueGreat', volley: 'rogueVolley', rockets: 'rogueRockets', charge: 'rogueCharge' };
const BURNS = 0.22;       // s from one stretch of a rocket's burning to the next: each outlasts that
const DISTANT = 0.3;      // how loud a rocket's burning is as it leaves, beside its loudest
const PASS = { soon: 0.12, within: 170 }; // s before the slug is nearest you that it is heard, and how near that must be
const ASIDE = 0.55;       // how far to one side a volley's blow is: the ship faces you, so its right gun is on your left
const RIGHT = 1;          // the gun, of its guns, that is its right one of the Hegemony's two
const YOURS = { least: 1 };                   // what is at you: from however far
const UNDER = { least: 0.4, level: 0.7 };     // the spit it lets go under a rest, at whoever is nearest
const THEIRS = { level: 0.5 };                // at a squadmate or another ship: only from where it is, and quieter
/** What one ship's warning of one attack is cut by (audio.js `cut`): the ship, and which of its attacks. */
const warningOf = (id, attack) => `${id}:${attack}`;

/**
 * `heard` is createHearing's. `told(ev, time)`: a 'sheath' event heard at the sim's `time`. `listen(sim)`: every frame. `burns(ev)`: a 'lampBurn',
 * heard if the lamp is a rogues' cruiser's (a navy's sends the same). `down(id)`: that cruiser is gone, and all it sounded ends but what is heard of its shots still flying. `cruiser(id)`: the rogues' cruiser of that id in the sim, if there is one.
 */
export function createSheathEar(audio, heard, cruiser) {
  let hissed = -Infinity, lit = '';
  const followed = []; // by cruiser, what of its sounds is followed frame by frame
  const of = (id) => {
    let s = followed.find((f) => f.id === id);
    if (!s) followed.push(s = { id, gone: false, shells: [0, 0], slug: false, engines: false, engineKey: `${id}:engines`, rocketKey: `${id}:burning`, rockets: false, next: 0, beams: PEAKS.map((_, i) => ({ on: false, key: `${id}:beam${i}` })) });
    return s;
  };
  // (an event names a squadmate only: that it is at you is the cruiser's to say)
  const aimed = (ev) => (ev.mate === undefined && cruiser(ev.id)?.arms.yours ? YOURS : THEIRS);
  const clack = (ev) => audio.cageShuts(heard(ev.pos, { least: FAINT.opens }));
  const HEARD = {
    launch: (ev) => audio.jetLeap(heard(ev.pos, { least: FAINT.launch })),
    opens: clack,
    home: clack,
    gone: (ev) => down(ev.id),
    jet: (ev, time) => {
      if (time >= hissed && time < hissed + HISS) return;
      hissed = time;
      audio.jetsCatch(heard(ev.pos, { level: 1 - PUSHES * (1 - Math.min(1, ev.push)) }));
    },
    warns: (ev) => {
      if (ev.attack === 'volley') of(ev.id).shells.fill(0);
      audio[WARNING[ev.attack]](ev.time, heard(ev.pos, { ...(ev.under ? UNDER : aimed(ev)), of: warningOf(ev.id, ev.attack) }));
    },
    stops: (ev) => audio.cut(warningOf(ev.id, ev.attack)),
    strikes: (ev, time) => {
      const place = () => heard(ev.pos, { ...aimed(ev), of: ev.id });
      if (ev.attack === 'lightning') audio.rogueBoltStrikes(place());
      if (ev.attack === 'great') {
        audio.rogueGreatFires(place());
        of(ev.id).slug = true;
      }
      if (ev.attack === 'volley') {
        const right = ev.gun === RIGHT ? 1 : 0; // its note is its gun's own, though a lane was never laid
        audio.rogueShellFires(right + 2 * (of(ev.id).shells[right]++ % 2), { ...place(), side: right ? -ASIDE : ASIDE });
      }
      if (ev.attack !== 'lamps') return;
      const pair = `${ev.id} ${time}`; // each lamp says it, both at once: one burning
      if (pair !== lit) audio.rogueLampsBurn(ev.time, place());
      lit = pair;
    },
    thorns: (ev) => audio.rogueThrown(heard(ev.pos, { least: ev.mate === undefined ? 0.5 : 0 })),
    rockets: (ev) => audio.rogueRocketsAway(ev.thrown, heard(ev.pos, { ...aimed(ev), of: ev.id })),
    spit: (ev) => audio.rogueSpits(ev.time, heard(ev.pos, { least: 0.3, of: ev.id })),
    shocks: (ev) => {
      audio.cut(ev.who); // a second hit starts its bites again
      audio.rogueShock(heard(ev.pos, { ...(ev.mate === undefined ? YOURS : THEIRS), of: ev.who }));
    },
  };
  /** All that cruiser `id` sounds, ended: its rockets and its slug are followed on till they are by. */
  const down = (id) => {
    audio.cut(id);
    for (const attack of Object.keys(WARNING)) audio.cut(warningOf(id, attack));
    const s = followed.find((f) => f.id === id);
    if (!s || s.gone) return;
    s.gone = true;
    audio.cut(s.engineKey);
    for (const beam of s.beams) audio.cut(beam.key);
  };
  // what the searches below look for, and find
  const to = new Vector3();
  let whose = null, you = null, nearest = null, near = Infinity, slug = null;
  const rocket = (o) => {
    if (o.kind !== 'missile' || o.owner !== 'enemy' || o.source !== whose) return;
    const d = o.pos.distanceTo(you);
    if (d < near) [nearest, near] = [o, d];
  };
  const shell = (b) => { if (b.kind === 'slug' && b.source === whose) slug = b; };
  const charge = (sim, c, s) => {
    const running = c.fly.charging && c.fly.state === 'run';
    if (running !== s.engines) {
      s.engines = running;
      if (running) audio.rogueEngines(FLIGHT.charging, heard(c.flight.position, { ...YOURS, of: s.engineKey }));
      else audio.cut(s.engineKey);
    }
    for (let i = 0; i < PEAKS.length; i++) {
      const beam = s.beams[i];
      let line = null;
      for (let k = 0; k < sim.lines.length && !line; k++) {
        const l = sim.lines[k];
        if (l.clearOf === c && l.phase === 'burn' && l.ship?.of === PEAKS[i].name) line = l;
      }
      if (!!line === beam.on) continue;
      beam.on = !!line;
      if (line) audio.rogueBeamBurns(line.t, i, heard(line.from, { ...YOURS, of: beam.key }));
      else audio.cut(beam.key);
    }
  };
  const rockets = (sim, s) => {
    if (sim.time < s.next && s.next <= sim.time + BURNS) return;
    [whose, nearest, near] = [s.id, null, Infinity];
    sim.ordnance.forEachActive(rocket);
    if (!nearest) {
      if (s.rockets) audio.cut(s.rocketKey);
      s.rockets = false;
      return;
    }
    s.rockets = true;
    s.next = sim.time + BURNS;
    audio.rogueRocketBurns(heard(nearest.pos, { least: DISTANT / 2, level: DISTANT + (1 - DISTANT) * Math.max(0, 1 - near / ROCKETS.reach), of: s.rocketKey }));
  };
  const passing = (sim, s) => {
    [whose, slug] = [s.id, null];
    sim.projectiles.forEachActive(shell);
    const left = slug ? to.copy(you).sub(slug.pos).dot(slug.vel) / slug.vel.lengthSq() : -1; // s till it is nearest you
    if (left > PASS.soon) return;
    s.slug = false;
    if (left >= 0 && to.copy(slug.pos).addScaledVector(slug.vel, left).distanceTo(you) < PASS.within) audio.rogueSlugPasses(heard(slug.pos, { ...YOURS, of: s.id }));
  };
  return {
    told(ev, time) {
      of(ev.id);
      HEARD[ev.what]?.(ev, time);
    },
    listen(sim) {
      you = sim.player.flight.position;
      for (let i = followed.length - 1; i >= 0; i--) {
        const s = followed[i], c = cruiser(s.id);
        if (!s.gone && (!c || c.alive === false)) down(s.id);
        if (!s.gone) charge(sim, c, s);
        rockets(sim, s);
        if (s.slug) passing(sim, s);
        if (s.gone && !s.rockets && !s.slug) followed.splice(i, 1);
      }
    },
    burns(ev) { if (cruiser(ev.id)) audio.rogueBurn(heard(ev.from)); },
    down,
  };
}
