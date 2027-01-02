# Build brief (template)

The coordinating session fills the block in and sends it as a build agent's whole prompt: only what is this build's
own. What every build keeps is in `docs/build-rules.md` and below, never retold. Never paste specs or code.

```text
Build <one-line goal> for Starwake. Tier: <small | full>. DO NOT MERGE.
Read: docs/build-rules.md, docs/build-brief.md "Every build", <spec file> "<section>" (only those).
Worktree: <folder, or scripts/new-build.sh <branch> <slug>>. Browser port: <5190+ or none>.
Done: <behaviours>. Owner's decisions not yet in the spec: <or none>.
Likely files: <paths>. Out of scope: <what not to touch>.
```

## Every build

- Commit and push as you go. The repository is public: nothing private in commits, the pull request or docs.
- Scratch files, yours and your reviewer's, in a folder named after your branch; touch no folder you did not make.
- A measurement or test run of over four minutes ends your part, in the background or not: commit, push and hand back
  the exact command and what to do with each outcome. The coordinating session runs it and starts a fresh builder with
  the figures. (A helper that waits reads its whole history again at full price.)
- `--jobs` 2 at most, one browser at a time.
- After 60 to 80 commands with more to do: commit, push and hand over (done, left, files, traps).
- A helper's history ends near 110,000 to 120,000 tokens, so a brief's step is one narrow thing.
- Films by `npm run film`, design rounds by `npm run round` (`docs/tools.md`), never a script of your own.
- Before the pull request: `npm run test:quick` passes, with every test your change can reach. Start no full suite.
- Report in at most 25 lines: PR, what works now, numbers against target, tests, not checked, questions.
