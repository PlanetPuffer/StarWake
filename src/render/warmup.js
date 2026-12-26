// A view made ready behind another's picture: what its sector draws with compiled and handed to the GPU a little at a
// time, so that nothing is left to hold up the first frame it is seen in (see jump.js). A program's first draw cannot be
// split (the GPU's own compiler may take 70 ms over a heavy one): those come last, for when nothing on screen moves.

/** What a step yields when there is nothing more to do in this frame. */
export const WAIT = 'wait';
/** What it yields when all that is left is what comes last. */
export const READY = 'ready';
const AT_ONCE = 6; // how many parts a warming draw takes: a draw has a cost of its own

/** What `scene` holds in pieces of a like size: its groups' children, a big group's (the actors') each on its own, without the lights. */
export function partsOf(scene) {
  const parts = [];
  const split = (object, depth) => {
    for (const child of object.children) {
      if (child.isLight) continue;
      if (depth > 0 && child.isGroup) split(child, depth - 1);
      else parts.push(child);
    }
  };
  split(scene, 2);
  return parts;
}

/** Whether `object` is drawn: nothing it is in is hidden. */
function shows(object) {
  for (let o = object; o; o = o.parent) if (!o.visible) return false;
  return true;
}

/** Run `draw` with nothing that shows in `parts` left out for being out of the camera's sight. */
export function unculled(parts, draw) {
  const culled = [];
  for (const part of parts) part.traverseVisible((o) => { if (o.frustumCulled) culled.push(o); });
  for (const o of culled) o.frustumCulled = false;
  draw();
  for (const o of culled) o.frustumCulled = true;
}

/**
 * Whether the GPU has the programs of `programs()` ready: call `sent()` after sending it any, and ask `now()` once a
 * frame. The programs themselves are not asked until `gl` has taken in all it was sent: before then the question waits
 * for the answer.
 */
export function createReadiness(gl, programs) {
  let fresh = false, fence = null; // whether anything was sent since the last fence, and that fence
  return {
    sent() { fresh = true; },
    now() {
      if (fresh) {
        gl.deleteSync(fence);
        fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        fresh = false;
        return false;
      }
      if (fence && gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED) return false;
      gl.deleteSync(fence);
      fence = null;
      return programs().every((p) => p.isReady());
    },
  };
}

/**
 * `view`, just built (see buildView), made ready in steps: a generator to run between another view's frames, that yields
 * WAIT while the GPU is still at work on its programs, and READY before what has to come last: the first draws of any it has
 * never drawn with. `next(true)` waits no more.
 */
export function* warmUp(gfx, view) {
  yield* view.settle();
  const { scene } = view, parts = partsOf(scene);
  for (const part of parts) {
    gfx.compile(scene, part);
    yield;
  }
  while (!gfx.compiled() && !(yield WAIT));
  const shown = parts.filter(shows), untried = shown.filter((part) => !gfx.tried(part));
  const draw = (some) => {
    for (const part of shown) part.visible = some.includes(part);
    gfx.warm(scene, some);
    for (const part of shown) part.visible = true; // before anything else can look at them
  };
  const known = shown.filter((part) => !untried.includes(part));
  for (let i = 0; i < known.length; i += AT_ONCE) {
    draw(known.slice(i, i + AT_ONCE));
    yield;
  }
  while (!(yield READY));
  gfx.compile(scene, gfx.camera); // what rides it joins this scene as it is seen: until now the other view drew with it, and would have waited for a new program of its
  if (untried.length) draw(untried);
}
