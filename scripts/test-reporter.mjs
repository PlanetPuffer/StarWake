// The node --test reporter `npm run test:queue` reads its results from: one JSON line per failure and summary count.
export default async function* reporter(source) {
  for await (const { type, data } of source) {
    if (type === 'test:fail') yield `${JSON.stringify({ t: 'fail', name: data.name, file: data.file, line: data.line, type: data.details?.error?.failureType, signal: data.details?.error?.signal })}\n`;
    else if (type === 'test:diagnostic' && data.nesting === 0) yield `${JSON.stringify({ t: 'diagnostic', message: data.message })}\n`;
  }
}
