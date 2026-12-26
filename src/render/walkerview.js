// The planet's great walker drawn (sim/walkerfight.js): its body and legs as its gait stands them, its guns as they are aimed,
// and what of it burns. Its knees and core, ships of the sim's, are parts of it and drawn by nothing else (warshipview.js onWarship).
import { Vector3 } from 'three';
import { createWalker } from './walker.js';
import { createWreckFire } from './wreckfire.js';

const NEAR = 420;  // nearer than this it is drawn whole
const FIRES = 60;  // tongues and trails of it at once, at the most

/** The walker of `sim` under `group`, lit by the sun at `sun`: `sync(dt, time, quality, eye)` each frame, `eye` the camera's place; `dispose()`. */
export function createWalkerView(sim, group, sun) {
  const it = sim.walker, walker = createWalker(it.id, { side: it.side }), { plan, body } = walker;
  const fire = createWreckFire(group, FIRES, sun), at = new Vector3();
  let near = null;
  group.add(walker.object);
  walker.object.name = 'walker';
  return {
    walker,
    sync(dt, time, quality, eye) {
      const { aim, gait } = it;
      for (let i = 0; i < plan.guns.length; i++) {
        const fit = body.fittings[plan.guns[i].name];
        fit.yaw = aim[i].yaw;
        fit.pitch = aim[i].pitch;
        fit.run = aim[i].run;
      }
      body.pose();
      walker.follow(gait);
      const close = at.set(gait.pos[0], gait.pos[1], gait.pos[2]).distanceTo(eye) < NEAR;
      if (close !== near) walker.near(near = close);
      walker.update(dt);
      fire.sync(walker.fires, time, quality);
    },
    dispose() {
      fire.dispose();
      walker.dispose();
    },
  };
}
