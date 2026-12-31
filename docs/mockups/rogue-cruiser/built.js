// The rogues' cruiser as it was built, on one sheet, by the game's own renderer: `npm run round -- docs/mockups/rogue-cruiser/built.js <out>`.
// ROWS=0,3: those rows alone, by their place on the sheet.
import { createRogueCruiser } from '../../../src/render/roguecruiser.js';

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
export const MODELS = [...['whole', 'fin off', 'gun off', 'point off', 'back'].map(model), cruiser('vigil'), cruiser('bombard')];

const OPEN = { act: 1, heat: [0.45, 0.45, 0.45], engine: 0.3 }, LIT = [0.8, 0.8, 0.8, 0.8, 0.8, 0.8];
const still = (state, eye, look, fov, name = 'whole', things = []) => ({ things: [{ model: name, at: [0, 0, 0], state }, ...things], eye, look, fov });
const shot = (label, view) => ({ label, ...view });
const row = (title, height, ...shots) => ({ title, height, font: 34, shots });
const STEP = (act, heat) => still({ act, heat: [heat, heat, heat], engine: act * 0.3 }, [270, 100, -260], [0, 0, 0], 43);
const NOSE = (parted, spark) => still({ ...OPEN, parted, spark }, [62, 26, -236], [0, -1, -130], 34);
const line = (list) => ({ things: list.map(([name, state], i) => ({ model: name, at: [0, 0, (i - (list.length - 1) / 2) * -390], yaw: -0.85, state })), eye: [3000, 1250, 0], look: [0, 0, 0], fov: 14 });
const rows = [
  row('Shut', 620, shot('', still({}, [280, 100, -230], [0, 0, 0], 38))),
  row('It opens', 400, shot('1', STEP(0, 0)), shot('2', STEP(0.42, 0.15))),
  { height: 400, font: 34, shots: [shot('3', STEP(0.72, 0.3)), shot('4', STEP(1, 0.45))] },
  row('From ahead: two guns from each navy', 760, shot('Blue and ivory: Compact. Bronze: Hegemony. Violet and green: Bloom', still({ ...OPEN, bores: LIT }, [0, 12, -420], [0, 0, -90], 34))),
  row('The point parts, and sparks run between the prongs', 420, shot('', NOSE(0, 0)), shot('', NOSE(0.6, 0.5)), shot('', NOSE(1, 1))),
  row('The fins\' jets', 520, shot('From the side', still({ ...OPEN, heat: [1, 0.35, 0.35], jets: [1, 0, 0] }, [430, 60, 60], [40, 10, 40], 46)), shot('From ahead, two at once', still({ ...OPEN, heat: [0.35, 1, 1], jets: [0, 1, 1] }, [60, 30, -470], [0, 0, 0], 46))),
  row('What comes off', 420, shot('A fin', still({ ...OPEN, lost: ['fin 1'] }, [220, 150, -230], [10, 0, 40], 46, 'fin off')), shot('A gun', still({ ...OPEN, lost: ['gun 1'] }, [150, 120, -260], [0, 0, -70], 34, 'gun off')), shot('The point', still({ ...OPEN, lost: ['prow'] }, [120, 50, -290], [0, 0, -80], 34, 'point off'))),
  row('Back again, patched up', 640, shot('', still({ ...OPEN, patched: ['fin 1', 'gun 1', 'prow', 'engine 2'], scars: [[7, 7, -20], [9, -1, -8], [-4, 8.6, -12]] }, [250, 130, -250], [0, 0, 10], 42, 'back'))),
  row('Beside the Vigil and the Bombard', 420, shot('', line([['whole', { ...OPEN, far: true }], ['whole ', {}], ['vigil'], ['bombard']].map(([n, s]) => [n.trim(), s])))),
];
const only = globalThis.process?.env?.ROWS?.split(',').map(Number);
export const ROUND = { place: 'space', sky: ['blue', 2.1], wide: 1500, rows: only ? rows.filter((_, i) => only.includes(i)) : rows };
