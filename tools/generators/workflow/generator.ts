import type { Tree } from '@nx/devkit';
import {
  afterWorkflowWrite,
  assertKebab,
  ensureInProofManifest,
  renderWorkflowMachine,
} from '@tools/generators/workflow/render.ts';
import type { WorkflowConfigInput } from '@tools/generators/workflow/render.ts';

export type WorkflowOptions = {
  readonly name: string;
  readonly description?: string;
  readonly execution?: 'parallel' | 'sequential';
  readonly maxRounds?: number;
  readonly step?: string;
  readonly agent?: string;
};

/** Writes a new LemmaScript-verified `factory/workflows/<name>.machine.ts` and registers it in `LemmaScript-files.txt`. */
export function addWorkflow(tree: Tree, options: WorkflowOptions): string {
  const workflowName = options.name.trim();
  const initialStep = (options.step ?? 'run').trim();
  const execution = options.execution ?? 'parallel';
  const maxRounds = options.maxRounds ?? 2;
  assertKebab(workflowName, 'Workflow name');
  assertKebab(initialStep, 'Step name');
  if (!Number.isInteger(maxRounds) || maxRounds < 1) {
    throw new Error(`maxRounds must be an integer >= 1. Got ${maxRounds}.`);
  }
  const machinePath = `factory/workflows/${workflowName}.machine.ts`;
  if (tree.exists(machinePath)) {
    throw new Error(`${machinePath} already exists. Choose another name or use workflow-step.`);
  }
  if (options.agent !== undefined && options.agent.trim() !== '') {
    const agent = options.agent.trim();
    assertKebab(agent, 'Agent name');
    if (tree.exists('factory/agents') && !tree.exists(`factory/agents/${agent}/agent.md`)) {
      throw new Error(`No file factory/agents/${agent}/agent.md.`);
    }
  }
  const config: WorkflowConfigInput = {
    name: workflowName,
    description: options.description?.trim() || `Verified factory workflow for ${workflowName}.`,
    execution,
    maxRounds,
    steps: [
      {
        id: initialStep,
        dependsOn: [],
        required: true,
        ...(options.agent?.trim() ? { agent: options.agent.trim() } : {}),
        prompt: `Execute step ${initialStep} for ${workflowName}. Return WORKFLOW_OUTCOME: pass, fail or cancel.`,
      },
    ],
  };
  tree.write(machinePath, renderWorkflowMachine(config));
  ensureInProofManifest(tree, machinePath);
  return machinePath;
}

/** Creates a verified factory workflow and regenerates its Dafny proof artifacts. */
export function workflowGenerator(tree: Tree, options: WorkflowOptions) {
  const machinePath = addWorkflow(tree, options);
  return afterWorkflowWrite(tree, machinePath);
}
