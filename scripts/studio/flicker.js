// How much a film flickers, from its frames' mean lightness (CIE L*, 0 to 100) at `rate` frames a second: the brightest
// frame, the greatest jump from one frame to the next, and the most flashes in any one second. A flash is a rise of 10
// or more and a fall as much, or the other way round; over three a second is unsafe to watch.
export function flicker(light, rate) {
  let jump = 0, from = light[0], way = 0;
  const swings = [];
  light.forEach((v, i) => {
    if (i) jump = Math.max(jump, Math.abs(v - light[i - 1]));
    // A swing is counted once it has gone 10 from where the last one turned.
    if (way !== 1 && v - from >= 10) { swings.push(i); way = 1; from = v; } else if (way !== -1 && from - v >= 10) { swings.push(i); way = -1; from = v; }
    else if ((way === 1 && v > from) || (way === -1 && v < from) || (way === 0 && Math.abs(v - from) >= 10)) from = v;
  });
  const most = Math.max(0, ...swings.map((i) => swings.filter((j) => j >= i && j < i + rate).length));
  return { brightest: Math.max(...light), jump, flashes: Math.floor(most / 2) };
}
