// The dead satellites: `npm run round -- docs/mockups/space-wrecks/satellites.js <out>`.
import * as THREE from 'three';
import { satelliteGeometry } from '../../../src/render/satellites.js';
import { KINDS, LIGHTS, SAT_PAINTS, U } from './satellite.js';

const today = (design) => () => new THREE.Mesh(satelliteGeometry(design).geometry.scale(U, U, U), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.45, side: THREE.DoubleSide }));
const speck = (k) => k.box([0.01, 0.01, 0.01], [0, 0, 0], {});
export const MODELS = [
  ...['bus', 'dish', 'boom'].map((d) => ({ name: `today ${d}`, pieces: { body: { draw: speck }, hull: { object: today(d) } }, pose() {} })),
  ...Object.entries(KINDS).map(([name, draw]) => ({ name, paints: SAT_PAINTS, draw })),
];
const BIG = 14 / U, DARK = ['dark', 1.0], RED = ['rose', 0.9], unit = (v) => v.map((x) => x / Math.hypot(...v));
const from = (label, name, off, { way = [0.7, 0.32, 0.65], fov = 60, turn = {}, light = null, ...more } = {}) => ({ label, things: [{ model: name, at: [0, 0, 0], scale: BIG, ...turn }], eye: unit(way).map((v) => v * off), fov, ...(light && { lights: [{ at: (LIGHTS[name] ?? [0, 0.6, 0]).map((v) => v * U), on: 0, ...light }] }), ...more });
const WHITE = { color: 0xffffff, size: 2.6 }, AMBER = { color: 0xffb24a, size: 14 };
const flown = (label, name, light, place, at = [-20, 8, 90]) => ({ label, things: [{ model: name, at, scale: BIG, yaw: Math.PI, pitch: 0.2 }, { model: 'your ship', at: [0, -5, 0], yaw: Math.PI }], eye: [0, 2, -24], look: [-5, 1, 60], fov: 60, place, lights: [{ at: LIGHTS[name].map((v) => v * U), on: 0, ...light }] });
export const ROUND = {
  place: 'space', sky: ['blue', 1.0],
  rows: [
    { title: "Today's three", height: 250, font: 20, shots: ['bus', 'dish', 'boom'].map((d) => from(`Today: ${{ bus: 'a box', dish: 'a dish', boom: 'a ball on a stick' }[d]}`, `today ${d}`, 32)) },
    { title: 'New kinds, seen close by: take any, or all six (my pick: all six)', height: 400, font: 22, shots: [from('1. Relay satellite, one wing snapped', 'comsat', 28, { way: [0.45, 0.4, 0.75], light: WHITE }), from('2. Great dish, petals gone', 'relay', 31, { way: [0.6, 0.55, 0.6], light: WHITE })] },
    { height: 400, font: 22, shots: [from('3. Telescope, its lid hanging open', 'telescope', 31, { way: [0.8, 0.35, -0.62], turn: { yaw: Math.PI }, light: WHITE }), from("4. A navy's gun satellite, one gun bent", 'sentry', 28, { way: [0.7, 0.35, -0.65], light: WHITE, place: RED })] },
    { height: 400, font: 22, shots: [from('5. Little station, its wheel broken', 'station', 30, { way: [0.7, 0.4, 0.7], light: WHITE }), from('6. Fuel depot, one tank burst', 'depot', 32, { way: [0.6, 0.62, 0.6], turn: { yaw: Math.PI }, light: WHITE })] },
    { title: 'From your seat, about 100 off', height: 270, font: 20, shots: [flown('Dark sky', 'comsat', WHITE, DARK), flown('Red sky', 'station', WHITE, RED), flown('Amber light: it holds a recording', 'sentry', { ...AMBER, size: 16 }, DARK)] },
  ],
};
