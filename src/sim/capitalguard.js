// What a capital puts out round itself once it is improved (docs/superpowers/specs/2026-12-23-capital-tab-design.md, §4):
// shield plates on the flank that faces the enemy's capital, gun platforms beside it, decoys. Where each stands, in the
// ship's own frame, its flank `s` 1 starboard, -1 port. Pure.

/** Its plates stand this far out, abreast of its bow and its stern: clear of its bays' ways, and under the line of its own main guns, whose shells pass over them; the enemy's come in across them. */
export const PLATE_POSTS = Object.freeze([-305, 305].map((z) => Object.freeze([285, 0, z])));
/** Its platforms, one off each flank, amidships and over its bays' ways. */
export const PLATFORM_POSTS = Object.freeze([1, -1].map((s) => Object.freeze([s * 245, 118, 0])));
