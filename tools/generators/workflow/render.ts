import { execFileSync } from 'node:child_process';
import { existsSync, unlinkSync } from 'node:fs';
import path from 'node:path';

import type { Tree } from '@nx/devkit';
import { names } from '@nx/devkit';
import ts from 'typescript';

export type WorkflowStepInput = {
  readonly id: string;
  readonly dependsOn: ReadonlyArray<string>;
  readonly required: boolean;
  readonly description?: string;
  readonly agent?: string;
  readonly skill?: string;
  readonly command?: ReadonlyArray<string>;
  readonly prompt?: string;
};

export type WorkflowConfigInput = {
  readonly name: string;
  readonly description: string;
  readonly execution: 'parallel' | 'sequential';
  readonly maxRounds: number;
  readonly steps: ReadonlyArray<WorkflowStepInput>;
};

const kebab = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u;

export function assertKebab(value: string, label: string) {
  if (!kebab.test(value)) {
    throw new Error(
      `${label} must be lowercase kebab case, such as "security-review". Got "${value}".`,
    );
  }
}

const fieldName = (stepId: string) => names(stepId).propertyName;

function escapeSingle(text: string) {
  return text.replaceAll('\\', '\\\\').replaceAll("'", "\\'").replaceAll('\n', '\\n');
}

function renderStepConfig(step: WorkflowStepInput): string {
  const fields: Array<string> = [
    `id: '${escapeSingle(step.id)}'`,
    `dependsOn: [${step.dependsOn.map((dep) => `'${escapeSingle(dep)}'`).join(', ')}]`,
    `required: ${step.required ? 'true' : 'false'}`,
  ];
  if (step.description) {
    fields.push(`description: '${escapeSingle(step.description)}'`);
  }
  if (step.agent) {
    fields.push(`agent: '${escapeSingle(step.agent)}'`);
  }
  if (step.skill) {
    fields.push(`skill: '${escapeSingle(step.skill)}'`);
  }
  if (step.command && step.command.length > 0) {
    fields.push(`command: [${step.command.map((part) => `'${escapeSingle(part)}'`).join(', ')}]`);
  }
  if (step.prompt) {
    fields.push(`prompt: '${escapeSingle(step.prompt)}'`);
  }
  return `    {\n      ${fields.join(',\n      ')},\n    }`;
}

/**
 * Renders one canonical, self-contained LemmaScript-verified factory workflow file.
 * Both `@tools/generators:workflow` and `@tools/generators:workflow-step` use this
 * single renderer so there is never a redundant YAML/JSON workflow spec.
 */
