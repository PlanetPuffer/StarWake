// A city's look: which of five palettes it wears, picked from the surface's seed on a stream of its own, so the sim
// never reads it. Each gives its walls by neighbourhood, a roof tone, its glass, the light in its windows and the share
// of them lit, accents for signs and pads, the sky over it and its dusk (0 day to 1 night). Muted on purpose (the owner,
// 2026-12-22: a city must not be too colourful, nor any hull covered in lit windows), and nothing near the red of a
// target's beacon.
import { createRng } from '../core/rng.js';

const look = (name, o) => Object.freeze({ name, ...o });

export const LOOKS = Object.freeze([
  look('Sandstone', {
    clad: { downtown: [0x948270, 0xa4917c, 0x857668], residential: [0xb8a07c, 0xa88c6a, 0xc0ad8c], industrial: [0x8a7a66, 0x776a5c, 0x978672], spaceport: [0x9a9082, 0x857c70] },
    roof: 0x7c6c60, glass: 0x6a5a4a, window: 0xf0c890, lit: { downtown: 0.07, residential: 0.1, industrial: 0.03, spaceport: 0.05 },
    accents: [0x6aa8a2, 0xc0a066], sky: { zenith: 0x3a4a78, horizon: 0xd8a884 }, dusk: 0.5,
  }),
  look('Neon noir', {
    clad: { downtown: [0x66728c, 0x74809c, 0x58627a], residential: [0x85899c, 0x787c8e, 0x9294a6], industrial: [0x74767e, 0x686a72, 0x80808a], spaceport: [0x8a8e9a, 0x7a7e8a] },
    roof: 0x50525e, glass: 0x2c3850, window: 0xd8d4e0, lit: { downtown: 0.11, residential: 0.14, industrial: 0.04, spaceport: 0.07 },
    accents: [0xa8628e, 0x55a0b4, 0x8272b0], sky: { zenith: 0x0e1024, horizon: 0x38325a }, dusk: 1,
  }),
  look('White and teal', {
    clad: { downtown: [0xc4ccc8, 0x9fb4b4, 0xd4d8d2], residential: [0xd8d8d0, 0xc8cec8, 0xdcd6ca], industrial: [0xaab2b0, 0x949e9e, 0xbcc0ba], spaceport: [0xc8ccca, 0xb0b6b6] },
    roof: 0x4a7674, glass: 0x3e6c70, window: 0xf4e8c8, lit: { downtown: 0.04, residential: 0.05, industrial: 0.02, spaceport: 0.03 },
    accents: [0x5aa69c, 0x74a0c8, 0x9ab87a], sky: { zenith: 0x3a80d0, horizon: 0xd8eef8 }, dusk: 0,
  }),
  look('Steel', {
    clad: { downtown: [0x6e7e90, 0x7c8590, 0x5e6670], residential: [0x9a9c9e, 0x8a9aa8, 0xa4a29c], industrial: [0x74787c, 0x5e6266, 0x86847e], spaceport: [0x9a9ea2, 0x80868c] },
    roof: 0x565c62, glass: 0x3a5a7a, window: 0xf4dcae, lit: { downtown: 0.05, residential: 0.07, industrial: 0.02, spaceport: 0.04 },
    accents: [0xd0d6e2, 0x6a96c4], sky: { zenith: 0x4a6a90, horizon: 0xc0c4c4 }, dusk: 0,
  }),
  look('Verdigris', {
    clad: { downtown: [0x7a6a56, 0x8a765c, 0x6a6252], residential: [0x8a7258, 0x7c6650, 0x9a8c74], industrial: [0x6e6456, 0x5c544a, 0x7a7262], spaceport: [0x8c8674, 0x757062] },
    roof: 0x5a8a78, glass: 0x2e4640, window: 0xf2dca6, lit: { downtown: 0.06, residential: 0.09, industrial: 0.03, spaceport: 0.05 },
    accents: [0x86bfa0, 0xd6c49a], sky: { zenith: 0x5a6a6a, horizon: 0xc8ccb8 }, dusk: 0.2,
  }),
]);

/** The palette a city of `seed` wears, as its index into LOOKS. */
export const cityLook = (seed) => createRng(seed).fork('city look').int(0, LOOKS.length - 1);
