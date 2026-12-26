// What a passing day costs a frame over one that stands still, waited for on the real GPU: node docs/mockups/cairn-life/price.mjs
import { openLife } from './open.mjs';

const life = await openLife({ size: [1512, 945], ratio: 2 });
const VIEWS = { wide: { eye: [436, 366, 606], look: [2, 230, 46], fov: 37 }, low: { eye: [190, 224, 70], look: [120, 234, -60], fov: 70 } };
try {
  await life.tab.evaluate(() => { life.stage({ level: 0, posts: [], town: false, cliffs: false, birds: false }); life.root.removeFromParent(); });
  for (const [name, view] of Object.entries(VIEWS)) for (const hour of [10, 22]) for (const [way, t] of Object.entries(await life.tab.evaluate(([v, h]) => life.timed({ view: v, hour: h }), [view, hour]))) console.log(name, hour, way, JSON.stringify(t));
} finally { await life.close(); }
