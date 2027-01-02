// The wingman drone's size and livery. Its craft is drawn in gen/shipkit/wingman.js: it flies at DRONE_RADIUS
// (render/drone.js) and docks, scaled down, in its cradle on your ship (render/kitbuild.js).
export const DRONE_GLOW = 0x8ff0ff; // its lights: the eye, the glow lines and the engine (your ship's cyan family)
export const DRONE_RADIUS = 1.2;    // under every ship's: the smallest player ship's is 2.2 and up
/** Its livery: cool grey panels, unrimmed like your own ship, so it reads as yours and as no ally or enemy. */
export const DRONE_PALETTE = Object.freeze({ finish: 'clean', glare: 0.45, rim: null, body: 0x76838f, accent: 0x414c58, patch: 0x9aa6b2, dark: 0x2a323a, glow: DRONE_GLOW });
