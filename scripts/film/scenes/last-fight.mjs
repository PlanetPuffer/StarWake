// The whole last fight from the game, for the owner, in six films: the Gate (1, 2), the Starwake in the breaking wreck (3),
// inside the jump (4), the end of the road (5), Communion and the last pass (6). The ending that follows is
// last-sector.mjs. Each scene is one of the other films' (gate-fight, gate-heart, starwake-*), cut and named anew.
//
//   for p in 1 2 3 4 5 6; do npm run film -- last-fight <out>/$p --part $p --sound --mb 9.5; done
import { ITEMS } from '../../../src/sim/arsenal.js';
import { f, nose, overlay, say, sim, steer, sw, v } from '../kit.js';
import { SCENES as FIGHT, wide } from './gate-fight.mjs';
import { SCENES as HEART } from './gate-heart.mjs';
import { SCENES as COMMUNION } from './starwake-communion.mjs';
import { SCENES as DUEL } from './starwake-duel.mjs';
import { SCENES as JUMP } from './starwake-jump.mjs';
import { SCENES as ROAD } from './starwake-road.mjs';
import { SCENES as WINDOW } from './starwake-window.mjs';
import { SCENES as WRECK } from './starwake-wreck.mjs';

const CARDS = ['The Gate', 'The Gate breaks', 'The breaking wreck', 'Inside the jump', 'The end of the road', 'Communion, and the last pass'];
const RATE = 60;
let n = 0, name = '', card = '', told = '', until = 0, seen = null, tells = '';

function write(g, text, x, y, size, align) {
  g.font = `700 ${size}px system-ui,sans-serif`; g.textAlign = align; g.setLineDash([]); g.lineJoin = 'round';
  g.lineWidth = 5; g.strokeStyle = 'rgba(0,0,0,.75)'; g.strokeText(text, x, y);
  g.fillStyle = '#fff'; g.fillText(text, x, y);
}
/** A few words small at the top, and at a part's start its card low on the right. */
function caption() {
  const g = [...document.querySelectorAll('body > canvas')].at(-1).getContext('2d'), now = n < until ? told : typeof name === 'function' ? name.call() : name;
  if (now) write(g, now, 640, 80, 21, 'center');
  if (card && n < 2.6 * RATE) write(g, card, 1254, 676, 32, 'right');
}
const tell = (text) => { told = text; until = n + 2.2 * RATE; };
const state = () => {
  const duel = sim.starwake;
  return duel ? { used: { ...duel.answers.used }, boost: duel.drive.on, guns: duel.gun.main } : null;
};
const ANSWERED = { cloak: 'It cloaks', phaseblink: 'It blinks aside', flares: 'It throws flares' };
/** What the Starwake does of its own, named as it does it. */
function watch() {
  const now = state();
  if (now && seen) {
    for (const [id, times] of Object.entries(now.used)) if (times > seen.used[id] && tells.includes('answers')) tell(ANSWERED[id] ?? `Its ${ITEMS[id].name.toLowerCase()}`);
    if (now.boost && !seen.boost && n >= until && tells.includes('boost')) tell('It boosts');
    if (now.guns !== seen.guns && now.guns && tells.includes('guns')) tell(`New guns: ${ITEMS[now.guns].name} and ${ITEMS[sim.starwake.gun.second].name}`);
  }
  seen = now;
}

/** `scene` under `what` for a name (words, or a function of the moment), `seconds` long; `more` after its set, and `fly` for its own. */
function cut(scene, what, seconds = scene.seconds, { more, fly, own = false, say: says = 'answers guns' } = {}) {
  return {
    ...scene, words: '', seconds, first: '',
    set() {
      scene.set();
      more?.();
      n = 0; name = what; card = this.first; told = ''; until = 0; seen = own ? state() : null; tells = says;
      overlay(caption);
    },
    fly(u) {
      (fly ?? scene.fly)?.(u);
      say('');
      if (own) watch();
      n++;
    },
  };
}
/** …and of the duel: what it does of its own is named too. */
const duel = (scene, what, seconds, more) => cut(scene, what, seconds, { ...more, own: true });

