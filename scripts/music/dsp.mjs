// What every instrument of the sample is made with: chance, filters, a fast Fourier transform and convolution.
export const RATE = 48000;
export const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
export const db = (d) => 10 ** (d / 20);
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

/** Chance from a `seed`: `()` in 0..1, `.noise()` in -1..1, `.normal()` a bell curve held to 2.5. */
export function chance(seed) {
  let s = (Math.imul(seed + 1, 2654435761) ^ 0x9e3779b9) >>> 0 || 1;
  const next = () => {
    s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 8; i++) next();
  next.noise = () => next() * 2 - 1;
  next.normal = () => clamp(Math.sqrt(-2 * Math.log(next() + 1e-12)) * Math.cos(2 * Math.PI * next()), -2.5, 2.5);
  return next;
}

/** A second order filter (the usual cookbook ones): call it with each sample. */
export function biquad(type, f, q = 0.707, gain = 0) {
  const w = 2 * Math.PI * Math.min(f, RATE * 0.47) / RATE, c = Math.cos(w), al = Math.sin(w) / (2 * q), A = 10 ** (gain / 40);
  let b0, b1, b2, a0 = 1 + al, a1 = -2 * c, a2 = 1 - al;
  if (type === 'low') [b0, b1, b2] = [(1 - c) / 2, 1 - c, (1 - c) / 2];
  else if (type === 'high') [b0, b1, b2] = [(1 + c) / 2, -1 - c, (1 + c) / 2];
  else if (type === 'band') [b0, b1, b2] = [al, 0, -al];
  else if (type === 'peak') [b0, b1, b2, a0, a1, a2] = [1 + al * A, -2 * c, 1 - al * A, 1 + al / A, -2 * c, 1 - al / A];
  else if (type === 'shelfHigh' || type === 'shelfLow') {
    const k = 2 * Math.sqrt(A) * al, s = type === 'shelfHigh' ? 1 : -1;
    [b0, b1, b2] = [A * (A + 1 + s * (A - 1) * c + k), -2 * s * A * (A - 1 + s * (A + 1) * c), A * (A + 1 + s * (A - 1) * c - k)];
    [a0, a1, a2] = [A + 1 - s * (A - 1) * c + k, 2 * s * (A - 1 - s * (A + 1) * c), A + 1 - s * (A - 1) * c - k];
  } else throw new Error(`no filter ${type}`);
  b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
  let z1 = 0, z2 = 0;
  return (x) => {
    const y = b0 * x + z1;
    z1 = b1 * x - a1 * y + z2 + 1e-20;
    z2 = b2 * x - a2 * y;
    return y;
  };
}
/** `buf` through `filters`, in place. */
export function through(buf, ...filters) {
  for (const f of filters) for (let i = 0; i < buf.length; i++) buf[i] = f(buf[i]);
  return buf;
}

const tables = new Map();
function table(n) {
  if (!tables.has(n)) {
    const cos = new Float64Array(n / 2), sin = new Float64Array(n / 2);
    for (let i = 0; i < n / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / n); sin[i] = Math.sin(2 * Math.PI * i / n); }
    tables.set(n, { cos, sin });
  }
  return tables.get(n);
}
/** The transform of `re`, `im` in place (a power of two long); `back` the other way, scaled. */
export function fft(re, im, back = false) {
  const n = re.length, { cos, sin } = table(n);
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1, step = n / len;
    for (let i = 0; i < n; i += len) for (let j = 0, k = 0; j < half; j++, k += step) {
      const wr = cos[k], wi = back ? sin[k] : -sin[k], a = i + j, b = a + half;
      const xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr;
      re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
    }
  }
  if (back) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}
/** One sound through a pair of answers of a room, `[left, right]`, added to `out` (the same pair of ears). */
export function convolve(buf, [hl, hr], out, gain = 1) {
  let n = 1;
  while (n < hl.length * 4) n <<= 1;
  const hop = n - hl.length, Hr = new Float64Array(n), Hi = new Float64Array(n), re = new Float64Array(n), im = new Float64Array(n);
  Hr.set(hl); Hi.set(hr);
  fft(Hr, Hi);
  for (let at = 0; at < buf.length; at += hop) {
    re.fill(0); im.fill(0);
    let any = false;
    for (let i = 0; i < hop && at + i < buf.length; i++) if ((re[i] = buf[at + i]) !== 0) any = true;
    if (!any) continue;
    fft(re, im);
    for (let i = 0; i < n; i++) { const a = re[i], b = im[i]; re[i] = a * Hr[i] - b * Hi[i]; im[i] = a * Hi[i] + b * Hr[i]; }
    fft(re, im, true);
    for (let i = 0; i < n && at + i < out[0].length; i++) { out[0][at + i] += re[i] * gain; out[1][at + i] += im[i] * gain; }
  }
}
/** `buf` through the answer `h` of a body, a new sound as long. */
export function bodied(buf, h) {
  const out = [new Float32Array(buf.length), new Float32Array(buf.length)];
  convolve(buf, [h, new Float32Array(h.length)], out);
  return out[0];
}
