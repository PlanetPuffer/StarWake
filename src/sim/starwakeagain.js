// You, again: one of the Starwake's great attacks at the end of the road (the boss design). A ship of violet light slides off
// you, runs back down the way you flew, and comes up it after you, three times, nearer and quicker each time; what it has
// flown of your way turns violet behind you. Close, it takes aim and can turn no more: whoever breaks then sees it fly wide.
// After the third it is a real ship, whichever way they went; the world has that one (world.js standTwin). Here are the light's chases.
import { Quaternion, Vector3 } from 'three';
import { leadTarget } from './ai.js';

/**
 * It leaves you and runs back for `leaves` s; then it starts so far `behind` you, on your way, and is on you within `closes` s, never slower than `faster` times your speed.
 * `commits` s from you it takes aim, once, and flies `past` where you would be. Touched (within `wide` of it and your own size), you lose `harm` of a stock hull. `rests` s between two; the third done, the light gathers for `gathers` s.
 */
export const AGAIN = Object.freeze({
  behind: Object.freeze([300, 240, 180]), faster: Object.freeze([1.15, 1.3, 1.5]), closes: Object.freeze([4.2, 3.4, 2.7]),
  leaves: 0.8, commits: 1.2, past: 150, wide: 4, harm: 0.15, rests: 0.7, gathers: 1.1, before: 70,
});
/** The ship it becomes: your whole shield, this share of your full hull, and this share of the harm your two guns do. */
export const TWIN = Object.freeze({ hull: 0.5, harm: 0.5 });
/** As pilots.js has a pilot, on no roster and no books: a good hand that never breaks off. `main` and `second`: your guns. */
export const twinPilot = (main, second) => ({
  id: 'the violet you', given: 'You', family: 'Again', callsign: 'YOU, AGAIN', side: 'rogue', tier: 'veteran', habit: 'stubborn',
  traits: { accuracy: 0.6, aggression: 0.8, reflexes: 0.95, nerve: 1 }, seed: 0, xp: 0, reserve: true, rival: false,
  kit: { primary: main, secondaries: second ? [second] : [], module: null, shield: 'standard', level: 3 },
});
const EVERY = 3, KEPT = 400; // your way is kept a point every so many units, and so many points

const _d = new Vector3(), _v = new Vector3(), _q = new Quaternion(), AHEAD = new Vector3(0, 0, -1);

