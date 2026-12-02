import path from 'node:path';

import { loadClutchConfig } from '@/clutch-config/load';
import type { ClutchConfig } from '@/clutch-config/schema';

/**
 * The setup that a new checkout runs when `clutch.yaml` has no `worktree`
 * block. mise refuses a config file in a folder it has not seen, and the new
 * checkout's `mise.toml` comes from the same repository, so it is trusted
 * first. The install also installs the git hooks.
 */
export const defaultSetup = ['mise trust --quiet', 'mise exec -- bun install'];

/** The command that `clutch worktree new --check` runs when `worktree.check` is not set. */
export const defaultCheck = 'mise exec -- bun run validate';

export type WorktreeSettings = {
  /** The absolute folder that holds the task checkouts. */
  readonly root: string;
  readonly copy: ReadonlyArray<string>;
  readonly setup: ReadonlyArray<string>;
  readonly check: string;
  /** The branch namespace before `/`, from `pr.branchPrefix` or `project` in `clutch.yaml`. */
  readonly branchNamespace: string;
};

/**
 * Derives the branch namespace for a project from `clutch.yaml`:
 * `pr.branchPrefix` before its last `/`, else the sanitized `project` name, else `clutch`.
 */
export function branchNamespaceOf(
  config: Pick<ClutchConfig, 'project' | 'pr'> | undefined,
): string {
  const explicit = config?.pr?.branchPrefix;
  if (explicit) {
    const slash = explicit.lastIndexOf('/');
    if (slash > 0) {
      return explicit.slice(0, slash);
    }
  }
  const project = config?.project
    .toLowerCase()
    .replaceAll(/[^a-z0-9._-]+/gu, '-')
    .replaceAll(/^-+|-+$/gu, '');
  return project || 'clutch';
}

/**
 * The `worktree` block of `clutch.yaml` at `repoRoot`, with its paths resolved.
 * Without a block, the checkouts go in `../<repo>.worktrees`, nothing is
 * copied, the setup installs the dependencies, and the check is `validate`.
 */
export async function worktreeSettings(repoRoot: string): Promise<WorktreeSettings> {
  const loaded = await loadClutchConfig(repoRoot);
  if (loaded.kind === 'invalid') {
    throw new Error(
      `clutch.yaml is not valid: ${loaded.errors.map((error) => `${error.path}: ${error.message}`).join('; ')}`,
    );
  }
  const config = loaded.kind === 'loaded' ? loaded.config : undefined;
  const branchNamespace = branchNamespaceOf(config);
  const block = config?.worktree;
  if (!block) {
    return {
      root: path.resolve(repoRoot, '..', `${path.basename(repoRoot)}.worktrees`),
      copy: [],
      setup: defaultSetup,
      check: defaultCheck,
      branchNamespace,
    };
  }
  return {
    root: path.resolve(repoRoot, block.root),
    copy: block.copy,
    setup: block.setup,
    check: block.check ?? defaultCheck,
    branchNamespace,
  };
}
