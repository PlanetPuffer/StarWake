// What a Devilfish's attacks look like off its body (docs/superpowers/specs/2026-12-27-devilfish-boss-design.md, §3), from the sim's own
// state (sim/devilfishattacks.js): its burning beams (its tail's, its horns'), the lines that show where they will go, the light
// at the mouths of its wings' guns, that drawn into the eye of its tail, the light under you before it breaches and the bar where it will come through, and its noose, a
// wall of fire. Its guns' bolts are the game's own (effects.js); what is lit on it is devilfishview.js's.
import * as THREE from 'three';
import { EYE, STUDS, placeOf } from '../gen/warships/devilfishrig.js';
import { RAY, gunsOf, hornMuzzle, inWeb, lampPoint, lanceLine, portPoint, shearLine, tipPoint, webOf } from '../sim/devilfishattacks.js';
import { burner } from '../sim/devilfishmind.js';

// What burns is the green of its lamps, pale at its heart; what only warns of it, off its body, is plum.
const FIRE = new THREE.Color(0xb6f258), HOT = new THREE.Color(0xf0ffd0), WARNS = new THREE.Color(0xff5cc0);
const BEAMS = 3 + STUDS.length, GLOWS = 72, SPARKS = 14, ROUND = 96;
const MOUTH = 13;        // how wide a lit gun's glow is
const DRAWN = 0.9;       // a beam is drawn this share of its half-width…
const LIGHTS = 0.08, DIES = 0.12; // …and comes on, and goes, over this long
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ease = (t, a, b) => { const u = clamp01((t - a) / (b - a)); return u * u * (3 - 2 * u); };

const NOISE = `float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }`;
// A burning beam: a round rod as wide as it hits, white at its heart, sparks running out along it.
const ROD_VERTEX = `attribute vec2 aShot; varying vec3 vAt, vFrom, vAlong, vP; varying vec2 vShot; varying float vWidth;
void main() {
  mat4 m = modelViewMatrix * instanceMatrix;
  vec4 mv = m * vec4(position, 1.0);
  vAt = mv.xyz; vFrom = m[3].xyz; vAlong = normalize(m[2].xyz); vWidth = length(m[0].xyz); vShot = aShot;
  vP = vec3(position.xy, position.z * aShot.y);
  gl_Position = projectionMatrix * mv;
}`;
const ROD_FRAGMENT = `uniform float uTime; uniform vec3 uTone; varying vec3 vAt, vFrom, vAlong, vP; varying vec2 vShot; varying float vWidth;
${NOISE}
void main() {
  vec3 across = cross(normalize(vAt), vAlong);
  float off = clamp(abs(dot(vFrom, across)) / max(length(across) * vWidth, 1e-4), 0.0, 1.0), run = vP.z / 22.0 - uTime * 22.0;
  float beat = 0.72 + 0.5 * n(vec2(run, 1.0)), heart = 1.0 - smoothstep(0.1, 0.3 + 0.12 * n(vec2(run * 1.7, 4.0)), off), skin = (1.0 - off) * (1.0 - off);
  vec2 cell = vec2(floor(atan(vP.y, vP.x) * 2.4), floor(run * 1.4));
  float along = fract(run * 1.4), spark = step(0.8, h(cell)) * smoothstep(0.0, 0.2, along) * (1.0 - smoothstep(0.3, 0.9, along)) * (1.0 - smoothstep(0.5, 1.0, off));
  float fade = (1.0 - smoothstep(vShot.y * 0.6, vShot.y, vP.z)) * smoothstep(8.0, 90.0, length(vAt)); // thin by your eye: it passes you, and must not blind you
  gl_FragColor = vec4((uTone * (skin * beat * 0.8 + spark * 1.3) + vec3(1.4, 1.7, 1.0) * heart) * vShot.x * fade, 1.0);
}`;
// A round glow, always facing you.
// A glow, thin where it is so near the eye that it would fill the view.
const GLOW_VERTEX = `attribute vec4 aAt; attribute vec3 aTone; varying vec2 vP; varying vec3 vTone;
void main() { vP = position.xy; vTone = aTone; vec4 mv = modelViewMatrix * vec4(aAt.xyz, 1.0); vTone *= smoothstep(0.3, 1.5, length(mv.xyz) / aAt.w); mv.xy += position.xy * aAt.w; gl_Position = projectionMatrix * mv; }`;
const GLOW_FRAGMENT = `varying vec2 vP; varying vec3 vTone;
void main() { float d = 1.0 - min(1.0, length(vP)); gl_FragColor = vec4(vTone * d * d * (0.35 + 0.65 * d), 1.0); }`;
// Its noose: the line of fire it has drawn so far, standing up from its middle.
const WALL_VERTEX = `uniform vec4 uRing; uniform vec3 uDrawn; varying vec2 vAt; varying float vLong;
void main() {
  float a = uDrawn.x + uDrawn.y * uDrawn.z * position.x;
  vAt = vec2(position.x, position.y); vLong = position.x * uDrawn.z * uRing.x;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(sin(a) * uRing.x, position.y * uRing.y, cos(a) * uRing.x, 1.0);
}`;
const WALL_FRAGMENT = `uniform float uTime, uShow; uniform vec3 uTone; varying vec2 vAt; varying float vLong;
${NOISE}
void main() {
  float up = abs(vAt.y), flame = n(vec2(vLong / 26.0, vAt.y * 1.6 - uTime * 2.4)) * 0.6 + n(vec2(vLong / 8.0, vAt.y * 3.0 - uTime * 4.0)) * 0.4;
  float body = smoothstep(0.25, 0.8, flame) * (1.0 - smoothstep(0.35, 1.0, up)), heart = 1.0 - smoothstep(0.03, 0.14, up);
  float ends = 0.35 + 0.65 * smoothstep(0.0, 0.03, vAt.x);
  gl_FragColor = vec4((uTone * (0.22 * (1.0 - up) + 1.1 * body) + vec3(1.4, 1.7, 0.85) * heart) * ends * uShow, 1.0);
}`;

