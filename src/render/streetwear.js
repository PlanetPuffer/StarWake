// A city's streets and lots as years of use leave them: asphalt mended in squares and cracked, wheel tracks, kerbs with a
// dark gutter, stained paving, and rain left standing in the low places, which throws back the sky and the lamps. Drawn over
// the streets as grounddetail.js lays them, from the ground's two pictures (relief.js), on High alone.
import * as THREE from 'three';
import { RELIEF_MAPS } from './relief.js';

export const streetUniforms = () => ({ uSoftMap: { value: RELIEF_MAPS.soft }, uRockMap: { value: RELIEF_MAPS.rock }, uFill: { value: 0 }, uWet: { value: new THREE.Vector2(0.4, 0.34) } });

export const STREET_WEAR = /* glsl */ `
uniform vec2 uWet; // how low the ground is where water stands, and how much that shines
float wet = 0.0;
// col at p; off how far it is from the middle of the avenue running each way, road how much it is on each, open where none is laid.
vec3 streetWear(vec3 col, vec3 p, vec2 off, vec2 road, float open) {
  float asphalt = max(road.x, road.y), half_ = uStreet.y * 0.5;
  vec4 wide = LOOK(uSoftMap, p, xz, 170.0), mid = LOOK(uSoftMap, p, zx, 41.0), fine = vec4(0.5), broken = LOOK(uRockMap, p, xz, 58.0);
  if (footprint < 2.5) fine = LOOK(uSoftMap, p, xz, 5.0);
  float grit = 1.4 * (fine.b - 0.5), stain = smoothstep(0.42, 0.62, 0.55 * mid.b + 0.45 * wide.b);
  col *= mix(0.86 + 0.3 * mid.b, 0.8 + 0.4 * mid.b, asphalt) + 0.26 * grit * (1.0 - open);
  col *= 1.0 - 0.18 * stain * (1.0 - asphalt);
  // Mended squares, darker and sealed round with tar.
  vec2 at = p.xz / vec2(11.0, 13.0), cell = floor(at), q = abs(fract(at) - 0.5) * vec2(11.0, 13.0);
  float luck = dhash(vec3(cell, 11.0)), soft_ = max(footprint, 0.12);
  vec2 size = vec2(2.2, 2.6) + 2.8 * vec2(dhash(vec3(cell, 12.0)), dhash(vec3(cell, 13.0)));
  float in_ = max(q.x - size.x, q.y - size.y), mend = step(0.72, luck) * asphalt * fade(9.0);
  col *= 1.0 - mend * (0.3 * (1.0 - smoothstep(-soft_, soft_, in_)) + 0.35 * (1.0 - smoothstep(0.12, 0.12 + soft_, abs(in_))));
  // Cracks where the ground has worked loose, and the tracks of wheels down each side.
  col *= 1.0 - 0.6 * smoothstep(0.62, 1.0, broken.a) * smoothstep(0.46, 0.6, wide.b) * mix(0.4, 1.0, asphalt) * (1.0 - open);
  vec2 lane = abs(abs(off - half_ * 0.5) - 1.5);
  float worn = max((1.0 - smoothstep(0.4, 1.3, lane.x)) * road.x * (1.0 - road.y), (1.0 - smoothstep(0.4, 1.3, lane.y)) * road.y * (1.0 - road.x));
  col *= 1.0 - 0.2 * worn * fade(5.0);
  // The kerb: a pale stone, its gutter dark beside it, broken off where another avenue meets it.
  vec2 rim = off - half_;
  vec2 stone = smoothstep(vec2(-soft_), vec2(soft_), rim) * (1.0 - smoothstep(vec2(1.0 - soft_), vec2(1.0 + soft_), rim)) * (1.0 - road.yx);
  vec2 gutter = smoothstep(vec2(-2.4), vec2(0.0), rim) * (1.0 - step(vec2(0.0), rim)) * (1.0 - road.yx);
  float kerb = max(stone.x, stone.y) * (1.0 - open) * fade(4.0), drain = max(gutter.x, gutter.y) * (1.0 - open);
  col = mix(col, vec3(0.42, 0.42, 0.41) * (0.8 + 0.4 * mid.b), 0.8 * kerb);
  col *= 1.0 - 0.45 * drain;
  // Rain stands in the low places, deepest along the gutters.
  float low = 0.5 * wide.b + 0.5 * mid.b - 0.06 * drain;
  wet = (1.0 - smoothstep(uWet.x - 0.035, uWet.x, low)) * asphalt * (1.0 - open) * (1.0 - kerb);
  col *= 1.0 - 0.6 * wet;
  bump = vec3(0.9 * (fine.r - 0.5) + 0.7 * (mid.g - 0.5), 0.0, 0.9 * (fine.g - 0.5) + 0.7 * (mid.r - 0.5)) * (1.0 - wet) * (1.0 - 0.6 * open);
  gloss = uWet.y * wet;
  return col;
}
`;
