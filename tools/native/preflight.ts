import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

import { nativeApps } from '@tools/apps';
import type { BuildConfiguration } from '@tools/native/build-identity';
import { DeviceHostError } from '@tools/native/device-host';
import type { Platform } from '@tools/native/device-host';
import {
  checkBuildHost,
  checkDeviceHost,
  checkFingerprint,
  checkMetro,
} from '@tools/native/preflight-checks';
import type {
  PreflightCheck,
  PreflightOptions,
  RunnerNativeConfig,
} from '@tools/native/preflight-checks';

const defaultMinFreeGb = 10;

function resolveRunnerFile(root: string, runnerName?: string): string | null {
  const runnersDir = path.join(root, 'factory', 'runners');
  if (runnerName) {
    return path.join(runnersDir, `${runnerName}.yaml`);
  }
  if (!existsSync(runnersDir)) {
    return null;
  }
  const files = readdirSync(runnersDir).filter((name) => name.endsWith('.yaml'));
  return files.length === 1 && files[0] ? path.join(runnersDir, files[0]) : null;
}

/** Reads `native_build` and `device_host` from `factory/runners/<name>.yaml` if present. */
function readRunnerNativeConfig(root: string, runnerName?: string): RunnerNativeConfig {
  const file = resolveRunnerFile(root, runnerName);
  if (!file || !existsSync(file)) {
    return { strategy: 'local-mac', minFreeGb: defaultMinFreeGb, deviceHostKind: 't3-code' };
  }
  const parsed = Bun.YAML.parse(readFileSync(file, 'utf-8')) as {
    native_build?: {
      strategy?: unknown;
      profile?: unknown;
      build_volume?: unknown;
      min_free_gb?: unknown;
    };
    device_host?: { kind?: unknown };
  } | null;
  const build = parsed?.native_build;
  const strategy = build?.strategy === 'eas' ? 'eas' : 'local-mac';
  const minFreeGb =
    typeof build?.min_free_gb === 'number' && build.min_free_gb >= 1
      ? build.min_free_gb
      : defaultMinFreeGb;
  const kind = parsed?.device_host?.kind;
  const deviceHostKind = kind === 'simlock' || kind === 'local' ? kind : 't3-code';
  return {
    strategy,
    ...(typeof build?.profile === 'string' ? { profile: build.profile } : {}),
    ...(typeof build?.build_volume === 'string' ? { buildVolume: build.build_volume } : {}),
    minFreeGb,
    deviceHostKind,
  };
}

/** Runs all native preflight checks and returns structured results. */
export async function runNativePreflight(options: PreflightOptions): Promise<{
  readonly ok: boolean;
  readonly checks: ReadonlyArray<PreflightCheck>;
}> {
  const apps = nativeApps(options.root);
  if (apps.length === 0) {
    return { ok: true, checks: [] };
  }
  const app = options.app ?? apps[0];
  if (!app || !apps.includes(app)) {
    throw new DeviceHostError(`Name one native app: ${apps.join(', ')}.`);
  }
  const platform: Platform = options.platform ?? 'ios';
  const configuration: BuildConfiguration = options.configuration ?? 'Debug';
  const appRoot = path.join(options.root, 'apps', app);
  const runnerConfig = readRunnerNativeConfig(options.root, options.runnerName);
  const checks: Array<PreflightCheck> = [
    ...(await checkBuildHost(options.root, appRoot, runnerConfig, options)),
    await checkFingerprint(options.root, appRoot, platform, options),
    await checkMetro(configuration, options),
  ];
  const deviceCheck = checkDeviceHost(runnerConfig, options);
  if (deviceCheck) {
    checks.push(deviceCheck);
  }
  return { ok: checks.every((check) => check.status !== 'fail'), checks };
}

/** CLI entry point for `bun run native:preflight`. */
export async function nativePreflightCli(
  root: string,
  args: Array<string>,
  overrides: Partial<PreflightOptions> = {},
): Promise<number> {
  const log = overrides.log ?? console.log;
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      platform: { type: 'string', default: 'ios' },
      configuration: { type: 'string', default: 'Debug' },
      runner: { type: 'string' },
      'require-metro': { type: 'boolean', default: false },
      device: { type: 'boolean', default: false },
      json: { type: 'boolean', default: false },
    },
  });
  if (values.platform !== 'ios' && values.platform !== 'android') {
    log('Pass --platform ios or --platform android.');
    return 1;
  }
  if (values.configuration !== 'Debug' && values.configuration !== 'Release') {
    log('Pass --configuration Debug or --configuration Release.');
    return 1;
  }
  try {
    const result = await runNativePreflight({
      ...overrides,
      root,
      ...(positionals[0] ? { app: positionals[0] } : {}),
      platform: values.platform,
      configuration: values.configuration,
      ...(values.runner ? { runnerName: values.runner } : {}),
      requireMetro: values['require-metro'],
      requireDevice: values.device,
    });
    if (values.json) {
      log(JSON.stringify(result, null, 2));
    } else if (result.checks.length === 0) {
      log('No native app in this repository. Preflight skipped.');
    } else {
      for (const check of result.checks) {
        log(`[${check.status}] ${check.id}: ${check.detail}`);
        if (check.fix) {
          log(`  Fix: ${check.fix}`);
        }
      }
    }
    return result.ok ? 0 : 1;
  } catch (error) {
    log(error instanceof Error ? error.message : String(error));
    return 1;
  }
}

if (import.meta.main) {
  process.exitCode = await nativePreflightCli(process.cwd(), process.argv.slice(2));
}
