// Your ship's hardware: the hull keeps today's look and size, and each equipped item adds its own part.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRng } from '../src/core/rng.js';
import { designsOf, planShip } from '../src/gen/shipplan.js';
import { DEFAULT_LOADOUT } from '../src/sim/loadout.js';
import { armedLoadout, startingProgress } from '../src/sim/progress.js';

const SHIPS = ['wayfarer', 'interceptor', 'gunship'];

/** A plan's fingerprint: its parts in any order, its engines, guns and radius. */
const hash = (p) => createHash('sha256').update(JSON.stringify({
  parts: p.parts.map((x) => JSON.stringify(x)).sort(), engines: p.engines, guns: p.guns, radius: p.radius,
})).digest('hex').slice(0, 16);

// Each ship's plan for seeds 0-39 as it was before hardpoints (fingerprints taken from that build).
const TODAY = {
  wayfarer: [
    '47dcee7abb5673ef', 'faf35ec2e711117c', '86fdb67114bd74e0', '3682930cd7f3f0e3', '4406a7a089aa3731',
    'c9d0ebb6256b01b7', '634fa447f462bd5a', 'c43582c09df1b64a', '0cc146c87a8cf7bc', '29300e6e150c086e',
    '3c0c85c6ce3c5904', '02d87b920fc3e7e5', '4562ef6ec59bec7b', 'c281fad13445eb41', 'd9ce605eafb8288b',
    '46831d9ee1fcf708', 'ab4b102da41ca599', '9e7bc988846caf41', '5cd78ccfc0e56fee', '9d754efa20a51778',
    '3b74bbb5052bd767', 'd0e9de7179f5d7e1', 'c57e49b7c4ca9f66', 'd8bf62f0709d55bf', '09f05ecebaec33f5',
    'd658b6be3c182d3e', 'ee37663a76a15d61', '1f3a1a9e320357cb', 'd2a994b7c24cb81b', 'd71e643f78be6fb5',
    'b0dd422a14a80cdb', 'ec7fe70eb1c91b00', 'aa589131403a3db0', '87cb8b52065385fc', '3b2570b4b200ac14',
    '7faf669ae54b04f7', '929704f68dca114a', '272f3dc121171779', '21020c9c06e041b4', '78b7830848c4e601',
  ],
  interceptor: [
    '314eaf0a62be93c1', 'd418c480154fcd59', '390263430b111e1d', '7e76452ead0546b0', '2e69b7ece86c0a6b',
    '57d773c97c8d58e7', '6974b7d3ffc20525', '96efbd2042e6e2fc', '7ced60069178929f', 'eb84841a2bdd0f0c',
    '868ab7a07162b283', '12b46399482de1cb', '23dbe3ac3d8e1fb2', '17e82e5190c336b1', 'c5f7007bf76df455',
    '414b3f88912c3141', '71ea55ec8e8d5559', '4874d39070a0d36f', '60008f3bae535d7a', '821d48d3f632a925',
    '8b2a8ba7a3e37b29', '462764009f32ff4a', '2e44f3d7d09126a2', '5ebe0a6b576674e4', 'e560c94bfe43a2db',
    '9e91a412c50c54e7', '293dc7c78e994f32', '949bde5d894bf1bf', '6d3ed6b495a724aa', 'c828e4b9e9d76b25',
    '41f6ea9be912df1d', '034a0b3d673fa0b0', 'cf0fc3b9e39a2929', '8bdea220cef254af', '2857a0c44379c69e',
    '6a52b5871f744b0e', '21ee940902aa3b06', '58752bf6363ab3ee', '353f1b18c2afff1f', '19147616198195e7',
  ],
  gunship: [
    '91d21a96927ebd99', '541b6ab5b26e63b3', '720d152ede150c00', '631c1443aac4b88d', 'fab5b11d77967290',
    '1f31580806df3a13', '0af93767796a1834', 'e9bcf735e5ca271f', 'd629878d07a14cb6', '178ed262962ea5ad',
    'cae19f6271aff4c8', '90997af148124854', '235c1ab163d5080e', '08e2749131e9b5f7', 'b5331d806bada8ab',
    '4b6588df118ffa57', 'eefda67704f6e555', '2697f8689f929dff', '75e255a23e3794f4', 'c98a5fc815b251c9',
    'ac75d654d108bded', '74d5c89b1cb43473', 'ad004935e598210c', '5832f3ca6b75b3c1', 'eb61abd76aedfab0',
    'a25d0ebbbde67bae', '29eb513e73670030', 'd8d922a28981ed28', 'f2698846e148b8a2', '1eae468f34ab8a17',
    '8081714ab0dac8d7', '27ab07f3fef911ee', '6ac16482d0a04ad8', '7f601cbd0b5359b3', '2a6dd362f759a486',
    '9f284008fb7ffb0b', 'c7bd7b830ebb48a5', '890cdd04428f98ab', 'd3ee8fc8664bf198', '22f34e93ee47ddc3',
  ],
};

