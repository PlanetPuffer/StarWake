// How often your base is attacked, and what skipping every attack costs against what is earned (the home-planet design's §4,
// §5 and §9; the model is tests/basepacekit.js): runs of real route draws, every sector but the last cleared, half the battles won.
//
//   node tests/tools/basepace.mjs [--runs 600]
//
// Prints, by kind of pilot and how far they get, one attack every how many sectors and the share of runs that see one; by base
// (starting, usual, everything), sector and size, what a skipped attack breaks and what fixing it costs, against the pay of defending;
// over ten runs with everything skipped and paid for at once, what is earned and what of it fixing takes; and, with no yard and one at each level,
// what each attack comes to skipped and defended, the yard given till the next to mend what it can; then the trade port at each level: how often an attack
// breaks it, what mending it costs beyond the yard's work, and that as a share of what it pays. Two minutes.
import { PUSHED } from '../../src/sim/baseattack.js';
import { ATTACKS, PORT_PAYS } from '../../src/sim/base.js';
import { BASES, LENGTHS, PILOTS, pace, skippedAt, withYard, worthOf } from '../basepacekit.js';

const args = process.argv.slice(2), i = args.indexOf('--runs'), runs = i >= 0 ? Number(args[i + 1]) : 600;
const line = (...cells) => console.log(cells.map((c, k) => String(c).padEnd(k ? 17 : 27)).join(''));

console.log(`One attack every … sectors (runs that see one), ${runs} runs a cell; 'pushed': the front line well into their space`);
line('', ...PILOTS.map((s) => s ?? 'no side'), 'all');
for (const [name, length] of Object.entries(LENGTHS)) for (const pushed of [0, PUSHED]) {
  const cells = PILOTS.map((side) => pace({ side, base: BASES.usual, length, runs, line: pushed })), sum = (f) => cells.reduce((n, c) => n + f(c), 0);
  const cell = (sectors, attacks, seen) => `${(sectors / attacks).toFixed(1)} (${Math.round(100 * seen)}%)`;
  line(`${name}, ${length.join(' to ')}${pushed ? ', pushed' : ''}`, ...cells.map((c) => cell(c.sectors, c.attacks, c.seen)), cell(sum((c) => c.sectors), sum((c) => c.attacks), sum((c) => c.seen) / cells.length));
}

console.log('\nOne attack skipped');
line('base, sector, size', 'force, guard', 'by the rule', 'broken of', 'fixing', 'at most', 'pay');
for (const [name, base] of Object.entries(BASES)) for (const s of [5, 8, 12, 14]) for (const size of ATTACKS) {
  if (size === 'siege' && s < 8) continue;
  const r = skippedAt(base, s, size, 1000);
  line(`${name}, ${s}, ${size}`, `${r.force}, ${r.guard.toFixed(0)}`, r.rule.toFixed(1), `${r.broken.toFixed(1)} of ${r.stands}`, Math.round(r.fixing), Math.round(r.most), `${r.pay}${r.fixing > r.pay ? '  OVER' : ''}`);
}

console.log('\nTen runs, every attack skipped and paid for at once');
line('base, reaches', 'attacks', 'broken', 'fixing', 'earned', 'share');
for (const [name, length] of [['start', LENGTHS.newer], ['usual', LENGTHS.newer], ['usual', LENGTHS.ordinary], ['usual', LENGTHS.long], ['full', LENGTHS.ordinary], ['full', LENGTHS.long]]) for (const pushed of [0, PUSHED]) {
  const cells = PILOTS.map((side) => pace({ side, base: BASES[name], length, runs, fix: true, line: pushed })), per = (f) => (10 * cells.reduce((n, c) => n + f(c), 0)) / (runs * cells.length);
  const fixing = per((c) => c.fixing), earned = per((c) => c.earned);
  line(`${name}, ${length.join(' to ')}${pushed ? ', pushed' : ''}`, per((c) => c.attacks).toFixed(1), per((c) => c.broken).toFixed(1), Math.round(fixing), Math.round(earned), `${((100 * fixing) / earned).toFixed(1)}%`);
}

console.log('\nAn attack, by the Builders\' yard: credits it leaves you, skipped and defended (won)');
line('base, reaches, yard', 'broken', 'by the yard', 'skipped', 'broken', 'defended', 'going pays');
for (const [name, length] of [['usual', LENGTHS.newer], ['usual', LENGTHS.ordinary], ['full', LENGTHS.ordinary]]) for (const yard of [0, 1, 2, 3]) {
  const each = (go) => { const cells = PILOTS.map((side) => worthOf({ side, base: withYard(BASES[name], yard), length, runs, go })), sum = (k) => cells.reduce((n, c) => n + c[k], 0), n = sum('attacks'); return { broken: sum('broken') / n, yard: sum('yard') / n, worth: (sum('pay') - sum('fixing')) / n }; };
  const skip = each(false), went = each(true);
  line(`${name}, ${length.join(' to ')}, ${['none', 'I', 'II', 'III'][yard]}`, skip.broken.toFixed(1), skip.yard.toFixed(1), Math.round(skip.worth), went.broken.toFixed(1), Math.round(went.worth), Math.round(went.worth - skip.worth));
}

console.log("\nThe trade port, by the Builders' yard: an attack breaks it, mending it a sector, what it pays a sector, the one as a share of the other");
line('base, reaches, yard, port', 'skipped', 'mending', 'pays', 'share', 'defended', 'mending', 'pays', 'share');
for (const [name, length] of [['usual', LENGTHS.ordinary], ['usual', LENGTHS.long]]) for (const yard of [0, 1, 2]) for (const level of [1, 2, 3, 4, 5]) {
  const cells = [false, true].flatMap((go) => {
    const all = PILOTS.map((side) => worthOf({ side, base: { ...withYard(BASES[name], yard), port: { level } }, length, runs, go })), sum = (k) => all.reduce((n, c) => n + c[k], 0), sectors = sum('portPay') / PORT_PAYS[level];
    return [`${Math.round((100 * sum('port')) / sum('attacks'))}%`, (sum('portFixing') / sectors).toFixed(1), (sum('portPay') / sectors).toFixed(0), `${Math.round((100 * sum('portFixing')) / sum('portPay'))}%`];
  });
  line(`${name}, ${length.join(' to ')}, ${['none', 'I', 'II'][yard]}, ${['I', 'II', 'III', 'IV', 'V'][level - 1]}`, ...cells);
}
