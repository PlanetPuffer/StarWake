// Where the two warships' parts stand, in the world's units and the ship's own frame (forward -z, up +y): read by the
// drawings and by the trial of the fight.

/** Which form of a ship a sector meets: 1 to sector 3, 2 to 7, 3 from 8. */
export const formAt = (sector) => (sector >= 8 ? 3 : sector >= 4 ? 2 : 1);

export const CARRIER = {
  length: 420,
  /** Its deck guns, in the order they are fitted. */
  guns: [[-48, 21, -20], [50, 21, -20], [-48, 21, 90], [47, 21, 152], [48, 21, -95], [-46, 21, -95], [-46, 21, 152], [-48, 21, 38]],
  bays: [[43, -6, 62], [-43, -6, 62], [43, -6, -62], [-43, -6, -62]],
  flak: [[30, 4, 176], [-30, 4, 176], [16, -22, -150], [-16, -22, -150]],
  hatches: [[17, -38, -20], [-17, -38, -20], [17, -38, 50], [-17, -38, 50]],
  forms: { 1: { guns: 4, bays: 2 }, 2: { guns: 6, bays: 4 }, 3: { guns: 8, bays: 4 } },
};

export const DREADNOUGHT = {
  length: 425,
  /** The rings down its right side, bow to stern; the left's are their mirror. */
  guns: [[41, 21, -92], [41, 21, -38], [41, 21, 16], [41, 21, 70], [41, 21, 122]],
  slabs: [[39, -13, -78], [39, -13, -16], [39, -13, 46], [39, -13, 108]],
  slabLong: 62,
  cheeks: [[20, -4, -170], [-20, -4, -170]],
  tubes: [[0, 36, -46], [0, 36, -16], [0, 36, 14]],
  /** Its lighter twin turrets, two above and two below, for what its sides cannot reach. */
  turrets: [[0, 32, 43], [0, 32, -71], [0, -52, -40], [0, -54, 30]],
  forms: { 1: { guns: [0, 2, 4] }, 2: { guns: [0, 1, 3, 4] }, 3: { guns: [0, 1, 2, 3, 4] } },
};
