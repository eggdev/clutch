import { readFileSync } from 'node:fs';
import path from 'node:path';

import type { JourneyData } from '@repo/journeys/types/steps';
import { isCore } from '@tools/journeys/core-proof';
import { fieldOf, headerOf } from '@tools/journeys/journeys';
import type { Journey } from '@tools/journeys/journeys';

/**
 * Which journeys prove production after a deploy. Without public mode, they
 * are the core journeys. In public mode (`APP_ACCESS=public`, the variable
 * the API reads), no one signs in, so they are the visitor journeys. See
 * docs/contributing/architecture/request-context.md#public-mode.
 */

const guide = 'See docs/contributing/architecture/request-context.md#public-mode.';

/** Whether the `Actor and platform:` field of a journey's header names a visitor. */
function isVisitor(root: string, journey: Journey) {
  const header = headerOf(readFileSync(path.join(root, journey.file), 'utf-8'));
  return /^an? visitor\b/iu.test(fieldOf(header, 'Actor and platform') ?? '');
}

/** A path of the deployment: it starts with one `/`, so the browser resolves it against the URL under proof. */
const isDeploymentPath = (value: string) => value.startsWith('/') && !value.startsWith('//');

const isJourneyData = (value: unknown): value is JourneyData =>
  typeof value === 'object' && value !== null && 'steps' in value && Array.isArray(value.steps);

/** The steps of a journey in data form, read with `JOURNEY_COMPILE=1`, so the import registers no test. */
async function stepsOf(root: string, journey: Journey) {
  const previous = process.env['JOURNEY_COMPILE'];
  process.env['JOURNEY_COMPILE'] = '1';
  try {
    const loaded: Record<string, unknown> = await import(path.join(root, journey.file));
    const found = Object.values(loaded).filter(isJourneyData);
    return found.length === 1 ? found[0]?.steps : undefined;
  } finally {
    if (previous === undefined) {
      delete process.env['JOURNEY_COMPILE'];
    } else {
      process.env['JOURNEY_COMPILE'] = previous;
    }
  }
}

/**
 * Why a visitor journey would not prove the deployment, if it would not. Its
 * first step opens a path of the deployment, each step that opens a page
 * opens a path of it, and a step asserts what the page shows. So each page
 * that the journey opens comes from the URL under proof, and an unreachable
 * deployment fails the journey.
 */
async function offDeployment(root: string, journey: Journey): Promise<Array<string>> {
  const steps = await stepsOf(root, journey);
  if (steps === undefined) {
    return [
      `${journey.file}: it must export one journey(...) call, so the proof can read its steps.`,
    ];
  }
  const problems: Array<string> = [];
  const [first] = steps;
  if (first?.do !== 'open' || !isDeploymentPath(first.path)) {
    problems.push(
      `${journey.file}: its first step must open a path of the deployment, such as open('/').`,
    );
  }
  for (const step of steps) {
    if (step.do === 'open' && !isDeploymentPath(step.path)) {
      problems.push(
        `${journey.file}: it opens ${step.path}, which is not a path of the deployment.`,
      );
    }
  }
  if (!steps.some((step) => step.do === 'see' || step.do === 'outcome')) {
    problems.push(
      `${journey.file}: it asserts nothing that the deployment shows. Add a see(...) step.`,
    );
  }
  return problems;
}

/**
 * The journeys that prove production, or why none can. `env` is the
 * environment of the run. In public mode, each visitor journey must prove
 * the deployment, or the proof fails. Exported for the runner and its tests.
 */
export async function productionJourneys(
  root: string,
  found: ReadonlyArray<Journey>,
  env: Readonly<Record<string, string | undefined>>,
): Promise<Array<Journey> | string> {
  if (env['APP_ACCESS'] !== 'public') {
    const core = found.filter((journey) => isCore(root, journey));
    return core.length > 0
      ? core
      : 'No core journey exists, so production has no proof. Add a journey with a `Core:` line.';
  }
  const visitors = found.filter((journey) => isVisitor(root, journey));
  if (visitors.length === 0) {
    return `APP_ACCESS=public, and no journey header has an \`Actor and platform: a visitor\` field, so production has no proof. Add a visitor journey. ${guide}`;
  }
  const reasons = await Promise.all(visitors.map((journey) => offDeployment(root, journey)));
  const problems = reasons.flat();
  return problems.length > 0 ? [...problems, guide].join('\n') : visitors;
}
