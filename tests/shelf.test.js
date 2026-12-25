// The parts shelf (gen/shipkit/shelf.js): every part on it passes the drawing check, at rest and through its travel.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MODELS } from '../scripts/studio/shelf.js';
import { checkModel, report } from '../scripts/studio/check.js';

for (const model of MODELS) {
  test(`the shelf's ${model.name} is drawn without a mistake`, () => {
    const r = checkModel(model);
    assert.deepEqual(r.findings, [], report(r));
  });
}
