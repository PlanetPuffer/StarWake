// Two bosses touched up on the owner's word of 29 December: the Swarm's warship with the smaller gun on its deck, drawn together, swung on you
// and throwing, from your seat and from outside; then the Storm Fort's last stage, its great strike twice and more. The scenes are the two bosses' own films' (swarm-fourth.mjs, storm-fort-more.mjs).
//
//   npm run film -- boss-touch <out> --sound
import { SCENES as FORT } from './storm-fort-more.mjs';
import { CANNON } from './swarm-fourth.mjs';

export const SCENES = { cannon: CANNON, storm: FORT.storm, end: FORT.end };
