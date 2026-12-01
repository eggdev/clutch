# CI credentials

Each credential that CI and delivery use, what it can reach, and why it is not
OIDC. Change a credential only with the owner. `clutch.yaml` records the
`oidc_ci` decision.

The owner decided on 2026-12-01: no GitHub Actions, and all CI runs on local
runners. The release and the deploy run locally with the owner's own login, and
use no Actions secret and no release bot key. The other workflows below still
read their secrets until their own PRs remove them.

## The owner's own login

| Step                     | Credential                                 | Needs                                     |
| ------------------------ | ------------------------------------------ | ----------------------------------------- |
| `bun run release`        | the `gh` login, or the SSH key of `origin` | the repository admin role to push to main |
| `tools/deploy.ts deploy` | the `gh` login                             | write access to commit statuses           |
| `clutch ruleset --apply` | the `gh` login                             | the repository admin role                 |

The release pushes to `main` through the admin role's bypass in the `main`
ruleset. No deploy key and no app token can push to `main`. See
[releases](./releases.md#release-locally).

## Secrets that remaining workflows read

| Name                      | Kind                                | Read by                                                                                                                               | Provider                    |
| ------------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| `CLAUDE_CODE_OAUTH_TOKEN` | secret                              | `agent-review.yml`, `gardening.yml`, `security.yml`                                                                                   | Anthropic, Claude plan      |
| `ANTHROPIC_API_KEY`       | secret                              | `agent-review.yml`, `gardening.yml`, `security.yml`                                                                                   | Anthropic, Claude API       |
| `CLUTCH_APP_PRIVATE_KEY`  | secret in the `release` environment | `auto-merge.yml`, `flake-hunt.yml`, `gardening.yml`, `open-pr.yml`, `renovate.yml`, `revert.yml`, `security.yml`, `weekly-digest.yml` | GitHub App, the release bot |
| `CLUTCH_APP_ID`           | variable                            | the same workflows as the key                                                                                                         | GitHub App, the release bot |

The `main` ruleset does not list the release bot, so its token cannot push to
`main` directly. Gardening also grants `id-token: write`, which the Claude
action trades for a Claude GitHub App token. A fork PR gets none of these
secrets.

## Why there is no OIDC

GitHub OIDC replaces a stored secret with a short-lived token from a cloud
provider. CI here deploys to no cloud. A Claude plan token has no OIDC
exchange. A GitHub App has no OIDC login, so its private key is the only way
to mint its tokens. So `oidc_ci` is waived.

Move to OIDC when CI starts to deploy to a cloud. Then replace the waiver with
`oidc_ci: adopted`.
