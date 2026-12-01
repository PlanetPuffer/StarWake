# Performance tests reliable under the full suite

Symptom: `tests/capitalperf.test.js`'s squadron case fails in a parallel `npm test` on `main` and passes run alone.
The timing tests compare wall-clock step times; the other test files, run at the same time, load the machine and skew
them. History in `docs/backlog.md` ("The perf baseline moved up", the fleet battles performance pass).

1. Reproduce: the full suite three times on `main`, then the file alone.
2. List the tests that compare wall-clock times (everything that times through `tests/benchkit.js`, plus any other
   `performance.now`/`Date.now` bound), and for each decide: can a count of work measure what it protects? The step-time
   budgets are the owner's budget for how a sector feels (all of a step's work, against the busiest boss sector), so a
   count of one kind of work does not stand in for them; the fleet battle's broad phase is already counted.
3. Fix at the cause: `npm test` runs every file but the timing ones in parallel, then the timing files (named
   `*perf.test.js`) in a serial pass that nothing else shares (`--test-concurrency=1`). Seen failing first: the
   squadron case fails in the parallel run, passes in the serial pass.
4. Remove what only compensated for load and the serial pass makes needless (the fleet battle's retries), without
   touching any budget.
5. Docs: README's Develop section names the two passes; backlog lines this resolves updated; the five-run evidence.
