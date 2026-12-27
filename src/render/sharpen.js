// Drawn with fewer pixels than the display has, the picture is stretched over them by the browser, which softens it a little:
// each pixel is set off from the four beside it by as much. High's output does it (highframe.js) and Low's copy (lowframe.js).

const SHARP = 0.2; // as much of what a point of the window shows stands out as with 2 pixels to a point (tests/tools/lookpairs.mjs), or a little less

/** How much each pixel is set off, where `stretch` of the display's pixels each way go to one drawn: all of SHARP from 2 for 1.75. */
export const sharpness = (stretch) => SHARP * Math.max(0, Math.min(1, (stretch - 1) * 7));

// Of a pixel `c` and the four beside it, all as the screen shows them: never past the darkest and the lightest of the five,
// so no light gets a ring and no edge a rim.
export const SHARPENED = /* glsl */ `
vec3 sharpened(vec3 c, vec3 n, vec3 s, vec3 e, vec3 w, float amount) {
  vec3 least = min(c, min(min(n, s), min(e, w))), most = max(c, max(max(n, s), max(e, w)));
  return clamp(c + amount * (4.0 * c - n - s - e - w), least, most);
}`;
