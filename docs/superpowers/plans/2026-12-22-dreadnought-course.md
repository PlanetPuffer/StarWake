# The dreadnought's course (boss presence PR 3)

Spec: `specs/2026-12-21-boss-presence-design.md`, §2, §3's bands, §6 item 3. Written up after the first flights, not before.

1. `ROLE_STATS.dreadnought.course` on `course.js` as it is, heavier than the carrier (turn rate, `alignRate`).
2. `ai.js` `sail`: steadying legs before and through the lance, out of your path, flank to you in a seal, bow-on in a
   phase that `closes`.
3. Tests in `bosscourse.test.js`, which already holds every role with a `course` to §5.
4. `tests/tools/bossflight.mjs` for the movement figures, before and after; `bossfights.mjs` for the times.
