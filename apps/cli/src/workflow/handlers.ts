import { Data, Effect } from 'effect';

import { buildPrompt, loadAgent, readIssueFile, readPull } from '@/agent/prompt';
import { runAgent } from '@/agent/run';
import type { Gh } from '@/doctor/remote';
import type { Outcome } from '@/workflow/kernel.machine';
import type { StepHandler, StepHandlerMap, StepOutcomeResult } from '@/workflow/runner';
import type { WorkflowDefinition, WorkflowStepDefinition } from '@/workflow/schema';

/** Raised when executing a workflow step command or agent fails unexpectedly. */
export class StepExecutionError extends Data.TaggedError('StepExecutionError')<{
  readonly stepId: string;
  readonly message: string;
}> {}

/**
 * Parses a ternary outcome (`pass`, `fail`, `cancel`) from step stdout, falling back
 * to exit code (`0 => pass`, non-zero => `fail`).
 */
export function parseStepOutcome(stdout: string, exitCode: number): StepOutcomeResult {
  const marker = /^WORKFLOW_OUTCOME:\s*(pass|fail|cancel)(?:\s+(.+))?$/imu.exec(stdout);
  if (marker) {
    const outcome = marker[1]?.toLowerCase() as Outcome;
    const note = marker[2]?.trim();
    return note ? { outcome, note } : { outcome };
  }
  return { outcome: exitCode === 0 ? 'pass' : 'fail' };
}

export type HandlerBuilderOptions = {
  readonly factoryRoot: string;
  readonly projectRoot: string;
  readonly dryRun?: boolean;
  readonly gh?: Gh;
  readonly repo?: string;
  readonly env?: Record<string, string | undefined>;
};

function commandHandler(
  step: WorkflowStepDefinition,
  env: Record<string, string | undefined>,
): StepHandler<StepExecutionError> {
  return (context) =>
    Effect.tryPromise({
      try: async () => {
        const cmd = step.command;
        if (!cmd || cmd.length === 0) {
          throw new Error(`Step "${step.id}" has an empty command.`);
        }
        const proc = Bun.spawn([...cmd], {
          cwd: context.root,
          env: {
            ...env,
            CLUTCH_WORKFLOW: context.workflow,
            CLUTCH_WORKFLOW_STEP: context.stepId,
            CLUTCH_WORKFLOW_ROUND: String(context.round),
            CLUTCH_WORKFLOW_REVISION: String(context.revision),
            ...(context.issue === undefined ? {} : { CLUTCH_ISSUE: context.issue }),
            ...(context.pr === undefined ? {} : { CLUTCH_PR: String(context.pr) }),
          },
          stdout: 'pipe',
          stderr: 'inherit',
        });
        const [stdout, exitCode] = await Promise.all([
          new Response(proc.stdout).text(),
          proc.exited,
        ]);
        return parseStepOutcome(stdout, exitCode);
      },
      catch: (error) =>
        new StepExecutionError({
          stepId: step.id,
          message: error instanceof Error ? error.message : String(error),
        }),
    });
}

function agentHandler(
  step: WorkflowStepDefinition,
  options: HandlerBuilderOptions,
): StepHandler<StepExecutionError> {
  return (context) =>
    Effect.tryPromise({
      try: async () => {
        const agentName = step.agent;
        if (!agentName) {
          throw new Error(`Step "${step.id}" has no agent configured.`);
        }
        const agent = await loadAgent(options.factoryRoot, agentName);
        const issue = context.issue
          ? await readIssueFile(options.projectRoot, context.issue)
          : undefined;
        const pull =
          context.pr !== undefined && options.gh && options.repo
            ? await readPull(options.gh, options.repo, context.pr)
            : undefined;
        const basePrompt = buildPrompt(agent, {
          ...(issue === undefined ? {} : { issue }),
          ...(pull === undefined ? {} : { pull }),
        });
        const stepHeader = [
          `## Workflow step: ${context.workflow}/${context.stepId} (round ${context.round}/${context.maxRounds}, revision ${context.revision})`,
          step.skill ? `Use skill: ${step.skill}` : '',
          step.prompt ?? '',
          'Return exit code 0 for pass or non-zero for fail.',
        ]
          .filter(Boolean)
          .join('\n\n');
        const exitCode = await runAgent({
          agent,
          prompt: `${stepHeader}\n\n${basePrompt}`,
          root: context.root,
          env: options.env ?? process.env,
        });
        const outcome: Outcome = exitCode === 0 ? 'pass' : 'fail';
        return { outcome };
      },
      catch: (error) =>
        new StepExecutionError({
          stepId: step.id,
          message: error instanceof Error ? error.message : String(error),
        }),
    });
}

/** Builds default Effect handlers for every step in `definition`. */
export function buildDefaultHandlers(
  definition: WorkflowDefinition,
  options: HandlerBuilderOptions,
): StepHandlerMap<string, StepExecutionError> {
  const entries = definition.steps.map((step): [string, StepHandler<StepExecutionError>] => {
    if (options.dryRun) {
      return [step.id, () => Effect.succeed({ outcome: 'pass', note: 'dry-run' })];
    }
    if (step.command && step.command.length > 0) {
      return [step.id, commandHandler(step, options.env ?? process.env)];
    }
    if (step.agent) {
      return [step.id, agentHandler(step, options)];
    }
    return [
      step.id,
      () =>
        Effect.fail(
          new StepExecutionError({
            stepId: step.id,
            message: `Step "${step.id}" in workflow "${definition.name}" defines neither an \`agent\` nor a \`command\`. Supply a custom handler or run with --dry-run.`,
          }),
        ),
    ];
  });
  return Object.fromEntries(entries);
}
