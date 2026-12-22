import path from 'node:path';
import { parseArgs } from 'node:util';

import { commandResult } from '@/command-result';
import { designAudit } from '@/design-audit';
import * as DesignContext from '@/design-context';
import type { DesignPlatform, DesignTask } from '@/design-context';
import * as DesignContextFormat from '@/design-context-format';

function parsePlatform(value: string): DesignPlatform {
  if (value === 'web' || value === 'native' || value === 'all') {
    return value;
  }
  throw new Error(`Invalid --platform "${value}". Use web, native, or all.`);
}

function parseTask(value: string): DesignTask {
  if (value === 'edit' || value === 'propose' || value === 'review') {
    return value;
  }
  throw new Error(`Invalid --task "${value}". Use edit, propose, or review.`);
}

function runContext(
  root: string,
  values: {
    json?: boolean;
    surface?: string;
    screen?: string;
    archetype?: string;
    platform?: string;
    task?: string;
  },
) {
  const pack = DesignContext.compileDesignContext(root, {
    ...(values.surface === undefined ? {} : { surface: values.surface }),
    ...(values.screen === undefined ? {} : { screen: values.screen }),
    ...(values.archetype === undefined ? {} : { archetype: values.archetype }),
    platform: parsePlatform(values.platform ?? 'all'),
    task: parseTask(values.task ?? 'edit'),
  });
  console.log(values.json ? JSON.stringify(pack) : DesignContextFormat.formatDesignContext(pack));
  return 0;
}

async function run(args: string[], cwd: string) {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      root: { type: 'string' },
      json: { type: 'boolean' },
      surface: { type: 'string' },
      screen: { type: 'string' },
      archetype: { type: 'string' },
      platform: { type: 'string' },
      task: { type: 'string' },
    },
  });
  const root = path.resolve(cwd, values.root ?? '.');
  const subcommand = positionals[0];
  if (positionals.length === 1 && subcommand === 'context') {
    return runContext(root, values);
  }
  if (positionals.length !== 1 || subcommand !== 'audit') {
    throw new Error(
      'Usage: clutch design audit [--root DIR] [--json] | clutch design context [--surface NAME] [--screen PATH] [--archetype ID] [--platform web|native|all] [--task edit|propose|review] [--root DIR] [--json]',
    );
  }
  const report = await designAudit(root);
  if (values.json) {
    console.log(JSON.stringify(report));
    return 0;
  }
  const { coverage } = report;
  console.log(
    `Design audit · ${coverage.guidance} guidance files, ${coverage.implementation} source files, ${coverage.tests} tests, ${coverage.skipped} skipped`,
  );
  console.log('Project declarations to preserve');
  for (const item of report.invariants) {
    console.log(`  ${item.file}:${item.line}  ${item.id ? `${item.id} · ` : ''}${item.summary}`);
    for (const doc of item.docs ?? []) {
      console.log(`    ${doc}`);
    }
    if (item.journey) {
      console.log(`    ${item.journey}  ${item.proof?.join(', ')}`);
    }
  }
  console.log(`Potential conflicts to verify (${report.findings.length})`);
  for (const item of report.findings) {
    console.log(`  ${item.file}:${item.line}  ${item.id} (${item.source})  ${item.remedy}`);
  }
  console.log('Example test references to inspect');
  for (const item of report.evidence) {
    console.log(`  ${item.file}:${item.line}  ${item.topic}`);
  }
  for (const gap of report.gaps) {
    console.log(`Gap · ${gap}`);
  }
  for (const step of report.review) {
    console.log(step);
  }
  return 0;
}

/** Reports local guidance and evidence without modifying a consuming project. */
export function designCommand(args: string[], cwd: string) {
  return commandResult(() => run(args, cwd), args.includes('--json'));
}
