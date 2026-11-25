// The gun mounts the plans declare (see src/sim/pivots.js): the bosses' turrets and batteries, the ringfort's cannons, and
// the ground guns.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { planShip } from '../src/gen/shipplan.js';

const ROLES = ['turret', 'broadside', 'ringfort', 'flak', 'battery', 'beamtower', 'pointdef', 'mortar'];

test("turrets, batteries, the ringfort's cannons and the ground guns each carry pivots whose guns are their barrels' muzzles", () => {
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
        const ends = own.filter((x) => x.elevates).flatMap((x) => (x.mirror ? [x, { ...x, pos: [-x.pos[0], x.pos[1], x.pos[2]] }] : [x]));
        const reach = (x) => Math.max(...x.size) / 2 + p.radius * 0.2; // a cannon's tip, or the far end of a rail
        assert.ok(ends.some((x) => new Vector3(...x.pos).distanceTo(muzzle) < reach(x)), `${at}: gun ${g} at the end of a barrel`);
      }
    });
    for (const x of p.parts) if (x.kind === 'base' || x.kind === 'collar') assert.equal(x.pivot, undefined, `${at}: its ${x.kind} stays on the hull`);
  }
  const fort = planShip(createRng(3), 'ringfort');
  assert.deepEqual(fort.pivots.map((v) => v.up), [[0, 1, 0], [0, -1, 0]], 'the upper cannon yaws about +Y, the lower about -Y');
  const mortar = planShip(createRng(3), 'mortar').pivots[0];
  assert.deepEqual([mortar.face, mortar.yaw, mortar.pitch], [[0, 1, 0], [0, 0], [0, 0]], "the mortar's tube stands up and never turns");
  for (let seed = 0; seed < 10; seed++) {
    const battery = planShip(createRng(seed), 'battery').pivots[0];
    assert.ok(battery.stow >= battery.pitch[0] && battery.stow <= battery.pitch[1], `battery seed ${seed}: its rails stowed at ${battery.stow} inside its limits`);
  }
});

test('planning pivots draws nothing: each seed keeps its design, its radius and the stream after it', () => {
  const before = { // at origin/main d0b17e2: [design, radius, the next draw]
    turret: [['twin', 2.489308811, 0.146202147938], ['twin', 2.610978816, 0.981050967472], ['twin', 2.514118422, 0.537955157459], ['twin', 2.582476877, 0.07492800965], ['twin', 2.48866716, 0.081841019914], ['quad', 2.487905204, 0.623178822221], ['twin', 2.665268569, 0.202162700938], ['twin', 2.790763053, 0.699028705712], ['quad', 2.520265833, 0.695954287192], ['quad', 2.456706443, 0.821671717335]],
    broadside: [['casemate', 3.289308811, 0.146202147938], ['casemate', 3.410978816, 0.981050967472], ['casemate', 3.314118422, 0.537955157459], ['casemate', 3.382476877, 0.07492800965], ['casemate', 3.28866716, 0.081841019914], ['sponson', 3.287905204, 0.623178822221], ['casemate', 3.465268569, 0.202162700938], ['casemate', 3.590763053, 0.699028705712], ['sponson', 3.320265833, 0.695954287192], ['sponson', 3.256706443, 0.821671717335]],
    // the ground guns at origin/main 5cd0197
    flak: [['twin', 7.219303222, 0.467327822931], ['twin', 8.471576451, 0.968377898214], ['twin', 7.806932736, 0.875287947012], ['twin', 7.112392014, 0.763005389832], ['twin', 7.12276153, 0.233997242758], ['quad', 7.934768233, 0.08513720124], ['twin', 7.303244051, 0.542119591031], ['twin', 8.048543059, 0.521445268532], ['quad', 8.043931431, 0.58500910108], ['quad', 8.232507576, 0.723804400535]],
    battery: [['battery', 7.334908041, 0.146202147938], ['battery', 7.79117056, 0.981050967472], ['battery', 7.427944083, 0.537955157459], ['battery', 7.684288289, 0.07492800965], ['battery', 7.332501851, 0.081841019914], ['battery', 7.329644515, 0.623178822221], ['battery', 7.994757132, 0.202162700938], ['battery', 8.465361449, 0.699028705712], ['battery', 7.450996873, 0.695954287192], ['battery', 7.21264916, 0.821671717335]],
    beamtower: [['tower', 8.334908041, 0.146202147938], ['tower', 8.79117056, 0.981050967472], ['tower', 8.427944083, 0.537955157459], ['tower', 8.684288289, 0.07492800965], ['tower', 8.332501851, 0.081841019914], ['tower', 8.329644515, 0.623178822221], ['tower', 8.994757132, 0.202162700938], ['tower', 9.465361449, 0.699028705712], ['tower', 8.450996873, 0.695954287192], ['tower', 8.21264916, 0.821671717335]],
    pointdef: [['pointdef', 5.723272027, 0.146202147938], ['pointdef', 6.02744704, 0.981050967472], ['pointdef', 5.785296055, 0.537955157459], ['pointdef', 5.956192193, 0.07492800965], ['pointdef', 5.721667901, 0.081841019914], ['pointdef', 5.71976301, 0.623178822221], ['pointdef', 6.163171422, 0.202162700938], ['pointdef', 6.476907633, 0.699028705712], ['pointdef', 5.800664582, 0.695954287192], ['pointdef', 5.641766107, 0.821671717335]],
    mortar: [['mortar', 6.834908041, 0.146202147938], ['mortar', 7.29117056, 0.981050967472], ['mortar', 6.927944083, 0.537955157459], ['mortar', 7.184288289, 0.07492800965], ['mortar', 6.832501851, 0.081841019914], ['mortar', 6.829644515, 0.623178822221], ['mortar', 7.494757132, 0.202162700938], ['mortar', 7.965361449, 0.699028705712], ['mortar', 6.950996873, 0.695954287192], ['mortar', 6.71264916, 0.821671717335]],
    ringfort: [['crossed', 56.462021479, 0.467327822931], ['crossed', 64.810509675, 0.968377898214], ['crossed', 60.379551575, 0.875287947012], ['crossed', 55.749280096, 0.763005389832], ['crossed', 55.818410199, 0.233997242758], ['flat', 61.231788222, 0.08513720124], ['crossed', 57.021627009, 0.542119591031], ['crossed', 61.990287057, 0.521445268532], ['flat', 61.959542872, 0.58500910108], ['flat', 63.216717173, 0.723804400535]],
  };
  for (const role of ROLES) for (let seed = 0; seed < 10; seed++) {
    const r = createRng(seed), p = planShip(r, role);
    assert.deepEqual([p.design, +p.radius.toFixed(9), +r.next().toFixed(12)], before[role][seed], `${role} seed ${seed}`);
  }
});
