// Scratch: each player ship's size and turning circle beside the narrowest way.
import { Vector3 } from 'three';
import { squadronSim } from '../../handskit.js';
import { SHIPS } from '../../../src/sim/progress.js';
for (const ship of Object.keys(SHIPS)) { try { const sim = squadronSim({ side: SHIPS[ship].side ?? 'compact', number: 8, wing: 0, level: 3, seed: 1, hull: ship }); const p = sim.player, k = sim.playerParams; console.log(ship, 'radius', p.radius.toFixed(1), 'cruise', k.maxSpeed.toFixed(0), 'min', k.minSpeed.toFixed(0), 'yaw', k.yawRate.toFixed(2), 'turning circle radius at cruise', (k.maxSpeed / k.yawRate).toFixed(0)); } catch (e) { console.log(ship, e.message); } }
