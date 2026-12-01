# Agent review

Local-ci runs `agent-review` on the host using its logged-in agent CLI. There is
no GitHub Actions job and no API token to configure. The review rules live in
[review](./review.md); the base branch's rules and AGENTS.md govern each review.

## Run and configure

Add `agent-review` to a repository's PR `checks` in
`~/.config/local-ci/config.yaml`, then restart `local-ci`. See
[local-ci](../../apps/local-ci/README.md#add-a-repository) for repository setup.

The default command uses `claude -p` with read tools, no persistent session, and
structured JSON output. `agent_review.command` selects one argv array per repo;
`[codex, exec, --sandbox, read-only, --skip-git-repo-check, '-']` uses Codex.
The command reads its prompt from stdin and writes its final JSON to stdout.
`agent_review.timeout_minutes` defaults to 30. The CLI must already be logged in
as the service user. API-key and OAuth-token environment variables are excluded
from its environment; login stays in the agent's own account storage.

Only allowlisted authors on same-repository branches run. Draft PRs skip review.
Each review gets a temporary checkout of the base commit, plus `pr.diff` with
the full merge-base diff to the pinned PR head. PR instructions and scripts are
never checked out or executed. The prompt treats the diff as data and asks the
agent to apply only triggered rules, without editing, running scripts, posting
comments or starting subagents. The default Claude command exposes Read, Glob
and Grep. A configured alternative must preserve that read-only contract.

The service bounds the CLI with a timeout, cancels superseded heads, removes its
process group and deletes the temporary checkout. Missing command, failed login,
timeout or malformed output gives a loud error and retries on the next poll.
Stderr is retained in the existing per-commit `agent-review.log`. The service
checks that the PR head still matches before posting its result.

## Output contract

The agent returns an object with `summary` (a string) and `findings` (an array).
Each finding has `level` (`blocking`, `owner` or `note`), `path` (a repository
path), `line` (a positive integer), `rule` and `message`. An owner message starts
with exactly `hard core: ` or `weaker check: `, as the review rules define.
Claude's `structured_output` envelope and plain JSON are accepted. Invalid
responses fail; they never become an empty successful review.

The service posts one issue comment per completed review, with this exact shape:

```text
## Agent review
<!-- clutch-agent-review -->
Head: 0123456789abcdef0123456789abcdef01234567

A short summary.

- blocking `apps/example.ts:12`: Rule name: Concrete defect and evidence.
- owner `rules.json:4`: Rule name: weaker check: What stops being caught.
- note `docs/example.md:8`: Rule name: Concrete concern.
```

The first line, marker, `Head:` line and finding prefixes are stable reader
interfaces. Findings are listed in the summary instead of inline review threads.
A review with no findings ends with `No findings.`. The marker identifies local
reviews independently of the account that posts them; the head associates a
comment with its commit. Older comments remain available across heads. The
[findings reader](../../tools/github/findings.ts) and
[merge reader](../../tools/github/auto-merge.ts) consume this format.

The `agent-review` commit status succeeds when no blocking findings exist and
fails when any exist. Owner and note findings remain visible for the author to
answer. This is the owner's local-runner decision; the older advisory wording
in the review rules does not turn a blocking result green. The status description
and journal link to the posted comment. The deterministic weaker-journey gate
still decides when a weakened journey needs the owner.

Retry through `local-ci rerun <owner>/<repo>#<number> agent-review`. Every new
head gets a new review. A retained result for the same commit/job is reused until
explicitly rerun. The former workflow's separate visual-model comparison is not
part of this source-diff check.

<!-- kickoff: Whether the agent-review job is a required status check on the main branch, and who reviews when the agent finds a blocking problem. -->
