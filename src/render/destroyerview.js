// The navies' destroyers (docs/superpowers/specs/2026-12-31-destroyers-design.md §7), drawn: the kit's designs
// (gen/shipkit/destroyers.js) as warships (warship.js), each whole near by and its cheap drawing farther off, with the fires
// of their wounds. Nothing in a run makes one yet.
import { DESTROYERS } from '../gen/shipkit/destroyers.js';
import { buildSlices, pending, want } from './kitbuild.js';
import { createWarship } from './warship.js';
import { createWreckFire } from './wreckfire.js';

export const NEAR = 620; // nearer than this it is drawn whole
const FIRES = 60;        // tongues and trails of it at once, at the most
const SLICE = 3;         // milliseconds of a frame their shapes take, built ahead
const LAMPS = { 'rack-r': 'cells-r', 'rack-l': 'cells-l' }; // the lamps a rack takes with it

/** `side`'s destroyer, to stand in the world: a warship (warship.js) whose racks take their lamps along, drawn by its distance from the `eye` its `update` is given. */
export function createDestroyer(side) {
  const ship = createWarship(DESTROYERS[side]), { update, hurt, mend } = ship;
  const lamps = (name, gone) => { if (LAMPS[name]) { ship.fittings[LAMPS[name]].gone = gone; ship.pose(); } };
  let near = true;
  return Object.assign(ship, {
    side,
    hurt(name) { hurt(name); lamps(name, true); }, // (throwOff hurts it through this too)
    mend(name) { mend(name); lamps(name, false); },
    update(dt, eye) {
      const close = ship.object.position.distanceTo(eye) < NEAR;
      if (close !== near) ship.near(near = close);
      update(dt);
    },
  });
}

/** The destroyers of a sector under `root`, lit by the star at `sun`: `prepare(side)` makes one's shapes first, a generator that yields between slices; `add(side, flight)` stands one (`flight` its position and quaternion); `update` each frame, `eye` the camera's place. */
export function createDestroyers(root, sun) {
  const ships = [], burning = [];
  let fire = null;
  const clear = () => { for (const s of ships.splice(0)) s.dispose(); fire?.sync([], 0, 'high'); };
  return {
    ships, clear,
    * prepare(side) {
      for (const warship of [DESTROYERS[side], DESTROYERS[side].far]) want({ warship }, true);
      for (; pending() > 0; yield) buildSlices(SLICE);
    },
    add(side, { position, quaternion }) {
      const ship = createDestroyer(side);
      ship.object.position.copy(position);
      ship.object.quaternion.copy(quaternion);
      root.add(ship.object);
      ships.push(ship);
      fire ??= createWreckFire(root, FIRES, sun);
      return ship;
    },
    remove(ship) {
      ships.splice(ships.indexOf(ship), 1);
      ship.dispose();
      if (!ships.length) clear();
    },
    update(dt, time, quality, eye) {
      if (!ships.length) return;
      burning.length = 0;
      for (const s of ships) { s.update(dt, eye); for (const f of s.fires) burning.push(f); }
      fire.sync(burning, time, quality);
    },
    dispose() { clear(); fire?.dispose(); },
  };
}
