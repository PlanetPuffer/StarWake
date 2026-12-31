// Chrome for the tools that make pictures and measure them (film/film.mjs, studio/open.mjs and round.mjs, shot.mjs,
// tests/tools/gpuframe.mjs and heat.mjs) and for the tests that open a page (`onPage`), with a limit on every wait on it. A Chrome on a busy machine can start and then never answer, to a new tab or to being closed, and Playwright waits
// for ever on most calls: here a wait that runs out ends that Chrome by its process, and the work is tried once more in a
// fresh one. No Chrome is left behind, interrupted or not. STARWAKE_WAIT_SCALE stretches (or shortens) these limits
// (not Playwright's own 30 s on a page's load).
import { spawnSync } from 'node:child_process';
import { subscribe, unsubscribe } from 'node:diagnostics_channel';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from './shot-lib.mjs';

/** The longest waits, in seconds: many times what each takes at a load of 25. */
export const LIMIT = Object.freeze({ launch: 60, load: 120, set: 180, frame: 60, sheet: 60, page: 150, close: 15 });
const scaled = (seconds) => seconds * (Number(process.env.STARWAKE_WAIT_SCALE) || 1);

export class Stalled extends Error {}

/** `promise`, or `Stalled` naming `what` when it has not settled in `seconds`. */
export function within(seconds, what, promise) {
  let timer;
  const late = new Promise((_, no) => { timer = setTimeout(() => no(new Stalled(`no answer in ${scaled(seconds)} s waiting for ${what}`)), scaled(seconds) * 1000); });
  return Promise.race([promise, late]).finally(() => clearTimeout(timer));
}

/** Whether `error` is the browser's failing (stalled, crashed, gone), which a fresh one may mend, and not the work's. */
export const lost = (error, browser) => error.code !== 'ERR_ASSERTION'
  && (!browser?.isConnected() || error instanceof Stalled || error.name === 'TimeoutError' || /crashed|has been closed/.test(error.message));

let watching = false;
// An interrupted tool exits at once, and Playwright kills its browsers as it does (its own handlers would first ask a
// stalled one to close, and wait for ever).
function exitOnSignals() {
  if (watching) return;
  watching = true;
  for (const [signal, number] of [['SIGHUP', 1], ['SIGINT', 2], ['SIGTERM', 15]]) process.once(signal, () => process.exit(128 + number));
}

let started = 0;
/**
 * A headless Chrome, on the GPU unless `gpu` is false, with any more switches in `args`: `{ browser, kill(), end() }`.
 * `switches` is all it is started with, for a caller that wants none of the usual ones. `end` closes it, by force if it will not.
 */
export async function startChrome({ gpu = true, args = [], switches = chromeArgs({ gpu }) } = {}) {
  exitOnSignals();
  // Playwright gives no hold on the process it starts, and does not end one that never answered its start: Node tells of
  // every child process made, and this one is known by a switch of its own, which Chrome passes over.
  const mark = `--starwake-chrome=${process.pid}-${++started}`, children = [];
  const note = ({ process: child }) => children.push(child);
  const kill = () => {
    const child = children.find((c) => c.spawnargs?.includes(mark));
    if (!child?.pid || child.exitCode !== null || child.signalCode !== null) return;
    if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F']);
    else try { process.kill(-child.pid, 'SIGKILL'); } catch { /* gone already */ } // (its whole group)
  };
  let browser;
  subscribe('child_process', note);
  try {
    browser = await chromium.launch({
      executablePath: findChrome(), args: [...switches, ...args, mark], timeout: Math.round(scaled(LIMIT.launch) * 1000),
      handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false,
    });
  } catch (error) {
    kill();
    throw error;
  } finally { unsubscribe('child_process', note); }
  const close = () => within(LIMIT.close, 'Chrome to close', browser.close());
  return { browser, kill, end: () => close().catch(() => { kill(); return close().catch(() => {}); }) };
}

/**
 * A Chrome kept for one tool's work, started when first used: `open(browser)` makes of it what the work is done with.
 * `await use(name, (opened, browser) => ...)` does a piece of it; if the browser fails (at its start, at `open` or in the
 * work) it is ended and the piece done again in a fresh one, and a second failure throws, naming the piece. `end()` shuts it.
 */
export function keeper(open, start = startChrome) {
  let chrome = null, opened = null;
  async function end(failed = false) {
    const old = chrome;
    chrome = opened = null;
    if (failed) old?.kill();
    await old?.end();
  }
  async function use(name, work) {
    for (let again = false; ; again = true) {
      try {
        if (!chrome) {
          chrome = await start();
          opened = await within(LIMIT.load, 'the page to load', open(chrome.browser));
        }
        return await work(opened, chrome.browser);
      } catch (error) {
        const failed = lost(error, chrome?.browser);
        if (failed || !opened) await end(failed);
        if (!failed) throw error;
        const why = `${name}: ${error.message.split('\n')[0]}`;
        if (again) throw new Error(`${why} (the second time, in a fresh browser)`);
        console.log(`${why}; once more in a fresh browser`);
      }
    }
  }
  return { use, end };
}

/**
 * A test's work on a new page: `await onPage(t.name, async (page) => ..., { switches })` gives what the work gives. It has
 * `seconds` to come to its end, in a Chrome of its own that is ended afterwards; a browser that fails is dealt with as
 * `keeper` does, so the work starts over from its first line. A failed assertion is thrown as it is.
 */
export async function onPage(name, work, { switches = ['--headless=new'], seconds = LIMIT.page, start = startChrome } = {}) {
  const chrome = keeper((browser) => browser, () => start({ switches }));
  try {
    return await chrome.use(name, (browser) => within(seconds, 'the work on the page', browser.newPage().then(work)));
  } finally { await chrome.end(); }
}
