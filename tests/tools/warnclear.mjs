// How clear each warning stands of the thickest hits and blasts of a dogfight and of a fleet battle, dB, in plain maths (tests/warnfight.js),
// as the mean and the worst of eight draws of the sounds' takes: node tests/tools/warnclear.mjs. 20 is the rule.
// After a change to a warning, to what gives way to it (`DUCKS`, mix.js) or to a heavy sound.
import { clearOf, THICK, WARNINGS } from '../warnfight.js';

const wheres = Object.keys(THICK);
console.log(`| Warning | ${wheres.join(' | ')} |\n|---|${wheres.map(() => '---|').join('')}`);
for (const [name, warning] of Object.entries(WARNINGS)) console.log(`| ${name} | ${wheres.map((where) => clearOf(warning, where)).map(({ mean, worst }) => `${mean.toFixed(1)}, ${worst.toFixed(1)}`).join(' | ')} |`);
