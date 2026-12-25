// A part of a design in this mockup: its kind (gen/capitalplan.js), where it stands in the kit's units, and the way it faces.
export const at = (kind, pos, normal) => ({ kind, pos, normal });
/** Each of `list`, and its mirror over the keel. */
export const both = (list) => list.flatMap((p) => { const m = (v) => [-v[0], v[1], v[2]]; return [p, { ...p, pos: m(p.pos), normal: m(p.normal) }]; });
