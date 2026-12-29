// Today's still creatures as the studio stands them, for the first picture of each row.
import { BLOOM_PAINT } from '../../../src/gen/palettes.js';
import { NESTLINGS } from '../../../src/gen/shipkit/bloomground.js';
const raider = (role, name = role) => ({ name: `today ${name}`, show: { kind: 'raider', role } });
const grown = (kind, r) => ({ name: `today ${kind}`, palette: { ...BLOOM_PAINT, glow: BLOOM_PAINT.lamp }, paints: BLOOM_PAINT, radius: r, ground: 0, unit: 1, draw: NESTLINGS[kind] });
export const TODAY = [...['spitter', 'eggsac', 'hive'].map((r) => ({ ...raider(r), ground: undefined })), raider('mimic'), raider('spore'), grown('pod', 1), grown('spire', 1)];
