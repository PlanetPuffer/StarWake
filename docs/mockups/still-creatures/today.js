// Today's still creatures as the studio stands them, for the first picture of each row; LIFT: how far up each is held, to stand on the ground.
import { BLOOM_PAINT } from '../../../src/gen/palettes.js';
import { CREATURES, NESTLINGS } from '../../../src/gen/shipkit/bloomground.js';
const raider = (role) => ({ name: `today ${role}`, show: { kind: 'raider', role } });
const grown = (kind, draw, unit = 1) => ({ name: `today ${kind}`, palette: { ...BLOOM_PAINT, glow: BLOOM_PAINT.lamp }, paints: BLOOM_PAINT, radius: 1, ground: 0, unit, draw });
export const TODAY = [...['spitter', 'eggsac', 'hive', 'mimic', 'spore'].map(raider), grown('tall', CREATURES.tallhive.draw, 15 / CREATURES.tallhive.reach), grown('pod', NESTLINGS.pod), grown('spire', NESTLINGS.spire)];
export const LIFT = { spitter: 4.9, eggsac: 7.6, hive: 8 };
