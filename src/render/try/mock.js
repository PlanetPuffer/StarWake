// Scratch: what the picture scripts reach through window.starwake.mock.
import * as THREE from 'three';
import * as snare from './snare.js';
import { createDeadShip } from './deadship.js';
import { createGate } from '../gate.js';
import { overTunnel } from '../warptunnel.js';
export const mock = { THREE, createDeadShip, createGate, overTunnel, ...snare };