export function renderWorkflowMachine(config: WorkflowConfigInput): string {
  const wf = names(config.name);
  const P = wf.className;
  const stepUnion = config.steps.map((s) => `'${escapeSingle(s.id)}'`).join(' | ');
  const stateFields = config.steps
    .map((s) => `  readonly ${fieldName(s.id)}: ${P}StepStatus;`)
    .join('\n');
  const pendingFields = config.steps.map((s) => `    ${fieldName(s.id)}: 'pending',`).join('\n');
  const pendingEnsures = config.steps
    .map((s) => `\\result.${fieldName(s.id)} === 'pending'`)
    .join(' && ');
  const requiredSteps = config.steps.filter((s) => s.required);
  const requiredResultExpr = requiredSteps
    .map((s) => `\\result.${fieldName(s.id)} === 'pass'`)
    .join(' && ');
  const setStepFields = config.steps
    .map(
      (s) =>
        `    ${fieldName(s.id)}: step === '${escapeSingle(s.id)}' ? value : state.${fieldName(s.id)},`,
    )
    .join('\n');
  const prereqChecks = config.steps
    .filter((s) => s.dependsOn.length > 0)
    .map((s) => {
      const checks = s.dependsOn.map((dep) => `state.${fieldName(dep)} !== 'pass'`).join(' || ');
      return `  if (step === '${escapeSingle(s.id)}' && (${checks})) {\n    return false;\n  }`;
    })
    .join('\n');
  const completeExpr = requiredSteps.map((s) => `next.${fieldName(s.id)} === 'pass'`).join(' && ');

  const configSteps = config.steps.map(renderStepConfig).join(',\n');

  return [
    '/** Ternary outcome returned by every workflow step. */',
    `export type ${P}Outcome = 'pass' | 'fail' | 'cancel';`,
    `export type ${P}StepStatus = 'pending' | 'pass' | 'fail' | 'cancel';`,
    `export type ${P}StepId = ${stepUnion};`,
    `export type ${P}Status = 'running' | 'passed' | 'failed' | 'cancelled';`,
    '',
    `export type ${P}State = {`,
    `  readonly status: ${P}Status;`,
    '  readonly revision: number;',
    '  readonly round: number;',
    '  readonly maxRounds: number;',
    stateFields,
    '};',
    '',
    '//@ skip',
    'export const workflowConfig = {',
    `  name: '${escapeSingle(config.name)}',`,
    `  description: '${escapeSingle(config.description)}',`,
    `  execution: '${config.execution}',`,
    `  maxRounds: ${config.maxRounds},`,
    '  steps: [',
    `${configSteps},`,
    '  ],',
    '} as const;',
    '',
    `/** Updates one step field on \`state\` without altering other steps. */`,
    `function set${P}Step(state: ${P}State, step: ${P}StepId, value: ${P}StepStatus): ${P}State {`,
    '  //@ verify',
    '  //@ pure',
    '  return {',
    '    ...state,',
    setStepFields,
    '  };',
    '}',
    '',
    ...(prereqChecks
      ? [
          `/** Whether every prerequisite of \`step\` has passed on the current revision. */`,
          `function canPass${P}Step(state: ${P}State, step: ${P}StepId): boolean {`,
          '  //@ verify',
          '  //@ pure',
          prereqChecks,
          '  return true;',
          '}',
          '',
        ]
      : []),
    `/** Creates the initial ${config.name} workflow state. */`,
    `export function initial${P}State(maxRounds: number): ${P}State {`,
    '  //@ verify',
    '  //@ pure',
    '  //@ requires maxRounds >= 1',
    "  //@ ensures \\result.status === 'running' && \\result.revision === 1 && \\result.round === 1 && \\result.round <= \\result.maxRounds",
    `  //@ ensures ${pendingEnsures}`,
    '  return {',
    "    status: 'running',",
    '    revision: 1,',
    '    round: 1,',
    '    maxRounds,',
    pendingFields,
    '  };',
    '}',
    '',
    `/** Transitions the \`${config.name}\` workflow on one step outcome. */`,
    `export function transition${P}(`,
    `  state: ${P}State,`,
    `  step: ${P}StepId,`,
    `  outcome: ${P}Outcome,`,
    `): ${P}State {`,
    '  //@ verify',
    '  //@ pure',
    '  //@ requires state.round >= 1 && state.round <= state.maxRounds',
    "  //@ ensures state.status !== 'running' ==> \\result === state",
    "  //@ ensures state.status === 'running' && outcome === 'cancel' ==> \\result.status === 'cancelled'",
    `  //@ ensures state.status === 'running' && \\result.status === 'passed' ==> (${requiredResultExpr})`,
    `  //@ ensures state.status === 'running' && outcome === 'fail' && state.round < state.maxRounds ==> (\\result.status === 'running' && \\result.round === state.round + 1 && \\result.revision === state.revision + 1 && ${pendingEnsures})`,
    "  //@ ensures state.status === 'running' && outcome === 'fail' && state.round >= state.maxRounds ==> \\result.status === 'failed'",
    "  if (state.status !== 'running') {",
    '    return state;',
    '  }',
    "  if (outcome === 'cancel') {",
    `    return { ...set${P}Step(state, step, 'cancel'), status: 'cancelled' };`,
    '  }',
    "  if (outcome === 'fail') {",
    '    if (state.round < state.maxRounds) {',
    '      return {',
    "        status: 'running',",
    '        revision: state.revision + 1,',
    '        round: state.round + 1,',
    '        maxRounds: state.maxRounds,',
    pendingFields.replaceAll(/^ {4}/gmu, '        '),
    '      };',
    '    }',
    `    return { ...set${P}Step(state, step, 'fail'), status: 'failed' };`,
    '  }',
    ...(prereqChecks ? [`  if (!canPass${P}Step(state, step)) {\n    return state;\n  }`] : []),
    `  const next = set${P}Step(state, step, 'pass');`,
    `  const nextStatus: ${P}Status = ${completeExpr} ? 'passed' : 'running';`,
    '  return { ...next, status: nextStatus };',
    '}',
    '',
  ].join('\n');
}