const _from = new THREE.Vector3(), _to = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _tone = new THREE.Color();
const _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _m = new THREE.Matrix4(), Z = new THREE.Vector3(0, 0, 1);

/** How bright its web burns for one who is in it: they look along it, all of it at once, and must still see what they do. */
const IN_WEB = 0.3;

/** Under `scene`: `sync(sim, time, poseOf, lines)` each frame, between `lines`' begin and end. */
export function createRayLight(scene) {
  const additive = (more) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...more });
  const uTime = { value: 0 };
  const dynamic = (n, of) => new THREE.InstancedBufferAttribute(new Float32Array(n * of), of).setUsage(THREE.DynamicDrawUsage);
  const show = (mesh, name) => { Object.assign(mesh, { name, frustumCulled: false, visible: false }); scene.add(mesh); return mesh; };

  const rod = new THREE.CylinderGeometry(1, 1, 1, 16, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), shot = dynamic(BEAMS, 2);
  rod.setAttribute('aShot', shot);
  const beams = show(new THREE.InstancedMesh(rod, additive({ uniforms: { uTime, uTone: { value: FIRE } }, vertexShader: ROD_VERTEX, fragmentShader: ROD_FRAGMENT }), BEAMS), 'ray beams');

  const card = new THREE.InstancedBufferGeometry(), at = dynamic(GLOWS, 4), tone = dynamic(GLOWS, 3);
  card.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  card.setIndex([0, 1, 2, 0, 2, 3]);
  card.setAttribute('aAt', at);
  card.setAttribute('aTone', tone);
  const glows = show(new THREE.Mesh(card, additive({ vertexShader: GLOW_VERTEX, fragmentShader: GLOW_FRAGMENT })), 'ray glows');

  const strip = new THREE.PlaneGeometry(1, 2, ROUND, 1).translate(0.5, 0, 0);
  const wall = show(new THREE.Mesh(strip, additive({ side: THREE.DoubleSide, uniforms: { uTime, uTone: { value: FIRE }, uShow: { value: 0 }, uRing: { value: new THREE.Vector4(1, 1, 0, 0) }, uDrawn: { value: new THREE.Vector3() } }, vertexShader: WALL_VERTEX, fragmentShader: WALL_FRAGMENT })), 'ray noose');

  let nBeams = 0, nGlows = 0;
  const glow = (p, r, color, k) => {
    if (nGlows >= GLOWS || k <= 0.01) return;
    at.setXYZW(nGlows, p.x, p.y, p.z, r);
    tone.setXYZ(nGlows++, color.r * k, color.g * k, color.b * k);
  };
  /** A rod of its fire, `reach` long, toward `to`. */
  const strand = (from, to, width, k, reach = from.distanceTo(to)) => {
    if (nBeams >= BEAMS) return;
    beams.setMatrixAt(nBeams, _m.compose(from, _q.setFromUnitVectors(Z, _d.copy(to).sub(from).normalize()), _s.set(width, width, reach)));
    shot.setXY(nBeams++, k, reach);
  };
  const burn = (from, to, long, width, k) => {
    if (k <= 0) return;
    strand(from, to, width, k, long ?? undefined);
    glow(from, width * 5, FIRE, 1.1 * k);
    glow(from, width * 2.2, HOT, 1.6 * k);
  };
  /** A thing drawn in to the eye from all round it, as it fills. */
  const gather = (p, k, time, lines) => {
    glow(p, 14 + 26 * k, WARNS, 0.9 * k);
    glow(p, 6 + 8 * k, HOT, 1.6 * k);
    for (let i = 0; i < SPARKS; i++) {
      const u = (time * 1.7 + i / SPARKS) % 1, y = 1 - (2 * (i + 0.5)) / SPARKS, r = Math.sqrt(1 - y * y), a = i * 2.4;
      _d.set(Math.cos(a) * r, y, Math.sin(a) * r);
      lines.add(_a.copy(p).addScaledVector(_d, 44 * (1 - u)), _b.copy(p).addScaledVector(_d, 51 * (1 - u)), _tone.copy(WARNS).multiplyScalar(1.2 * k * u), 0.45);
    }
  };
  const aim = (from, to, lines, k) => lines.add(from, to, _tone.copy(WARNS).multiplyScalar(k), 0.45);

  /** The lamps down the inside of its horns: lit pair by pair from the root as they open, and as they shut joined across the gap, one pair after another, into a web. */
  const weave = (boss, it, you, lines) => {
    const { act } = boss.ai, tells = act?.what === 'horns' && act.mode === 'tell', web = webOf(boss), n = STUDS.length, dim = web && !boss.ai.caught && inWeb(it, you) ? IN_WEB : 1;
    if (!tells && !web) return;
    for (let i = 0; i < n; i++) {
      const joined = web && i < web.lit, k = tells ? ease(act.t, (0.6 * RAY.horns.tell * i) / n, (0.6 * RAY.horns.tell * i) / n + 0.25) : dim * web.k;
      for (let s = 1; s >= -1; s -= 2) {
        if (s > 0 ? boss.ai.lost.hornR : boss.ai.lost.hornL) continue;
        glow(lampPoint(it, s, i, _from), joined ? 7 : 9 + 5 * k, FIRE, (joined ? 0.5 : 1.2) * k);
        glow(_from, 4, HOT, (joined ? 0.8 : 1.4) * k);
      }
      if (!joined || k < 0.02) continue;
      strand(lampPoint(it, 1, i, _from), lampPoint(it, -1, i, _to), 1.6, 0.4 * k);
      if (i + 1 >= web.lit) continue;
      _tone.copy(FIRE).multiplyScalar(0.8 * k);
      lines.add(_from, lampPoint(it, -1, i + 1, _a), _tone, 0.7, 30);
      lines.add(_to, lampPoint(it, 1, i + 1, _a), _tone, 0.7, 30);
    }
  };

  return {
    sync(sim, time, poseOf, lines) {
      nBeams = nGlows = 0;
      wall.visible = false;
      uTime.value = time % 1000;
      const boss = sim.boss?.role === 'devilfish' && sim.boss.alive ? sim.boss : null;
      if (boss) this.draw(boss, time, poseOf(boss), poseOf, lines, poseOf(sim.player).position);
      beams.count = nBeams;
      card.instanceCount = nGlows;
      beams.visible = nBeams > 0;
      glows.visible = nGlows > 0;
      if (nBeams > 0) beams.instanceMatrix.needsUpdate = shot.needsUpdate = true;
      if (nGlows > 0) at.needsUpdate = tone.needsUpdate = true;
    },
    draw(boss, time, pose, poseOf, lines, you) {
      const { act, noose, lit } = boss.ai, it = { ai: boss.ai, flight: pose }; // it as it is drawn, between the sim's steps
      if (noose) {
        const u = wall.material.uniforms, spec = RAY.noose;
        wall.visible = true;
        wall.position.copy(noose.at);
        u.uRing.value.set(noose.radius, spec.high * 1.35, 0, 0);
        u.uDrawn.value.set(noose.from, noose.side, noose.swept);
        u.uShow.value = (noose.shut === null ? 1 : 1 + 0.5 * clamp01(noose.shut / spec.tight)) * (1 - clamp01((noose.dies ?? 0) / spec.dies)); // broken off, it dies
      }
      for (let s = 1; s >= -1; s -= 2) for (let i = gunsOf(boss, s) - 1; i >= 0; i--) { // each of its guns as it lights: which, and in what order, is read from far off
        const k = lit.ports[s > 0 ? i : i + 7];
        if (k < 0.02) continue;
        portPoint(it, s, i, _from);
        glow(_from, MOUTH * (0.7 + 0.6 * k), FIRE, 1.1 * k);
        glow(_from, 0.4 * MOUTH, HOT, 1.6 * k);
      }
      weave(boss, it, you, lines);
      if (!act || act.mode === 'set') return;
      const spec = RAY[act.what], doing = act.mode === 'do', { t } = act, telling = doing ? 1 : ease(t, 0, 0.8 * spec.tell);
      switch (act.what) {
        case 'lance': {
          if (!act.place) break;
          lanceLine(it, act, _from, _to);
          if (!doing) {
            gather(_from, telling, time, lines);
            _d.copy(_to).sub(_from).normalize(); // drawn to whom it is on, and no farther: past them it runs into your eye
            aim(_from, _to.copy(_from).addScaledVector(_d, Math.max(0, _a.copy(poseOf(act.who).position).sub(_from).dot(_d))), lines, t < spec.fix ? 0.4 : 1.2);
          } else burn(_from, _to, act.stops?.[0], DRAWN * spec.width, ease(t, 0, LIGHTS) * (1 - ease(t, (act.sweeps ? spec.sweeps : spec.does) - DIES, act.sweeps ? spec.sweeps : spec.does)));
          break;
        }
        case 'whip':
          placeOf('head', EYE, boss.ai.body, _from).applyQuaternion(pose.quaternion).add(pose.position);
          gather(_from, doing ? 0.8 * (1 - ease(t, spec.does - 0.2, spec.does)) : telling, time, lines);
          break;
        case 'shears':
          for (let s = 1; s >= -1; s -= 2) {
            if (s > 0 ? boss.ai.lost.hornR : boss.ai.lost.hornL) continue;
            if (!doing) {
              glow(hornMuzzle(it, s, _from), 16, WARNS, telling);
              if (!act.ghost) continue;
              shearLine(it, act, s, _from, _to);
              aim(_from, _to, lines, ease(t, spec.fix, spec.fix + 0.3));
            } else {
              shearLine(it, act, s, _from, _to);
              burn(_from, _to, act.stops?.[s], DRAWN * spec.width, ease(t, 0, LIGHTS) * (1 - ease(t, spec.does - DIES, spec.does)));
            }
          }
          break;
        case 'breach': {
          if (doing && t > spec.rises) break;
          if (!doing) { // on your belly still, however you lie and wherever you go
            const { position, quaternion } = poseOf(act.who);
            _a.set(0, -7, 0).applyQuaternion(quaternion).add(position);
            glow(_a, 9 + 5 * telling, WARNS, 0.8 * telling);
            break;
          }
          const half = boss.ai.lost.hornR && boss.ai.lost.hornL ? spec.bare : spec.half, k = 0.6 + 0.4 * Math.sin(time * 26);
          _from.copy(act.place).addScaledVector(act.bar, -half);
          _to.copy(act.place).addScaledVector(act.bar, half);
          lines.add(_from, _to, _tone.copy(WARNS).multiplyScalar(0.4 + 0.2 * k), 1.6, 60); // (you are upon it: any brighter and it is all you see)
          lines.add(_from, _to, _tone.copy(HOT).multiplyScalar(0.7 + 0.3 * k), 0.5, 60);
          break;
        }
        case 'noose': {
          const s = burner(boss);
          tipPoint(it, s, _from);
          glow(_from, 30, FIRE, telling);
          glow(_from, 11, HOT, 1.3 * telling);
          if (noose?.dies === null) { // its fire runs from its wing tip to the line it leaves
            const a = noose.from + noose.side * noose.swept;
            _to.set(Math.sin(a) * noose.radius, 0, Math.cos(a) * noose.radius).add(noose.at);
            lines.add(_from, _to, _tone.copy(FIRE).multiplyScalar(1.4), 1.2);
          }
          break;
        }
        default:
      }
    },
    dispose() {
      for (const m of [beams, glows, wall]) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); }
      beams.dispose();
    },
  };
}
