// The node --test reporter `npm run test:queue` reads its results from: one JSON line per failure, per test of a file's own (not one
// within another; what it took, in ms) and per summary count.
const wrong = (e) => e && String(e.cause?.stack ?? e.cause?.message ?? e.cause ?? e.message).slice(0, 4000);

export default async function* reporter(source) {
  for await (const { type, data } of source) {
    if ((type === 'test:pass' || type === 'test:fail') && data.nesting === 0) yield `${JSON.stringify({ t: 'took', ms: data.details.duration_ms })}\n`;
    if (type === 'test:fail') yield `${JSON.stringify({ t: 'fail', name: data.name, file: data.file, line: data.line, type: data.details?.error?.failureType, signal: data.details?.error?.signal, error: wrong(data.details?.error) })}\n`;
    else if (type === 'test:diagnostic' && data.nesting === 0) yield `${JSON.stringify({ t: 'diagnostic', message: data.message })}\n`;
  }
}
