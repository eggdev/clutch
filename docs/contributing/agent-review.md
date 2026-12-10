# Agent review

Local-ci runs `agent-review` on the host using its logged-in agent CLI. There is
no GitHub Actions job and no API token to configure. The review rules live in
[review](./review.md); the base branch's rules and AGENTS.md govern each review.

## Run and configure

Add `agent-review` to a repository's PR `checks` in
`~/.config/local-ci/config.yaml`, then restart `local-ci`. See
[local-ci](../../apps/local-ci/README.md#add-a-repository) for repository setup.
To disable the review gate, remove `agent-review` from `checks` and set
`agent_review.gate: off` in `clutch.yaml` on the default branch.

The default command uses `claude -p` with read tools and structured JSON output.
`agent_review.command` selects the Claude executable, optionally with
`--model <id>`. Other providers and options are rejected, so repository
configuration cannot override isolation flags.
`agent_review.timeout_minutes` defaults to 30. The CLI must already be logged in
as the service user; login stays in the agent's own account storage.

Only allowlisted authors on same-repository branches run. Draft PRs skip review.
The service reads Git objects without checking out the repository. Each review
gets a fresh directory containing `AGENTS.md`, `review-rules.md`, `pr.diff`,
`tools/guardrail-files.json`, `.clutch/risk.yaml`, `matched-rules.md`,
`docs/contributing/project-intent.md`, `docs/contributing/harness-engineering.md`
and `docs/principles/index.md`.
A PR that changes a file a user can see also gets the [screens](#screens).
Instructions, rules, guardrail paths and risk tiers come from the base commit.
The service uses the pure deterministic trigger selector on the full diff and
base guardrail context. Its matched rules are both written and passed to the
prompt. Unreadable triggers apply rather than hiding a rule. The diff is inert
input. No repository hooks, settings, source checkout or Git directory is copied.

Claude runs with `--restricted`, `--safe-mode`, empty `--setting-sources`, hooks
disabled through `--settings`, and `--strict-mcp-config` with an empty MCP config.
Skills, commands and Chrome are disabled. Its only tools are Read, Glob and Grep,
confined to the fresh directory. User/project settings and pre-approved tool
permissions are ignored. Flags match installed Claude CLI help; no fallback runs.

The child environment is an allowlist of PATH, HOME, locale, terminal and TLS
certificate paths, plus NO_COLOR. GitHub, provider, 1Password and arbitrary
local-ci secrets are never forwarded. The service bounds the CLI with a timeout,
cancels superseded heads, removes its process group and deletes the directory.
Missing CLI, login failure or malformed output gives a sanitized reason in both
the status and `agent-review.log`. A CLI that exits with an error gets a fixed reason. It names a prompt
too long for the model, a login failure, a rate limit or the exit code. The
log, which only the host user can read, keeps the detail. It holds the exit
code, the error of the CLI's result envelope, such as `Prompt is too long`, and
the last 2 KB of stderr. Model output is never logged, and no CLI output
reaches a status.
The service checks that the PR head still matches before publishing.

## Output contract

The agent returns an object with `summary` (a string) and `findings` (an array).
Each finding has `level` (`blocking`, `owner` or `note`), `path` (a repository
path), `line` (a positive integer), `rule` and `message`. An owner message starts
with exactly `hard core: ` or `weaker check: `, as the review rules define.
Claude's `structured_output` envelope and plain JSON are accepted. Invalid
responses fail; they never become an empty successful review.

The service posts one marked comment for each head of a PR, so the reviews of
earlier heads stay readable. A rerun of the same head updates that head's
comment. It never edits another account's marker. Its shape is:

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

[agent-review.ts](../../tools/github/agent-review.ts) parses this comment and
decodes its escaped fields for the
[findings reader](../../tools/github/findings.ts) and the
[status reader](../../tools/github/status.ts). The findings reader's
disposition tracking keeps owner findings from earlier heads visible, and
`pr merge` refuses a finding with no disposition.

## Trusted review

`pr status` and `pr merge` count the review of a head only when two records
from the local CI login agree:

- The latest marked comment for the head comes from that login and is well
  formed. A malformed comment is never trusted.
- The latest `agent-review` status from that login on the same head is
  finished, and its description, `<n> blocking findings; <comment URL>`, names
  that comment's link and its blocking count.

Both live on GitHub, so `pr merge` reads the same answer on any machine, not
only on the host that runs local CI. The review stays required: without a
trusted review a PR is not ready, and `pr merge` refuses it, with `--owner`
too. Local CI, the session and the owner share one login, so a local actor can
still forge both records. They stop a confused agent, such as one that pastes
a review comment, and the owner accepted that risk.

The status succeeds with no blocking findings and fails otherwise. Owner and
note findings stay visible for the author to answer. The status and journal link
to the summary; the deterministic weaker-journey gate still applies.

With `validate`, the review is one of the two checks a PR waits for. Reviews
run on the host in their own pool of `max_reviews` (default 4), so they take no
CPU slot from `validate`. A head whose review blocks stops its `validate`,
waiting or running, which posts `Not run: the agent review of this head has
blocking findings`. A head whose review passed takes the next CPU slot before
newer heads. Some reviews fail the same way on every try, such as a diff too long for the
model or a bad review command. Such a review ends with that error and no retry.

Retry with `local-ci rerun <owner>/<repo>#<number> agent-review`; new heads run
automatically. A passing rerun lets the head's `validate` run. `pr merge`
refuses a head whose review is missing, still pending or ended in an error,
and names that rerun. The owner's word does not lift it.

<!-- kickoff: Whether the agent-review job is a required status check on the main branch, and who reviews when the agent finds a blocking problem. -->

## Screens

The base's `screens.paths` in `clutch.yaml` name the files that a user can see.
When the diff changes one, the review directory also gets these files:

- `DESIGN.md` and `docs/design/ux.md` from the base, when present.
- `screens/head/`: the PNG captures of the head. `bun run pr shots` put them on
  `refs/clutch/screens/<branch>`, and the service fetches that ref.
- `screens/base/`: the committed baseline of each screen at the base, as the
  before shot.

The prompt then asks for a product-craft pass. It checks designed states, such as
loading, empty, error and pending. It checks copy restraint and one primary action.
It checks visible labels, internal words or raw errors in copy, and long text.
It checks both widths in both schemes. Each finding uses the output contract above,
with the rule `Product craft`. A finding is blocking only when a design rule or
a review rule states it.

The screens are untrusted input, like the diff, and the reviewer stays read-only.
The prompt names only changed paths of plain characters; the rest stay in
`pr.diff`. At most 48 head screens of up to 4 MiB each go to the reviewer, each
with its base baseline. When the
caps leave screens out, the prompt says the set is incomplete. With no screens
of the head, the review judges the craft from the diff alone. When the
evidence ref fails to fetch, the summary says the screens were not read. With
`screens.gate: off` at the base, the review gets no craft pass at all.
`pr merge` gates the missing screens; see
[screens](../../.agents/skills/deliver/references/pull-requests.md#screens).

## Labels

Each PR carries labels that tools and people route on:

| Label            | Set by                                                     | From                                                                                                                  |
| ---------------- | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `kind/<type>`    | `clutch labels`                                            | The conventional type of the PR title, such as `kind/fix`.                                                            |
| `area/<part>`    | `clutch labels`                                            | Each workspace package or top folder the PR touches, such as `area/cli`.                                              |
| `size/<S to XL>` | `clutch labels`                                            | The changed lines. Above `pr_size.warn` the run warns, and it never fails.                                            |
| `risk/<tier>`    | `clutch labels`                                            | The paths in `.clutch/risk.yaml`. See [risk](../../apps/cli/README.md#risk).                                          |
| `one-way-door`   | A person                                                   | The change is one-way. See [two-way and one-way doors](../principles/two-way-doors.md).                               |
| `revert`         | `bun run pr revert`                                        | The merged PR's [revert](./operations/rollback.md#revert-a-merged-pull-request) started.                              |
| `drill`          | A person                                                   | Add it to a merged PR before `pr revert` to rehearse a revert. The revert does not count toward the revert metric.    |
| `needs-owner`    | `bun run pr ask`                                           | An issue waits for the owner, when no T3 thread can reach them. The issue holds the question in the fixed form.       |
| `babysit:stuck`  | The [babysitter](../../.agents/skills/babysit-pr/SKILL.md) | A cap or a conflict stopped it. Its `## Babysit log` comment says why, and the session tells the owner in its thread. |
| `babysit:off`    | A person                                                   | The babysitter leaves the PR alone.                                                                                   |

`clutch labels` prints the `kind/`, `area/` and `size/` labels, and `clutch risk`
gives the tier. No job applies them on each push. No job creates the other
labels either: `bun run pr ask`, the babysitter and `pr revert` create the
label that they add. `risk/one-way-door` comes from paths. `one-way-door` is a person's call
about a change that the paths do not show, such as one that breaks a hard
invariant.
