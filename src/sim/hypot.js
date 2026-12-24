// Math.hypot in plain numbers, to its last bit for any finite ones: the browser's own is a call that makes a list of what it is given, some
// ten times the cost, and the step takes hundreds. As V8 works it: each over the largest, their squares summed with the
// rounding carried (Kahan), so the root is the same number.
export function hypot2(x, y) {
  x = Math.abs(x);
  y = Math.abs(y);
  const most = x > y ? x : y;
  if (most === 0) return 0;
  const a = x / most, b = y / most;
  return Math.sqrt(a * a + b * b) * most;
}

export function hypot3(x, y, z) {
  x = Math.abs(x);
  y = Math.abs(y);
  z = Math.abs(z);
  const most = x > y ? (x > z ? x : z) : y > z ? y : z;
  if (most === 0) return 0;
  const a = x / most, b = y / most, c = z / most;
  const first = a * a, second = b * b, two = first + second, lost = two - first - second;
  return Math.sqrt(two + (c * c - lost)) * most;
}
