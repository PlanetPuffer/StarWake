// The film's way: through the space, then down to the shore. Everything is of the time alone.
import * as THREE from 'three';

/** [t, x, y, z] each. In by the navy ship and its cutters, across to the crane and its hauler, through the red ship's rings, down. */
const SPACE = [[-1, 60, 46, 1060], [0, 34, 42, 900], [2.4, -70, 58, 560], [4.6, -186, 74, 250], [6.6, -150, 66, -20], [8.6, -4, 50, -270], [10.4, 118, 30, -500], [12.2, 86, 24, -720], [13.6, 52, 14, -905], [14.6, 50, 10, -1041], [15.6, 95, 24, -1174], [16.6, 141, 36, -1312], [17.6, 184, 50, -1451], [18.6, 176, 50, -1600], [19.7, 120, -10, -1770], [20.9, 70, -170, -1980], [22, 40, -400, -2230], [23, 30, -640, -2480]];
/** In over the row of hulls, through the open one, out by its broken side to the sun over the sea, and round to see the row in its light. */
const SHORE = [[-1, 575, 520, 2230], [0, 540, 455, 2000], [1.6, 500, 330, 1700], [3.4, 452, 170, 1420], [5, 412, 74, 1160], [6.6, 398, 50, 900], [8.1, 398, 56, 680], [9.2, 318, 76, 520], [10.2, 164, 82, 400], [11.3, 48, 80, 285], [12.8, 36, 82, 120], [14.2, 38, 88, -20], [15.2, 74, 90, -108], [16.2, 184, 82, -172], [17.2, 360, 62, -250], [18.4, 560, 50, -360], [19.6, 770, 48, -480], [20.7, 905, 66, -480], [21.8, 950, 96, -350], [22.9, 890, 125, -190], [24.2, 760, 150, -40], [25.6, 600, 170, 90], [27.2, 430, 190, 200]];
const spline = (WAY, k) => (t) => { let i = 1; while (i < WAY.length - 3 && WAY[i + 1][0] < t) i++; const [p0, p1, p2, p3] = [WAY[i - 1], WAY[i], WAY[i + 1], WAY[i + 2]], h = p2[0] - p1[0], u = (t - p1[0]) / h, m1 = ((p2[k] - p0[k]) / (p2[0] - p0[0])) * h, m2 = ((p3[k] - p1[k]) / (p3[0] - p1[0])) * h, a = u * u, b = a * u; return (2 * b - 3 * a + 1) * p1[k] + (b - 2 * a + u) * m1 + (-2 * b + 3 * a) * p2[k] + (b - a) * m2; };
const path = (WAY) => { const f = [1, 2, 3].map((k) => spline(WAY, k)); return (t) => new THREE.Vector3(...f.map((g) => g(t))); };
export const inSpace = path(SPACE), onShore = path(SHORE);
