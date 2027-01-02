// A view made ready behind another's picture: what its sector draws with compiled and handed to the GPU a little at a
// time, so that nothing is left to hold up the first frame it is seen in (see jump.js). A program's first draw cannot be
// split (the GPU's own compiler may take 70 ms over a heavy one): those come last, for when nothing on screen moves.

/** What a step yields when there is nothing more to do in this frame: the GPU has not finished, or has been given enough for one. */
export const WAIT = 'wait';
/** What it yields when all that is left is what comes last. */
export const READY = 'ready';
/** The new programs the GPU is sent in one frame. Its process takes some 2 ms over each, which no clock here sees, and draws nothing meanwhile. */
export const AT_A_TIME = 2;
/** …and where nothing on screen is seen to stop, as under the clouds of a planet's air: as many as still leave the frame on time. */
export const UNSEEN_AT_A_TIME = 9;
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
 * for the answer. A fence of a context since lost is no fence any more, and never signals: what is asked after it is
 * asked of the new one.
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
      if (gl.isSync(fence) && gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED) return false;
      gl.deleteSync(fence);
      fence = null;
      return programs().every((p) => p.isReady());
    },
  };
}

/** The programs asked for so far waited for, and then met one by one (see gfx.meet). */
function* readied(gfx) {
  while (!gfx.compiled() && !(yield WAIT));
  while (gfx.meet()) yield;
}

/**
 * `view`, just built (see buildView), made ready in steps: a generator to run between another view's frames, that yields
 * WAIT while the GPU is still at work on its programs, and READY before what has to come last: the first draws of any it has
 * never drawn with. `next(true)` waits no more, and takes it past READY: from there on too it goes in steps, for where nothing is
 * seen to stop for longer than a frame. `atATime`: the new programs sent in a frame.
 */
export function* warmUp(gfx, view, atATime = AT_A_TIME) {
  yield* view.settle();
  yield* warmed(gfx, view.scene, partsOf(view.scene), atATime);
}

/** What waits unseen in `scene` (`userData.waits`: made for what is still to come) made ready as warmUp does, in steps, while the rest of it is on screen. */
export function* warmWaiting(gfx, scene) {
  const inWait = (o) => { for (; o; o = o.parent) if (o.userData.waits) return true; return false; };
  yield* warmed(gfx, scene, partsOf(scene).filter(inWait));
}

/** `parts` of `scene` (partsOf) made ready: warmUp's steps. What waits unseen is drawn with the rest, and is unseen again after. */
function* warmed(gfx, scene, parts, atATime = AT_A_TIME) {
  let sent = 0;
  for (const part of parts) {
    sent += gfx.compile(scene, part);
    yield sent >= atATime ? WAIT : undefined;
    if (sent >= atATime) sent = 0;
  }
  yield* readied(gfx);
  const unseen = () => { const out = []; scene.traverse((o) => { if (o.userData.waits && !o.visible) out.push(o); }); return out; };
  const show = (some, on) => { for (const o of some) o.visible = on; };
  const waits = unseen();
  show(waits, true);
  const all = partsOf(scene).filter(shows), shown = parts.filter(shows), untried = shown.filter((part) => !gfx.tried(part));
  show(waits, false);
  // The game goes on between these draws: each shows only what still waits, and leaves all as it found it, before anything else can look.
  const draw = (some) => {
    const waits = unseen();
    show(waits, true);
    const was = all.map((part) => part.visible);
    for (const part of all) part.visible &&= some.includes(part);
    gfx.warm(scene, some);
    all.forEach((part, i) => { part.visible = was[i]; });
    show(waits, false);
  };
  const known = shown.filter((part) => !untried.includes(part));
  for (let i = 0; i < known.length; i += AT_ONCE) {
    draw(known.slice(i, i + AT_ONCE));
    yield;
  }
  while (!(yield READY));
  gfx.compile(scene, gfx.camera); // what rides it joins this scene as it is seen: until now the other view drew with it, and would have waited for a new program of its
  yield* readied(gfx);
  for (const part of untried) {
    draw([part]);
    yield;
  }
}

/**
 * Take `steps` (warmUp's, or what ends in them) on for up to `ms`; what comes last too, at the same pace, unless that has to
 * wait (`last` false) until nothing on screen moves; in a `hurry`, to the end now.
 */
export function workOn(steps, ms, { hurry = false, last = true } = {}) {
  const until = performance.now() + ms;
  let go = hurry; // on past what it waits for
  for (;;) {
    const step = steps.next(go);
    if (step.done) return step;
    go = hurry || (step.value === READY && last);
    if (!go && (step.value === READY || step.value === WAIT || performance.now() >= until)) return step;
  }
}
