# CI credentials

Each credential that CI and delivery use, what it can reach, and why it is not
OIDC. Change a credential only with the owner. `clutch.yaml` records the
`oidc_ci` decision.

The owner decided on 2026-12-01: no GitHub Actions, and all CI runs on local
runners. The release and the deploy run locally with the owner's own login, and
use no Actions secret and no release bot key.

## The owner's own login

| Step                     | Credential                                 | Needs                                     |
| ------------------------ | ------------------------------------------ | ----------------------------------------- |
| `bun run release`        | the `gh` login, or the SSH key of `origin` | the repository admin role to push to main |
| `tools/deploy.ts deploy` | the `gh` login                             | write access to commit statuses           |
| `clutch ruleset --apply` | the `gh` login                             | the repository admin role                 |

The release pushes to `main` through the admin role's bypass in the `main`
ruleset. No deploy key and no app token can push to `main`. See
[releases](./releases.md#release-locally).

## Workflow secrets

No workflow reads a secret. The two that remain, `ci.yml` and `sast.yml`, run
under local CI through act. Agent review, gardening, the security pass,
Renovate, the flake hunt and the weekly digest run on this machine, as local CI
or as T3 scheduled tasks, with the logins above and the host's logged-in Claude
CLI. See [agent review](../agent-review.md) and
[dependencies](./dependencies.md#renovate).

The `CLAUDE_CODE_OAUTH_TOKEN`, `ANTHROPIC_API_KEY`, `CLUTCH_APP_PRIVATE_KEY` and
`CLUTCH_APP_ID` Actions secrets and variables are no longer read. Removing them
from the repository settings is the owner's call.

## Why there is no OIDC

GitHub OIDC replaces a stored secret with a short-lived token from a cloud
provider. CI here deploys to no cloud. A Claude plan token has no OIDC
exchange. A GitHub App has no OIDC login, so its private key is the only way
to mint its tokens. So `oidc_ci` is waived.

Move to OIDC when CI starts to deploy to a cloud. Then replace the waiver with
`oidc_ci: adopted`.
