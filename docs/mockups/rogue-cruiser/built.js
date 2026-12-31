// The rogues' cruiser as it was built, on one sheet, by the game's own renderer: `npm run round -- docs/mockups/rogue-cruiser/built.js <out>`.
// The bolt in the point's third picture is the sheet's own: the lightning itself is not built yet. ROWS=0,3: those rows alone, by their place on the sheet.
import { PROW, UNIT, drawnIn } from '../../../src/gen/roguecruiserplan.js';
import { createRogueCruiser } from '../../../src/render/roguecruiser.js';
import { FX, put } from '../starwake-boss/fx.js';

/** Her, as the studio takes a thing of its own (scripts/studio/stage.js `pieces`): a state may name what `lost`, what is `patched` and where she is scarred (`scars`), which are for good, so each such state is a model of its own. */
function model(name) {
  let ship = null, scarred = false;
  return {
    name, origin: true, size: [262, 205, 360],
    pieces: { all: { object: () => (ship = createRogueCruiser()).object } },
    pose({ lost = [], patched = [], scars = [], time = 0.31, far = false, ...state }) {
      for (const n of lost) if (!ship.gone.has(n)) ship.lose(n);
      for (const n of patched) if (!ship.gone.has(n)) ship.patch(n);
      if (!scarred) for (const at of scars) { ship.scar(at); scarred = true; }
      Object.assign(ship.state, { act: 0, lean: 0, parted: 0, spark: 0, engine: 0.2, heat: [0, 0, 0], jets: [0, 0, 0], bores: [0, 0, 0, 0, 0, 0], peaks: [0, 0] }, state);
      ship.update(time, { distanceTo: () => (far ? 1e6 : 0) });
      ship.update(1000 - time, { distanceTo: () => (far ? 1e6 : 0) });
    },
  };
}
const cruiser = (id) => ({ name: id, show: { kind: 'cruiser', id } });
export const MODELS = [...['whole', 'fin off', 'gun off', 'point off', 'back'].map(model), FX, cruiser('vigil'), cruiser('bombard')];

const OPEN = { act: 1, heat: [0.8, 0.8, 0.8], engine: 0.3 }, LIT = [0.8, 0.8, 0.8, 0.8, 0.8, 0.8];
const still = (state, eye, look, fov, name = 'whole', things = []) => ({ things: [{ model: name, at: [0, 0, 0], state }, ...things], eye, look, fov });
const shot = (label, view) => ({ label, ...view });
const row = (title, height, ...shots) => ({ title, height, font: 34, shots });
/** The lightning out of the parted point: a jagged thread to `to`, forking twice, in the Storm Fort's colours. */
function bolt(to) {
  const fx = {}, from = [0, -3, (PROW.hinge - 6 + drawnIn(1)) * UNIT], r = (i, s) => { const x = Math.sin(i * 12.9 + s * 78.2) * 43758.5; return x - Math.floor(x) - 0.5; };
  const run = (a, b, n, wild, thick, k, salt) => { let was = a; for (let i = 1; i <= n; i++) { const p = a.map((v, c) => v + (b[c] - v) * (i / n) + (i < n ? r(i, salt + c) * wild : 0)); put(fx, 'line', [was, p, thick, 0x9ec2ff, 1.4 * k], [was, p, thick * 0.45, 0xffffff, 1.4 * k]); if (i === 3 || i === 6) if (wild > 8) run(p, p.map((v, c) => v + (b[c] - a[c]) * 0.22 + r(i + c, salt + 9) * 34), 5, 6, thick * 0.5, k * 0.6, salt + i); was = p; } };
  run(from, to, 14, 11, 0.26, 0.6, 3);
  return { model: 'fx', at: [0, 0, 0], state: { fx } };
}
const STEP = (act, heat) => still({ act, heat: [heat, heat, heat], engine: act * 0.3 }, [270, 100, -260], [0, 0, 0], 43);
const NOSE = (parted, spark, ...things) => still({ ...OPEN, parted, spark }, [78, 30, -262], [2, -3, -140], 34, 'whole', things);
const line = (list) => ({ things: list.map(([name, state], i) => ({ model: name, at: [0, 0, (i - (list.length - 1) / 2) * -330], yaw: -0.85, state })), eye: [3000, 1250, 0], look: [0, 0, 0], fov: 20 });
const rows = [
  row('Shut', 620, shot('', still({}, [280, 100, -230], [0, 0, 0], 38))),
  row('It opens', 400, shot('1', STEP(0, 0)), shot('2', STEP(0.42, 0.2))),
  { height: 400, font: 34, shots: [shot('3', STEP(0.72, 0.5)), shot('4', STEP(1, 0.8))] },
  row('From ahead: two guns from each navy', 760, shot('Blue and ivory: Compact. Bronze: Hegemony. Violet and green: Bloom', still({ ...OPEN, bores: LIT }, [0, 12, -420], [0, 0, -90], 34))),
  row('The point parts for its lightning', 420, shot('', NOSE(0, 0)), shot('', NOSE(0.6, 0.5)), shot('', NOSE(1, 1, bolt([-30, -26, -300])))),
  row('The fins\' jets', 520, shot('From the side', still({ ...OPEN, heat: [1, 0.35, 0.35], jets: [1, 0, 0] }, [430, 60, 60], [40, 10, 40], 46)), shot('From ahead, two at once', still({ ...OPEN, heat: [0.35, 1, 1], jets: [0, 1, 1] }, [60, 30, -470], [0, 0, 0], 46))),
  row('What comes off', 420, shot('A fin', still({ ...OPEN, lost: ['fin 1'] }, [230, 170, 40], [10, 10, 60], 42, 'fin off')), shot('A gun', still({ ...OPEN, lost: ['gun 4'] }, [120, 90, -200], [0, 0, -50], 34, 'gun off')), shot('The point', still({ ...OPEN, lost: ['prow'] }, [90, 30, -270], [0, 0, -80], 32, 'point off'))),
  row('Back again, patched up', 640, shot('', still({ ...OPEN, patched: ['fin 1', 'gun 1', 'prow', 'engine 2'], scars: [[8.4, 2, -25], [7, 7.6, -9], [9.4, -5, -8]] }, [215, 125, -190], [0, 0, 0], 42, 'back'))),
  row('Beside the Vigil and the Bombard', 420, shot('', line([['whole', { ...OPEN, far: true }], ['whole ', {}], ['vigil'], ['bombard']].map(([n, s]) => [n.trim(), s])))),
];
const only = globalThis.process?.env?.ROWS?.split(',').map(Number);
export const ROUND = { place: 'space', sky: ['blue', 2.1], wide: 1500, rows: only ? rows.filter((_, i) => only.includes(i)) : rows };
