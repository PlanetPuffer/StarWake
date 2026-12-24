// Work made in steps: a generator that yields between them and returns what it made, so whoever runs it can do other
// things meanwhile (the jump between sectors draws, see render/jump.js).

/** What `steps` makes, made in one go. */
export function inOneGo(steps) {
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
  }
}
