// Helpers for the gun mount tests, planned and drawn (not a test file itself: npm test runs tests/*.test.js).

/** The roles whose plans carry gun mounts (see src/sim/pivots.js). */
export const PIVOT_ROLES = ['turret', 'broadside', 'ringfort', 'flak', 'battery', 'beamtower', 'pointdef', 'mortar', 'gunboat', 'frigate', 'dreadnought'];

/** Whether mount `v` never turns: it only kicks (a launcher's pod or hatch), so it may have no turning body. */
export const fixedMount = (v) => v.yaw !== null && [...v.yaw, ...v.pitch].every((a) => a === 0);
