// The Switchblade's design page: the ship-looks page (its light, sky, bloom and camera) with this ship among its ships,
// and its own film.
import '../ship-looks/look.js';
import { ROLE_RADIUS } from '../../../src/gen/shipplan.js';
import { DRAW } from '../ship-looks/ships.js';
import { createFilm } from './film.js';
import { switchblade } from './ship.js';

ROLE_RADIUS.switchblade = [2.8, 3.2];
DRAW.switchblade = switchblade;
window.switchblade = { film: (o) => createFilm({ canvas: document.createElement('canvas'), ...o }) };
