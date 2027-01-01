// The fourth calm piece's own player: the felt piano of ../themestyles, some way off.
import { biquad, through } from '../musicscale/dsp.mjs';
import { felt as near } from '../themestyles/plucked.mjs';

export { pipes, ship } from './players.mjs';

/** Notes `{ at, to, midi, v }`, `to` when the damper falls; the hammers' brush is left behind on the way. */
export const felt = (notes, length) => near(notes, length).near.map((buf, e) => ({ x: e ? 1.6 : -1.6, z: 7, buf: through(buf, biquad('low', 1700, 0.6), biquad('high', 55, 0.7)) }));
