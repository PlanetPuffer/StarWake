// The local side of the GitHub runs, for scripts/remote.mjs, test-queue.mjs `--remote` and check-pr.mjs: `gh` as
// PlanetPuffer, the pushed head of a branch, and finding, starting, waiting for and fetching workflow runs.
import { execFileSync } from 'node:child_process';
import { failuresOf, hasResults, heldBack, suiteRun, verdictOf } from './ci-lib.mjs';

const POLL_MS = 15000;
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

/** GitHub for the checkout at `root`. */
export function github(root) {
  const exec = (cmd, args, env) => execFileSync(cmd, args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, env });
  let token = null;
  const gh = (...args) => {
    token ??= exec('gh', ['auth', 'token', '--user', 'PlanetPuffer']).trim();
    return exec('gh', args, { ...process.env, GH_TOKEN: token });
  };
  const api = (path) => JSON.parse(gh('api', `repos/{owner}/{repo}/${path}`));
  const runs = (query) => api(`actions/runs?per_page=50&${query}`).workflow_runs;

  const jobsOf = (run) => api(`actions/runs/${run.id}/jobs?per_page=100`).jobs;
  /** The suite run that answers for `sha`, or null, each judged by its jobs where its own word says nothing. */
  const suiteFor = (sha) => suiteRun(runs(`head_sha=${sha}`).map((run) => (run.conclusion === 'cancelled' ? { ...run, conclusion: verdictOf(run, jobsOf(run)) } : run)), sha);
  const holds = (run) => hasResults(api(`actions/runs/${run.id}/artifacts?per_page=100`).artifacts);

  /** `read()` until it gives something, at most `tries` times; a failed request counts as nothing. */
  async function until(read, tries = Infinity) {
    let failed = 0;
    for (let i = 0; i < tries; i++) {
      try {
        const got = read();
        failed = 0;
        if (got) return got;
      } catch (e) {
        if (++failed >= 8) throw e;
      }
      await sleep(POLL_MS);
    }
    return null;
  }

  return {
    gh,
    /** The commit `branch` is at on origin; throws if it is not pushed. */
    pushed(branch) {
      const line = exec('git', ['ls-remote', 'origin', `refs/heads/${branch}`]).trim();
      if (!line) throw new Error(`branch ${branch} is not on origin: push it first`);
      return line.split('\t')[0];
    },
    /** The suite run for `sha`, or null. */
    suite: suiteFor,
    /** The suite run for the pushed head: the one there is (none for `fresh`), or one started now. */
    async startSuite(branch, sha, { fresh = false, say }) {
      if (!fresh) {
        const run = suiteFor(sha);
        if (run && (run.status !== 'completed' || holds(run))) return run;
      }
      const before = new Set(runs(`head_sha=${sha}`).map((r) => r.id));
      say(`starting the suite on ${branch}`);
      gh('workflow', 'run', 'tests.yml', '--ref', branch);
      return until(() => runs(`head_sha=${sha}&event=workflow_dispatch`).find((r) => !before.has(r.id)), 12);
    },
    /** Why a measurement on `machines` must not start now, or null (see heldBack). */
    heldBack: (machines) => heldBack(runs(''), jobsOf, machines),
    /** The dispatched run whose title carries `id`. */
    dispatched: (id) => until(() => runs('event=workflow_dispatch').find((r) => r.display_title.includes(id)), 12),
    /** Waits for `run` to complete, calling `each` whenever it looks; returns it as completed. */
    async wait(run, say, each = () => {}) {
      say(`waiting for ${run.html_url}`);
      return until(() => {
        const now = api(`actions/runs/${run.id}`);
        each();
        return now.status === 'completed' ? now : null;
      });
    },
    /** As `wait`, for a suite run: says what failed as soon as the job it failed in ends, and returns those too, as `failed`, and how the suite went as its `conclusion`. */
    async waitSuite(run, say) {
      const read = new Set(), failed = [];
      const now = await this.wait(run, say, () => {
        for (const job of jobsOf(run)) {
          if (job.status !== 'completed' || read.has(job.id)) continue;
          const named = job.conclusion === 'success' ? [] : failuresOf(api(`check-runs/${job.id}/annotations?per_page=100`));
          read.add(job.id);
          for (const name of named) say(`${job.name}: FAIL ${name}`);
          failed.push(...named);
        }
      });
      return { ...now, conclusion: await until(() => verdictOf(now, jobsOf(run))), failed };
    },
    /** The run's artifacts into `dir`; false if it has none. */
    download(run, dir) {
      if (!holds(run)) return false;
      gh('run', 'download', String(run.id), '-D', dir);
      return true;
    },
  };
}
