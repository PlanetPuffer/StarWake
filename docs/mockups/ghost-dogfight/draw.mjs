// The pictures and the film of the Ghost as a fighter: node docs/mockups/ghost-dogfight/draw.mjs <out dir> [a scene's name, or part of one ... | film [every nth frame, as pictures [from to: seconds of the flight]]]
// With no scene named it draws them all and stacks three into size.jpg. The film plays flight.json: one flight of the throwaway
// build of the fight, 30 frames a second, recorded from the sim (that build is not kept: the spec has its numbers).
// Not drawn here: before-and-now.jpg, whose left half is the ship 62 long, and ghost-dogfight.mp4, the whole fight flown with it (its shapes and flight are in #459).
// The real game in headless Chrome, as docs/mockups/arsenal-ghost/draw.mjs does it; `scenes.mjs` says what each picture is of.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { open, save } from '../arsenal-ghost/draw.mjs';
import { SCENES, film } from './scenes.mjs';

const here = dirname(fileURLToPath(import.meta.url)), [out, ...only] = process.argv.slice(2), filming = only[0] === 'film';
mkdirSync(out, { recursive: true });
/** Pictures one over another, as wide as a phone shows them. */
const stack = (name, of) => execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...of.flatMap((f) => ['-i', join(out, `${f}.jpg`)]), '-filter_complex', `vstack=inputs=${of.length},scale=1080:-1`, '-q:v', '4', join(out, `${name}.jpg`)]);
const { p, close } = await open({ entry: join(here, 'stage.js'), width: 1280, height: 720 });
const stop = setTimeout(close, filming ? 1800000 : 540000);
try {
  if (filming) await film(p, out, Number(only[1] ?? 0), only[2] ? [Number(only[2]), Number(only[3])] : undefined);
  else for (const n of Object.keys(SCENES).filter((n) => !only.length || only.some((o) => n.includes(o)))) await SCENES[n](p, (name, url) => save(join(out, `${name}.jpg`), url));
  if (!only.length) stack('size', ['sizes', 'near', 'tail']);
} finally { clearTimeout(stop); await close(); }
