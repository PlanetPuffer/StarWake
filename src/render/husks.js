// What is left of a rooted creature of the Bloom's once it is killed (gen/shipkit/bloomshells.js): not chunks, as a
// machine's, but its own shell where it stood. Its plates fall open, its light gutters out, it smokes a little; a while
// later it goes down into the ground. Show only: nothing meets it, as nothing meets any wreck.
const FALLS = 0.9;            // seconds for its plates to fall open and its light to go
const STANDS = 24, SINKS = 4; // it stands dead this long (s), then takes this long to go down…
const DEEP = 1.7;             // …this many of its radii
const MOST = 8;               // at once: past this the oldest goes
const SMOKES = 4, PUFFS = 5;  // it smokes for this long, this many puffs a second

/** The husks under `group`, smoking through `effects`. `take(ship, mesh)`: `mesh` is theirs from here on. */
export function createHusks(group, effects) {
  const husks = []; // oldest first
  const drop = (i) => {
    const [{ mesh }] = husks.splice(i, 1);
    group.remove(mesh);
    mesh.userData.dispose();
  };
  return {
    get count() { return husks.length; },
    take(ship, mesh) {
      if (husks.length >= MOST) drop(0);
      const beacon = mesh.getObjectByName('beacon');
      if (beacon) beacon.visible = false; // (nothing left to kill)
      husks.push({ mesh, radius: ship.radius, floor: mesh.position.y, age: 0, puff: 0 });
    },
    update(dt) {
      for (let i = husks.length - 1; i >= 0; i--) {
        const h = husks[i], was = h.age;
        h.age += dt;
        if (h.age > STANDS + SINKS) { drop(i); continue; }
        if (was < FALLS) { // (once it has fallen it is still, and costs no more than a rock)
          h.mesh.userData.setDead(Math.min(1, h.age / FALLS));
          h.mesh.userData.setEngines(0);
        }
        if (h.age < SMOKES && (h.puff += PUFFS * dt) >= 1) {
          h.puff -= 1;
          effects.damageSmoke(h.mesh.position, h.radius * 0.3, 1.4, 'ichor');
        }
        if (h.age > STANDS) h.mesh.position.y = h.floor - DEEP * h.radius * ((h.age - STANDS) / SINKS) ** 2;
      }
    },
    dispose() { while (husks.length) drop(0); },
  };
}
