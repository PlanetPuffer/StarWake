// A reflector, as a part any ship can carry by data: a role whose ROLE_STATS has `reflect` turns your side's unguided
// shots (the projectile pool's bolts, pellets and slugs, yours and the wing's) back as they meet its face (its +Y);
// one that meets it from behind hits it as it would any ship. Its rule:
// `takes` (the share of the shot's damage it takes itself, as a hit), `damage` (the share the shot carries back),
// `spread` (degrees the return strays from straight back) and `life` (seconds the return flies). Missiles, mines,
// flak, blasts and the lance are not unguided shots: they hurt it as any ship. Pure: the world finds the hit, hurts
// the reflector and picks the return's direction (see collideBolts).

/**
 * Turn pool slot `bolt` at `at` onto unit direction `dir` at its own speed, as `owner`'s shot (an enemy's unless
 * named) from ship `source` under `rule`: its damage `rule.damage` of what it was and of kind `kind` (untyped unless
 * named: every enemy hit on your side is), one ship left to hit and none hit yet, `rule.life` seconds to fly. Its look
 * (`kind` in the pool) stays, a Needle dart drops its target, an arc its leaps and a Ricochet slug its bounces. A refractor shield turns enemy bolts back as the player's (see world.js collideBolts).
 */
export function reflectBolt(bolt, at, dir, rule, source, owner = 'enemy', kind = null) {
  const speed = bolt.vel.length();
  bolt.pos.copy(at);
  bolt.prev.copy(at);
  bolt.vel.copy(dir).multiplyScalar(speed);
  bolt.owner = owner;
  bolt.damage *= rule.damage;
  bolt.taper = null; // turned back, it keeps what it struck with
  bolt.damageKind = kind;
  bolt.pierce = 1;
  bolt.twin = -1; // one of the two guns' marks nobody now
  bolt.feeds = -1; // (nor does one meant to load a shutter)
  bolt.near = 0;  // (nor does a striker's go off beside anybody)
  bolt.burst = 0; // a shell turned back must strike, as any shot of yours
  bolt.clearOf = null; // and may strike the hull it left
  bolt.hits.length = 0;
  bolt.source = source;
  bolt.life = rule.life;
  bolt.target = null; // a turned dart homes no more
  bolt.clings = 0;    // a Devilfish's light stays on whoever it burned
  bolt.leaps = 0;     // and a turned arc leaps no more
  bolt.bounces = 0;   // nor a turned slug bounce
  bolt.star = bolt.falls = false; // and a Starfall's is yours no longer: no gold edge, no bend
}
