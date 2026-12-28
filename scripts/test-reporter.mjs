// The node --test reporter `npm run test:queue` reads its results from: one JSON line per failure, per test of a file's own (not one
// within another; what it took, in ms), per summary count and per figure a test file held to a limit (`heldLine`).
import { heldIn } from './test-queue-lib.mjs';
const text = (x) => { try { return String(x); } catch { return Object.prototype.toString.call(x); } }; // (a thing with no prototype, a module say, has no string of its own)
const wrong = (e) => e && text(e.cause?.stack ?? e.cause?.message ?? e.cause ?? e.message).slice(0, 4000);

export default async function* reporter(source) {
  for await (const { type, data } of source) {
    if ((type === 'test:pass' || type === 'test:fail') && data.nesting === 0) yield `${JSON.stringify({ t: 'took', ms: data.details.duration_ms })}\n`;
    if (type === 'test:fail') yield `${JSON.stringify({ t: 'fail', name: data.name, file: data.file, line: data.line, type: data.details?.error?.failureType, signal: data.details?.error?.signal, error: wrong(data.details?.error) })}\n`;
    else if (type === 'test:stdout') for (const h of heldIn(data.message)) yield `${JSON.stringify({ t: 'held', ...h, file: data.file })}\n`;
    else if (type === 'test:diagnostic' && data.nesting === 0) yield `${JSON.stringify({ t: 'diagnostic', message: data.message })}\n`;
  }
}
