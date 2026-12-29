// Pictures of the space-nature choices from the game itself, one Chrome for all: node docs/mockups/space-nature/draw.mjs <out folder> <set> ...
// NEBULA=A, B or C: the nebula of that choice (it is read once, as the page loads). The sets are in views.mjs. Each picture is a PNG in the out folder; sheets.mjs lays them out.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { startChrome } from '../../../scripts/chrome.mjs';
import { openGame } from '../../../tests/tools/gamepage.mjs';
import { buildMockup } from './build.mjs';
import { LOOK_FROM, SETS } from './views.mjs';

const [outName, ...sets] = process.argv.slice(2), out = resolve(outName);
mkdirSync(out, { recursive: true });
const page = await buildMockup(join(out, 'mockup.html'), { nebula: process.env.NEBULA ?? 'today' }), chrome = await startChrome();
try {
  const tab = await openGame(chrome.browser, page, { size: [1280, 800], ratio: 1 });
  await tab.evaluate(`(() => { for (const id of ['hud', 'btn-sound']) document.getElementById(id)?.style.setProperty('display', 'none'); ${LOOK_FROM} })()`);
  for (const name of sets) for (const { shot, code, say } of SETS[name]()) {
    const said = await tab.evaluate(`(async () => { const sw = starwake; ${code} })()`);
    if (say) console.log(say, said);
    if (!shot) continue;
    await tab.waitForTimeout(120);
    writeFileSync(join(out, `${shot}.png`), await tab.screenshot());
    console.log(shot, said ?? '');
  }
} finally { await chrome.end(); }
