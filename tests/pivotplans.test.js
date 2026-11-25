// The gun mounts the plans declare (see src/sim/pivots.js): the bosses' turrets and batteries, the ringfort's cannons.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { planShip } from '../src/gen/shipplan.js';

const ROLES = ['turret', 'broadside', 'ringfort'];

test("turrets, batteries and the ringfort's cannons each carry pivots whose guns are their barrels' muzzles", () => {
  for (const role of ROLES) for (let seed = 0; seed < 30; seed++) {
    const p = planShip(createRng(seed), role), at = `${role} seed ${seed}`;
    assert.ok(p.pivots?.length > 0, at);
    const carried = p.pivots.flatMap((v) => v.guns).sort((a, b) => a - b);
    assert.deepEqual(carried, p.guns.map((_, k) => k), `${at}: every gun on exactly one pivot`);
    for (const x of p.parts) if (x.elevates) assert.ok(Number.isInteger(x.pivot), `${at}: its ${x.kind} elevates on a pivot`);
    p.pivots.forEach((v, k) => {
      const own = p.parts.filter((x) => x.pivot === k);
      assert.ok(own.some((x) => x.elevates) && own.some((x) => !x.elevates), `${at}: pivot ${k} turns a body and elevates barrels`);
      for (const x of own) assert.ok(new Vector3(...x.pos).distanceTo(new Vector3(...v.at)) < p.radius * 1.5, `${at}: its ${x.kind} about its pivot`);
      for (const g of v.guns) {
        const muzzle = new Vector3(...p.guns[g]);
        const ends = own.filter((x) => x.elevates).flatMap((x) => (x.mirror ? [x.pos, [-x.pos[0], x.pos[1], x.pos[2]]] : [x.pos]));
        assert.ok(ends.some((e) => new Vector3(...e).distanceTo(muzzle) < p.radius * 0.2), `${at}: gun ${g} at the end of a barrel`);
      }
    });
    for (const x of p.parts) if (x.kind === 'base' || x.kind === 'collar') assert.equal(x.pivot, undefined, `${at}: its ${x.kind} stays on the hull`);
  }
  const fort = planShip(createRng(3), 'ringfort');
  assert.deepEqual(fort.pivots.map((v) => v.up), [[0, 1, 0], [0, -1, 0]], 'the upper cannon yaws about +Y, the lower about -Y');
});

test('planning pivots draws nothing: each seed keeps its design, its radius and the stream after it', () => {
  const before = { // at origin/main d0b17e2: [design, radius, the next draw]
    turret: [['twin', 2.489308811, 0.146202147938], ['twin', 2.610978816, 0.981050967472], ['twin', 2.514118422, 0.537955157459], ['twin', 2.582476877, 0.07492800965], ['twin', 2.48866716, 0.081841019914], ['quad', 2.487905204, 0.623178822221], ['twin', 2.665268569, 0.202162700938], ['twin', 2.790763053, 0.699028705712], ['quad', 2.520265833, 0.695954287192], ['quad', 2.456706443, 0.821671717335]],
    broadside: [['casemate', 3.289308811, 0.146202147938], ['casemate', 3.410978816, 0.981050967472], ['casemate', 3.314118422, 0.537955157459], ['casemate', 3.382476877, 0.07492800965], ['casemate', 3.28866716, 0.081841019914], ['sponson', 3.287905204, 0.623178822221], ['casemate', 3.465268569, 0.202162700938], ['casemate', 3.590763053, 0.699028705712], ['sponson', 3.320265833, 0.695954287192], ['sponson', 3.256706443, 0.821671717335]],
    ringfort: [['crossed', 56.462021479, 0.467327822931], ['crossed', 64.810509675, 0.968377898214], ['crossed', 60.379551575, 0.875287947012], ['crossed', 55.749280096, 0.763005389832], ['crossed', 55.818410199, 0.233997242758], ['flat', 61.231788222, 0.08513720124], ['crossed', 57.021627009, 0.542119591031], ['crossed', 61.990287057, 0.521445268532], ['flat', 61.959542872, 0.58500910108], ['flat', 63.216717173, 0.723804400535]],
  };
  for (const role of ROLES) for (let seed = 0; seed < 10; seed++) {
    const r = createRng(seed), p = planShip(r, role);
    assert.deepEqual([p.design, +p.radius.toFixed(9), +r.next().toFixed(12)], before[role][seed], `${role} seed ${seed}`);
  }
});