/** Evaluates a TypeScript AST literal expression (string, number, boolean, array, plain object). */
function evalLiteral(node: ts.Expression): unknown {
  if (ts.isAsExpression(node) || ts.isParenthesizedExpression(node)) {
    return evalLiteral(node.expression);
  }
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    return node.text;
  }
  if (ts.isNumericLiteral(node)) {
    return Number(node.text);
  }
  if (node.kind === ts.SyntaxKind.TrueKeyword) {
    return true;
  }
  if (node.kind === ts.SyntaxKind.FalseKeyword) {
    return false;
  }
  if (ts.isArrayLiteralExpression(node)) {
    return node.elements.map((el) => evalLiteral(el));
  }
  if (ts.isObjectLiteralExpression(node)) {
    const out: Record<string, unknown> = {};
    for (const prop of node.properties) {
      if (ts.isPropertyAssignment(prop)) {
        const key =
          ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name) ? prop.name.text : '';
        if (key) {
          out[key] = evalLiteral(prop.initializer);
        }
      }
    }
    return out;
  }
  throw new Error(`Unsupported expression in workflowConfig: ${node.getText()}`);
}

/** Extracts `workflowConfig` from an existing `<name>.machine.ts` source string using the TS AST. */
export function parseWorkflowConfigSource(source: string, file: string): WorkflowConfigInput {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  for (const stmt of sf.statements) {
    if (!ts.isVariableStatement(stmt)) {
      continue;
    }
    for (const decl of stmt.declarationList.declarations) {
      if (ts.isIdentifier(decl.name) && decl.name.text === 'workflowConfig' && decl.initializer) {
        return evalLiteral(decl.initializer) as WorkflowConfigInput;
      }
    }
  }
  throw new Error(`${file} does not export \`workflowConfig\`.`);
}

/** Ensures `entryPath` is listed once (sorted) in `LemmaScript-files.txt`. */
export function ensureInProofManifest(tree: Tree, entryPath: string) {
  const manifest = 'LemmaScript-files.txt';
  const existing = tree.read(manifest, 'utf-8') ?? '';
  const lines = existing
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  if (!lines.includes(entryPath)) {
    lines.push(entryPath);
  }
  lines.sort((a, b) => a.localeCompare(b, 'en'));
  tree.write(manifest, `${lines.join('\n')}\n`);
}

/** Formats the workflow file and regenerates its Dafny `.dfy` and `.dfy.gen` proofs. */
export function afterWorkflowWrite(tree: Tree, machinePath: string) {
  return () => {
    const abs = path.join(tree.root, machinePath);
    execFileSync('bun', ['x', 'oxfmt', machinePath], { cwd: tree.root, stdio: 'inherit' });
    const stem = abs.slice(0, -'.ts'.length);
    for (const suffix of ['.dfy', '.dfy.gen']) {
      const artifact = `${stem}${suffix}`;
      if (existsSync(artifact)) {
        unlinkSync(artifact);
      }
    }
    execFileSync('bun', ['x', 'lsc', 'gen', '--backend=dafny', machinePath], {
      cwd: tree.root,
      stdio: 'inherit',
    });
  };
}
