import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { validateWorkflowConfig } from '@/workflow/schema';
import type { WorkflowDefinition } from '@/workflow/schema';

export type DiscoveredWorkflow = {
  readonly name: string;
  readonly file: string;
  readonly relativeFile: string;
};

const machineSuffix = '.machine.ts';

/** Lists all `*.machine.ts` files under `<factoryRoot>/workflows/`, sorted alphabetically. */
export async function listWorkflowFiles(factoryRoot: string): Promise<Array<DiscoveredWorkflow>> {
  const dir = path.join(factoryRoot, 'workflows');
  let entries: Array<string>;
  try {
    entries = await readdir(dir);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return [];
    }
    throw error;
  }
  return entries
    .filter((entry) => entry.endsWith(machineSuffix))
    .toSorted((a, b) => a.localeCompare(b, 'en'))
    .map((entry) => ({
      name: entry.slice(0, -machineSuffix.length),
      file: path.join(dir, entry),
      relativeFile: `workflows/${entry}`,
    }));
}

/** Imports one workflow machine file and validates its exported `workflowConfig`. */
export async function loadWorkflowModule(
  file: string,
  expectedName?: string,
): Promise<{
  readonly config?: WorkflowDefinition;
  readonly problems: Array<{ readonly key: string; readonly reason: string }>;
}> {
  let loaded: Record<string, unknown>;
  try {
    loaded = (await import(pathToFileURL(file).href)) as Record<string, unknown>;
  } catch (error) {
    return {
      problems: [
        {
          key: '',
          reason: `Could not import workflow module: ${error instanceof Error ? error.message : String(error)}`,
        },
      ],
    };
  }
  if (!('workflowConfig' in loaded)) {
    return {
      problems: [
        {
          key: 'workflowConfig',
          reason: 'Workflow machine must export `workflowConfig`.',
        },
      ],
    };
  }
  return validateWorkflowConfig(loaded['workflowConfig'], expectedName);
}

/** Loads a named workflow from `<factoryRoot>/workflows/<name>.machine.ts`. */
export async function loadWorkflowByName(
  factoryRoot: string,
  name: string,
): Promise<WorkflowDefinition> {
  const file = path.join(factoryRoot, 'workflows', `${name}${machineSuffix}`);
  const { config, problems } = await loadWorkflowModule(file, name);
  if (!config) {
    const detail = problems.map((p) => (p.key ? `${p.key}: ${p.reason}` : p.reason)).join('; ');
    throw new Error(`Workflow "${name}" at ${file} is invalid: ${detail}`);
  }
  return config;
}
