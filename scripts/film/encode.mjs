// Frames to a film with ffmpeg (film.mjs, round.mjs): 60 fps H.264 kept under a size, the pieces joined, a sheet of its frames.
import { spawn, spawnSync } from 'node:child_process';
import { rmSync, statSync, writeFileSync } from 'node:fs';

export const FPS = 60;
/** The bit rate at which `seconds` of film come to under 19 MB or so, no higher than 4 Mbit/s. */
export const rateFor = (seconds, megabytes = 18.5) => Math.min(4000, Math.floor((megabytes * 8e6) / seconds / 1000));

function ffmpeg(args) {
  const done = spawnSync('ffmpeg', ['-loglevel', 'error', '-y', ...args], { stdio: ['ignore', 'inherit', 'inherit'] });
  if (done.status !== 0) throw new Error(`ffmpeg failed (${done.status ?? done.error?.message})`);
}

/** A film written frame by frame: `await frame(jpeg)`, then `await end()`; or `abort()` to give it up. */
export function reel(file, kbps) {
  const ff = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '23', '-maxrate', `${kbps}k`, '-bufsize', `${kbps * 2}k`, '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((ok, no) => { ff.on('error', no); ff.on('close', (code) => (code ? no(new Error(`ffmpeg ${code}`)) : ok())); });
  done.catch(() => {}); // (told at end(), or by the write that fails)
  return {
    async frame(jpeg) { if (!ff.stdin.write(jpeg)) await Promise.race([new Promise((ok) => ff.stdin.once('drain', ok)), done]); },
    end() { ff.stdin.end(); return done; },
    abort() { ff.kill('SIGKILL'); },
  };
}

/** `parts` (films alike) joined into `file`, and a sheet of 20 of its frames beside it: `{ megabytes, sheet }`. */
export function join(parts, file, seconds) {
  const list = `${file}.txt`, sheet = file.replace(/\.mp4$/, '-frames.jpg');
  writeFileSync(list, parts.map((p) => `file '${p.replaceAll("'", "'\\''")}'\n`).join(''));
  try { ffmpeg(['-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart', file]); } finally { rmSync(list); }
  ffmpeg(['-i', file, '-vf', `fps=${20 / seconds},scale=384:-2,tile=4x5`, '-frames:v', '1', '-q:v', '4', sheet]);
  return { megabytes: statSync(file).size / 1e6, sheet };
}
