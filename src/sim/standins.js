// STAND-INS for the attackers' ground vehicles: what they are drawn as and how big they are, in this one place, till the
// models are chosen. What they do is vehicles.js's, which reads its sizes here. A convoy's truck stands for all three.
export const STAND_IN = 'truck';
/** Each kind's width, and how high over the ground its gun fires from. */
export const SIZES = Object.freeze({ tank: { wide: 9, gun: 6 }, siegegun: { wide: 9, gun: 8 }, flaktrack: { wide: 9, gun: 7 } });