/** `scene` flown on, its hull held, until the Starwake's change of guns number `k` of it is coming. */
const changing = (scene, k) => ({ ...scene, set() {
  scene.set();
  const { gun, foe, jump } = sim.starwake, hull = foe.dmg.hull, station = jump?.station;
  let changes = 0, held = gun.main;
  for (let t = 0; t < 150 * RATE && !(changes >= k - 1 && gun.next); t++) {
    if (jump) Object.assign(jump, { station, stationT: 0 }); // (it stays where the scene put it)
    scene.fly(0.5);
    sw.advance(1 / RATE);
    foe.dmg.hull = hull;
    if (gun.main !== held) { held = gun.main; changes++; }
  }
  if (!gun.next) throw new Error('its guns never changed');
} });
/** `scene` flown on, its hull held, until the Starwake is close before you: a scene opens on it, not on an empty sky. */
const facing = (scene) => ({ ...scene, set() {
  scene.set();
  const { foe, jump, answers } = sim.starwake, hull = foe.dmg.hull, station = jump?.station;
  const before = () => !foe.hidden && foe.flight.position.distanceTo(f.position) < 170 && foe.flight.position.clone().sub(f.position).angleTo(nose()) < 0.22;
  for (let t = 0; t < 40 * RATE && (t < RATE || !before()); t++) {
    if (jump) Object.assign(jump, { station, stationT: 0 });
    answers.gap = 1;
    scene.fly(0.5);
    sw.advance(1 / RATE);
    foe.dmg.hull = hull;
  }
  if (!before()) throw new Error('it never came before you');
} });
/** Only its answer `id` ready. */
const ready = (id) => {
  const { answers, great } = sim.starwake;
  great.nextAt = Infinity;
  for (const k of Object.keys(answers.waits)) answers.waits[k] = k === id ? 0 : 30;
  answers.gap = 0;
};
/** Your volley about to land on it, `every` so many frames. */
const volley = (every, damage = 15) => {
  if (n % every !== every - 1) return;
  const { foe } = sim.starwake, to = foe.flight.position.clone().sub(f.position).normalize();
  for (let k = -1; k <= 1; k++) sim.projectiles.spawn({ pos: foe.flight.position.clone().addScaledVector(to, -100).add(v(k * 4, 0, 0)), vel: to.clone().multiplyScalar(420), damage, owner: 'player', life: 0.6, radius: 2 });
};
/** It blinks from your volley. */
const blinks = duel(facing(WRECK.fight), 'Fire on it', 5, { say: 'answers', more: () => ready('phaseblink'), fly: (u) => { WRECK.fight.fly(u); volley(70); } });
/** It throws flares at your missiles. */
const flares = duel(facing(WRECK.fight), 'Your missiles away', 5.5, { say: 'answers', more: () => ready('flares'), fly: (u) => { WRECK.fight.fly(u); sw.input.secondary = n % 110 < 80; } });
/** No cloak: a scene with nothing but the sky is a long one. */
const noCloak = () => { sim.starwake.answers.waits.cloak = 60; };
/** It cloaks, hurt badly. */
const cloaks = duel(facing(JUMP.ahead), 'Hit it hard', 5, { say: 'answers', more: () => ready('cloak'), fly: (u) => { JUMP.ahead.fly(u); volley(40, 0.012 * sim.starwake.foe.dmg.hullMax); } });
/** Communion, its first quiet seconds gone already. */
const communion = { ...COMMUNION.communion, set() {
  COMMUNION.communion.set();
  for (let t = 0; t < 4 * RATE; t++) { COMMUNION.communion.fly(0); sw.advance(1 / RATE); }
} };
/** Its dash, in the wreck: aside as its plates lift. */
let way = null;
const dashes = duel(facing(WRECK.fight), 'The dash: its plates lift, then it comes', 5.5, {
  say: 'answers',
  more: () => { ready(null); sim.starwake.great.nextAt = 0; way = null; },
  fly: (u) => {
    const { great } = sim.starwake;
    if (great.mode !== 'goes' && !(great.mode === 'sign' && great.t > great.warns - 0.3)) { way = null; WRECK.fight.fly(u); return; }
    way ??= v(56, 14, -80).applyQuaternion(f.quaternion).normalize();
    steer(f.position.clone().addScaledVector(way, 100), 0.06);
    f.throttle = 1;
  },
});

