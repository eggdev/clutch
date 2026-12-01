# Agent review

Local-ci runs `agent-review` on the host using its logged-in agent CLI. There is
no GitHub Actions job and no API token to configure. The review rules live in
[review](./review.md); the base branch's rules and AGENTS.md govern each review.

## Run and configure

Add `agent-review` to a repository's PR `checks` in
`~/.config/local-ci/config.yaml`, then restart `local-ci`. See
[local-ci](../../apps/local-ci/README.md#add-a-repository) for repository setup.

The default command uses `claude -p` with read tools and structured JSON output.
`agent_review.command` selects `[claude, -p]` or `[codex, exec]`, optionally with
`--model <id>`. Legacy Codex read-only arguments are accepted. Other options are
rejected, so repository configuration cannot override isolation flags.
`agent_review.timeout_minutes` defaults to 30. The CLI must already be logged in
as the service user; login stays in the agent's own account storage.

Only allowlisted authors on same-repository branches run. Draft PRs skip review.
The service reads Git objects without checking out the repository. Each review
gets a fresh directory containing only `AGENTS.md`, `review-rules.md` and
`pr.diff`. Instructions and rules come from the base commit; the diff is inert
input. No repository hooks, settings, source checkout or Git directory is copied.

Claude runs with `--restricted`, `--safe-mode`, empty `--setting-sources`, hooks
disabled through `--settings`, and `--strict-mcp-config` with an empty MCP config.
Skills, commands and Chrome are disabled. Its only tools are Read, Glob and Grep,
confined to the fresh directory. User/project settings and pre-approved tool
permissions are ignored. Codex uses `--ignore-user-config`, `--ignore-rules` and
`--sandbox read-only`; hooks, plugins, agents and command tools are disabled.
Codex receives the full input on stdin and has empty MCP configuration and no
web search. These flags were checked against the installed CLI help and feature
list. No fallback command runs.

The child environment is an allowlist of PATH, HOME, locale, terminal and TLS
certificate paths, plus NO_COLOR. GitHub, provider, 1Password and arbitrary
local-ci secrets are never forwarded. The service bounds the CLI with a timeout,
cancels superseded heads, removes its process group and deletes the directory.
Missing CLI, login failure or malformed output gives a sanitized reason in both
the status and `agent-review.log`. Raw model output and stderr are not logged.
The service checks that the PR head still matches before publishing.

## Output contract

The agent returns an object with `summary` (a string) and `findings` (an array).
Each finding has `level` (`blocking`, `owner` or `note`), `path` (a repository
path), `line` (a positive integer), `rule` and `message`. An owner message starts
with exactly `hard core: ` or `weaker check: `, as the review rules define.
Claude's `structured_output` envelope and plain JSON are accepted. Invalid
responses fail; they never become an empty successful review.

The service creates one marked comment per PR and updates its own comment on
retries and later heads. It never edits another account's marker. Its shape is:

```text
## Agent review
<!-- clutch-agent-review -->
Head: 0123456789abcdef0123456789abcdef01234567

A short summary&#46;

- blocking `apps/example.ts:12`: Rule name: Concrete defect and evidence&#46;
- owner `rules.json:4`: Rule name: weaker check&#58; What stops being caught&#46;
- note `docs/example.md:8`: Rule name: Concrete concern&#46;
```

The first line, marker, `Head:` line and finding prefixes are stable reader
interfaces. Findings are listed in the summary instead of inline review threads.
A review with no findings ends with `No findings.`. The marker identifies local
reviews independently of the account that posts them; the head associates a
comment with its commit. Generated summary, rule and message punctuation is
encoded as numeric HTML entities; unsafe path characters are escaped too.
Generated fields cannot introduce markers, Head lines, links, comments or mentions.
The service alone writes the marker and Head line.

Changes to the [findings reader](../../tools/github/findings.ts) and
[merge reader](../../tools/github/auto-merge.ts) ship in lane L's separate PR.
This posting PR does not provide those reader changes. Compatibility requires
that reader PR as well; it must recognize the marker, head and escaped fields.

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