test('with no loadout, a player ship plans exactly as it did before hardpoints', () => {
  for (const ship of SHIPS) for (let seed = 0; seed < 40; seed++) {
    assert.equal(hash(planShip(createRng(seed), ship)), TODAY[ship][seed], `${ship} seed ${seed}`);
  }
});

test('a player design gives its guns as hardpoints and no gun parts', () => {
  const count = { wayfarer: 1, interceptor: 1, gunship: 2 };
  for (const ship of SHIPS) for (let seed = 0; seed < 10; seed++) {
    for (const design of designsOf(ship)) {
      const d = design(createRng(seed));
      assert.equal(d.guns, undefined, ship);
      assert.equal(d.hardpoints.guns.length, count[ship], ship);
      assert.ok(!d.parts.some((p) => p.kind === 'gun'), `${ship} still builds gun parts`);
    }
  }
});

const armedDefault = armedLoadout(startingProgress(1), DEFAULT_LOADOUT);
const kit = (primary) => ({ ...armedDefault, primary: { id: primary, level: 1 } });
const isHardware = (p) => p.kind === 'gun' || p.kind.startsWith('hw-');
const barrels = (plan, kind) => plan.parts.filter((p) => p.kind === kind && p.shape === 'cylinder');

test('the pulse blasters are today\'s guns', () => {
  for (const ship of SHIPS) for (let seed = 0; seed < 10; seed++) {
    assert.equal(hash(planShip(createRng(seed), ship, null, kit('pulse'))), TODAY[ship][seed], `${ship} seed ${seed}`);
  }
});

test('the scatter gun is short triple barrels and the rail driver one long barrel between rails', () => {
  const pulse = planShip(createRng(3), 'wayfarer', null, kit('pulse'));
  const longest = (plan, kind) => Math.max(...barrels(plan, kind).map((p) => p.size[2]));
  const pulseBarrel = longest(pulse, 'gun') * 0.98; // the shroud is shorter than the barrel
  const scatter = planShip(createRng(3), 'wayfarer', null, kit('scatter'));
  const thin = barrels(scatter, 'hw-gun').filter((p) => p.size[0] < pulse.parts.find((q) => q.kind === 'gun').size[0]);
  assert.equal(thin.length, 3, 'the scatter gun has three barrels a side');
  for (const b of thin) assert.ok(b.size[2] < pulseBarrel, 'a scatter barrel is as long as a pulse barrel');
  const rail = planShip(createRng(3), 'wayfarer', null, kit('rail'));
  const front = (plan, kind) => Math.min(...barrels(plan, kind).map((p) => p.pos[2] - p.size[2] / 2));
  const thinnest = (plan, kind) => Math.min(...barrels(plan, kind).map((p) => p.size[0]));
  assert.ok(thinnest(rail, 'hw-gun') < thinnest(pulse, 'gun'), 'the rail barrel is not thinner');
  assert.ok(front(rail, 'hw-gun') < front(pulse, 'gun'), 'the rail barrel does not reach further forward');
  assert.equal(rail.parts.filter((p) => p.kind === 'hw-gun' && p.material === 'glow').length, 2, 'two glowing rails a side');
});

test('the muzzle is the fitted barrel\'s', () => {
  for (const ship of SHIPS) {
    const [scatter, pulse, rail] = ['scatter', 'pulse', 'rail'].map((id) => planShip(createRng(3), ship, null, kit(id)));
    assert.equal(scatter.guns.length, pulse.guns.length);
    assert.equal(rail.guns.length, pulse.guns.length);
    assert.ok(scatter.guns[0][2] > pulse.guns[0][2], `${ship}: the scatter muzzle is not behind the pulse's`);
    assert.ok(rail.guns[0][2] < pulse.guns[0][2], `${ship}: the rail muzzle is not ahead of the pulse's`);
  }
});

test('hardware never sizes the hull', () => {
  for (const ship of SHIPS) for (let seed = 0; seed < 10; seed++) {
    const hull = (plan) => plan.parts.filter((p) => !isHardware(p));
    const pulse = planShip(createRng(seed), ship, null, kit('pulse'));
    for (const id of ['scatter', 'rail']) {
      const plan = planShip(createRng(seed), ship, null, kit(id));
      assert.equal(plan.radius, pulse.radius, `${ship} ${id}`);
      assert.deepEqual(hull(plan), hull(pulse), `${ship} ${id}: the hull changed`);
    }
  }
});