const PARTS = {
  1: {
    asleep: cut(FIGHT.asleep, 'The Gate, asleep'),
    wall: cut(FIGHT.wall, 'The wall: be in its gap'),
    pinwheel: cut(FIGHT.pinwheel, 'The pinwheel'),
    lid: cut(FIGHT.lid, 'The lid: dive out below it'),
    wakes: cut(FIGHT.wakes, 'Stage 2: it wakes'),
    hollow: cut(FIGHT.hollow, 'The barrel: stay inside'),
    filled: cut(wide('barrel', 2, 3.4, [[1000, 600, -2100], [0, 0, -650]], { form: 'filled', later: 2.2 }), 'The barrel, filled: get right out'), // (from the seat its fire is behind you)
    oldwar: cut(FIGHT.oldwar, 'The old war'),
    slot: cut(FIGHT.slot, 'The slot'),
    door: cut(FIGHT.door, 'The door: through the hole'),
    unfolds: cut(FIGHT.unfolds, 'Stage 3: it unfolds'),
    cuts: cut(FIGHT.cuts, 'The cuts'),
    cartwheel: cut(FIGHT.cartwheel, 'The cartwheel'),
    rope: cut(FIGHT.rope, 'The rope: stay in the middle'),
    off: cut(FIGHT.off, 'Shoot a horn off it'),
    home: cut(FIGHT.home, 'and it flies home'),
  },
  2: {
    breaks: cut(HEART.breaks, 'Stage 4: it breaks in two'),
    letgo: cut(HEART.letgo, 'Let go: it throws a warship'),
    mills: cut(HEART.mills, 'The millstones'),
    geysers: cut(HEART.geysers, 'The geysers'),
    dies: cut(HEART.dies, 'Stage 5: its heart fights on'),
    spring: cut(HEART.springwide, 'Wreck to wreck: out of its lane', 4), // (from the seat it is mostly off the screen)
    flower: cut(HEART.flower, 'The flower: go in close'),
    whole: cut(HEART.whole, 'Whole again'),
    opens: cut(HEART.opens, 'It breaks open'),
  },
  3: {
    out: duel(WRECK.gate, () => (sim.starwake?.waits === false ? 'The Starwake comes out of its heart' : 'The Gate dies'), 8, { say: '' }),
    fight: duel(changing(WRECK.fight, 2), 'Among the pieces', 6, { say: 'answers guns boost' }),
    needle: duel(WRECK.needle, 'Needle and thread: up, out of the gap', 8.5),
    blink: blinks,
    guns: duel(changing(WRECK.fight, 3), 'It changes its guns', 5, { say: 'answers guns boost' }),
    dash: dashes,
    flares,
    wound: duel(WRECK.wound, 'Unhurt, its wound closes. A hit holds it', 6),
    leaves: duel(WRECK.leaves, 'It tears the jump open', 6.5),
  },
  4: {
    comes: duel(JUMP.comes, 'Inside the jump', 4),
    guns: duel(changing(JUMP.ahead, 4), 'It flies ahead', 5, { more: noCloak }),
    cloak: cloaks,
    round: duel(JUMP.round, 'The long way round: out of the lanes'),
    behind: duel(changing(JUMP.behind, 5), 'Then behind you', 7, { more: noCloak }),
    stair: duel(JUMP.stair, 'The winding stair'),
    remembers: duel(JUMP.remembers, 'The road remembers'),
    beside: duel(changing(JUMP.beside, 6), 'Then beside you', 6, { more: noCloak }),
    out: duel(JUMP.out, 'At half its hull the wall goes out', 7.5, { say: 'answers guns boost' }),
  },
  5: {
    one: duel(ROAD.one, 'Starfall: get out of the shell'),
    both: duel(ROAD.both, 'Two shells that breathe'),
    last: duel(ROAD.last, 'The last breath, inside a constellation'),
    plain: duel(ROAD.plain, 'The constellation: fire along its lines'),
    bursts: duel(ROAD.bursts, 'It bursts, star after star'),
    charges: duel(ROAD.charges, 'Its stars tear loose and come'),
    organ: duel(WINDOW.organ, 'Its stars open a window: the Organ'),
    maelstrom: duel(WINDOW.maelstrom, 'The Maelstrom: between its lines', 6),
    dreadnought: duel(WINDOW.dreadnought, 'The Dreadnought: toward its bow', 5.5),
    again: duel(ROAD.again, 'You, again: it hunts you down your own way', 4),
    sets: duel(ROAD.sets, 'Then the light sets'),
    real: duel(ROAD.real, 'and it is a ship: yours, in violet'),
    falters: duel(ROAD.falters, 'Shot down, the Starwake falters'),
  },
  6: {
    warm: duel(ROAD.warm, 'The cold: stay close to it, and warm'),
    communion: cut(communion, () => ({ turn: 'Communion: the sky opens its eyes', many: 'Find the one with a wake, and hit it', light: 'The light' })[sim.starwake.road.communion.mode] ?? '', 36),
    pass: duel(DUEL.pass, 'The last pass'),
  },
};

export const SCENES = ({ part = '1' } = {}) => {
  const scenes = PARTS[part];
  if (!scenes) throw new Error(`no part ${part}: 1 to 6`);
  Object.values(scenes)[0].first = `${part} of 6 · ${CARDS[part - 1]}`;
  return scenes;
};