/** `{ mode ('none', 'leaves', 'hunts', 'commits', 'rests', 'gathers'), t, chase (0 to 2), position, quaternion, velocity, on (0 to 1), way }`; `way`: your way, kept all the while, three numbers a point, the newest at `last` of `count`; `at` how far back along it the light is. */
export function createAgain() {
  const way = new Float32Array(KEPT * 3);
  const s = {
    mode: 'none', t: 0, chase: 0, on: 0, gap: 0, struck: false, over: false, position: new Vector3(), quaternion: new Quaternion(), velocity: new Vector3(), way, last: -1, count: 0, KEPT, EVERY,
    get busy() { return s.mode !== 'none'; },
    /** How near it has come behind you, 0 to 1, for what you see of it; it is less again as soon as it has flown by. */
    get near() { return s.mode === 'hunts' ? 1 - s.gap / AGAIN.behind[s.chase] : s.mode === 'commits' ? Math.min(1, Math.max(0, 1 - (s.t - AGAIN.commits) / 0.4)) : 0; },
    /** Whether it is out on your way after you. */
    get hunting() { return s.mode === 'leaves' || s.mode === 'hunts' || s.mode === 'commits'; },
    begin() { Object.assign(s, { mode: 'leaves', t: 0, chase: 0, struck: false, over: false }); },
    end() { s.mode = 'none'; s.on = 0; },
    /** Where your way was `back` units behind you, into `out`; past what is kept, straight on behind it. */
    behind(back, you, out) {
      const n = back / EVERY, k = Math.floor(n);
      if (s.count < 2) return out.copy(AHEAD).applyQuaternion(you.quaternion).multiplyScalar(-back).add(you.position);
      const at = (i) => ((s.last - i + 2 * KEPT) % KEPT) * 3;
      if (k + 1 >= s.count) {
        out.fromArray(way, at(s.count - 1));
        _d.copy(out).sub(_v.fromArray(way, at(s.count - 2))).normalize();
        return out.addScaledVector(_d, (n - s.count + 1) * EVERY);
      }
      return out.fromArray(way, at(k)).lerp(_v.fromArray(way, at(k + 1)), n - k);
    },
    /** `you` your flight, `radius` your size, `seen` whether you are there; `tell` `{ leaves(chase), aims(lasts), strikes(harm), gathers(), stands() }`. */
    step(dt, you, radius, seen, tell) {
      if (s.count === 0) keeps(_v.copy(you.position));
      for (let d = you.position.distanceTo(_v.fromArray(way, s.last * 3)); d >= EVERY; d -= EVERY) keeps(_v.lerp(you.position, EVERY / d));
      if (s.mode === 'none') return;
      const was = s.t, i = s.chase;
      s.t += dt;
      if (s.mode === 'leaves') {
        if (was === 0) tell.leaves(i);
        const u = Math.min(1, s.t / AGAIN.leaves);
        s.gap = AGAIN.behind[i] * u * u;
        s.on = u;
        follow(you);
        if (u >= 1) go('hunts');
      } else if (s.mode === 'hunts') {
        const speed = Math.max(AGAIN.behind[i] / AGAIN.closes[i], (AGAIN.faster[i] - 1) * you.velocity.length()); // (it gains on you by so much)
        s.gap -= speed * dt;
        follow(you);
        if (s.gap <= speed * AGAIN.commits) {
          s.velocity.copy(seen ? you.velocity : _v.set(0, 0, 0));
          const own = s.position.distanceTo(you.position) / AGAIN.commits + s.velocity.length();
          if (!leadTarget(s.position, you.position, s.velocity, own, _d)) _d.copy(you.position);
          s.velocity.copy(_d).sub(s.position).setLength(own);
          s.struck = false;
          go('commits');
          tell.aims(AGAIN.commits);
        }
      } else if (s.mode === 'commits') {
        s.position.addScaledVector(s.velocity, dt);
        turn(s.velocity);
        if (seen && !s.struck && s.position.distanceTo(you.position) < AGAIN.wide + radius) { s.struck = true; tell.strikes(AGAIN.harm); }
        const out = AGAIN.commits + AGAIN.past / s.velocity.length();
        s.on = Math.min(1, Math.max(0, (out + 0.3 - s.t) / 0.3));
        if (s.t > out + 0.3 && s.over) s.end(); // the one under way was the last
        else if (s.t > out + 0.3) { go(i === 2 ? 'gathers' : 'rests'); if (i === 2) tell.gathers(); }
      } else if (s.mode === 'rests') {
        s.on = 0;
        if (s.over) s.end();
        else if (s.t > AGAIN.rests) { s.chase++; go('leaves'); }
      } else { // the light gathers before you, and is a ship
        s.on = Math.min(1, s.t / AGAIN.gathers);
        _v.copy(AHEAD).applyQuaternion(you.quaternion);
        if (was === 0) s.velocity.set(0.55, 0.2, 0).applyQuaternion(you.quaternion).add(_v).multiplyScalar(AGAIN.before);
        s.position.copy(you.position).add(s.velocity);
        turn(_v);
        if (s.over) s.end(); // too late to be a ship
        else if (s.t > AGAIN.gathers) { s.end(); tell.stands(); }
      }
    },
  };
  function keeps(p) {
    s.last = (s.last + 1) % KEPT;
    s.count = Math.min(KEPT, s.count + 1);
    p.toArray(way, s.last * 3);
  }
  function go(mode) { s.mode = mode; s.t = 0; }
  /** On your way, `gap` behind you, its nose along it. */
  function follow(you) {
    s.behind(s.gap, you, s.position);
    s.behind(Math.max(0, s.gap - 6), you, _d);
    if (_d.distanceTo(s.position) > 1) turn(_d.sub(s.position));
  }
  function turn(along) { s.quaternion.slerp(_q.setFromUnitVectors(AHEAD, _v.copy(along).normalize()), 0.35); }
  return s;
}
