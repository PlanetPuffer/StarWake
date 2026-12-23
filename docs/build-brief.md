# Build brief (template)

The coordinating session fills this in and sends it as a build agent's whole prompt. Keep it short: the agent reads
`CLAUDE.md` and `docs/build-rules.md` itself, and the spec from the repository. Never paste specs or code here.

```text
Build <one-line goal> for Starwake. Tier: <small | full>. DO NOT MERGE: open the PR and stop.

Read first: CLAUDE.md, docs/build-rules.md, then <spec file> sections "<section>" (and only those).
Worktree: run `scripts/new-build.sh <branch> <slug>` from the main checkout, then work in the folder it prints.
Browser port: <5190+>.

What done looks like:
- <behaviour 1>
- <behaviour 2>

Owner's decisions to carry (from chat, not yet in the spec):
- <decision, or "none">

Likely files: <paths>. Out of scope: <what not to touch>.

Full suite: `npm run test:queue -- --remote` (GitHub runs it; only the timing tests run here).
Report in at most 25 lines, in this order: PR, what works now, numbers against target, tests, what was not checked,
questions for the owner. The rest goes in the PR body.
```
