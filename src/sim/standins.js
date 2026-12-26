// STAND-INS for the attackers' ground vehicles: what they are drawn as and how big they are, in this one place, till the
// models are chosen. What they do is vehicles.js's, which reads its sizes here. A convoy's truck stands for all three.
export const STAND_IN = 'truck';
/** Each kind's length and width, and how high over the ground its gun fires from. */
export const SIZES = Object.freeze({ tank: { long: 16, wide: 9, gun: 6 }, siegegun: { long: 18, wide: 9, gun: 8 }, flaktrack: { long: 15, wide: 9, gun: 7 } });
