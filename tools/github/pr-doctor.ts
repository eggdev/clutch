import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { must } from '@tools/github/github';
import { ghStack, ghVersion, pinnedGh, stackExtensionVersion } from '@tools/github/stack';
import type { Run } from '@tools/github/stack';

/** Check pinned GitHub tooling and authentication; repair only the stack extension when requested. */
export async function prDoctor(run: Run, root: string, fix: boolean) {
  const problems: Array<string> = [];
  const mise = await readFile(path.join(root, 'mise.toml'), 'utf-8');
  const pinned = pinnedGh(mise);
  const gh = await run(['gh', '--version']);
  const version = ghVersion(gh.out);
  if (!pinned) {
    problems.push('mise.toml does not pin gh. Add a line such as gh = "2.103.3" under [tools].');
  } else if (version !== pinned) {
    problems.push(
      `gh is ${version ?? 'missing'}, but mise.toml pins ${pinned}. Run: mise install, then use mise exec -- bun run pr.`,
    );
  }
  const auth = await run(['gh', 'auth', 'status']);
  if (!auth.ok) {
    problems.push('gh is not signed in. Run: gh auth login');
  }
  const extensions = await run(['gh', 'extension', 'list']);
  const installed = stackExtensionVersion(extensions.out);
  if (installed !== ghStack.version) {
    if (fix) {
      if (installed) {
        await must(run, ['gh', 'extension', 'remove', ghStack.name]);
      }
      await must(run, ['gh', 'extension', 'install', ghStack.repo, '--pin', ghStack.version]);
    } else {
      problems.push(
        `${ghStack.repo} is ${installed ?? 'not installed'}, not ${ghStack.version}. Run: bun run pr doctor --fix`,
      );
    }
  }
  for (const problem of problems) {
    console.error(problem);
  }
  if (problems.length === 0) {
    console.log(`gh ${version} and ${ghStack.repo} ${ghStack.version} are ready.`);
  }
  return problems.length === 0 ? 0 : 1;
}
