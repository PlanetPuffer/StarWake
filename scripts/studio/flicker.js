// How much a film flickers, from its frames' mean lightness (CIE L*, 0 to 100) at `rate` frames a second. Each frame is
// given in parts (the same ones every frame), so a flash in a corner of the screen is not averaged away: the brightest
// part, the greatest jump of a part from one frame to the next, and the most flashes a part makes in any one second. A
// flash is a rise of 10 or more and a fall as much, or the other way round; over three a second is unsafe to watch.
export function flicker(frames, rate) {
  const parts = frames[0].map((_, p) => oneFlicker(frames.map((f) => f[p]), rate));
  return Object.fromEntries(['brightest', 'jump', 'flashes'].map((key) => [key, Math.max(...parts.map((p) => p[key]))]));
}

function oneFlicker(light, rate) {
  // A swing is counted once it has gone 10 from the lowest (or highest) since the last one turned.
  let jump = 0, low = light[0], high = light[0], way = 0;
  const swings = [];
  light.forEach((v, i) => {
    if (i) jump = Math.max(jump, Math.abs(v - light[i - 1]));
    low = Math.min(low, v);
    high = Math.max(high, v);
    if (way !== 1 && v - low >= 10) { swings.push(i); way = 1; high = v; } else if (way !== -1 && high - v >= 10) { swings.push(i); way = -1; low = v; }
  });
  const most = Math.max(0, ...swings.map((i) => swings.filter((j) => j >= i && j < i + rate).length));
  return { brightest: Math.max(...light), jump, flashes: Math.floor(most / 2) };
}
