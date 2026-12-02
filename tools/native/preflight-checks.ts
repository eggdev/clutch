import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { expoFingerprint, recordName } from '@tools/native/build';
import type { Fingerprint, FingerprintTool } from '@tools/native/build';
import type { BuildConfiguration } from '@tools/native/build-identity';
import { buildMachineOf, remote, spawnRunner } from '@tools/native/build-machine';
import type { BuildMachine, Runner } from '@tools/native/build-machine';
import { agentDeviceOf, poolHost } from '@tools/native/device-host';
import type { DeviceHost, Platform } from '@tools/native/device-host';

/** One check performed during native preflight. */
export type PreflightCheck = {
  readonly id: 'build-host' | 'disk-space' | 'fingerprint' | 'metro' | 'device-host';
  readonly status: 'pass' | 'warn' | 'fail';
  readonly detail: string;
  readonly fix?: string;
};

/** Declarative native routing read from `factory/runners/<name>.yaml`. */
export type RunnerNativeConfig = {
  readonly strategy: 'eas' | 'local-mac';
  readonly profile?: string;
  readonly buildVolume?: string;
  readonly minFreeGb: number;
  readonly deviceHostKind: 'simlock' | 't3-code' | 'local';
};

export type PreflightOptions = {
  readonly root: string;
  readonly app?: string;
  readonly platform?: Platform;
  readonly configuration?: BuildConfiguration;
  readonly runnerName?: string;
  readonly requireMetro?: boolean;
  readonly requireDevice?: boolean;
  readonly metroPort?: number;
  readonly minFreeGb?: number;
  readonly env?: NodeJS.ProcessEnv;
  readonly runner?: Pick<Runner, 'capture'>;
  readonly machine?: () => BuildMachine;
  readonly fingerprintTool?: (appRoot: string) => Promise<FingerprintTool>;
  readonly probeMetro?: (url: string) => Promise<string | null>;
  readonly host?: () => DeviceHost;
  readonly log?: (line: string) => void;
};

const defaultMetroPort = 8081;

/** Parses POSIX `df -kP <path>` output into available GiB, or null when unparseable. */
export function parseDfAvailableGb(stdout: string): number | null {
  const lines = stdout
    .trim()
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  const data = lines.at(-1);
  if (!data) {
    return null;
  }
  const columns = data.split(/\s+/u);
  const availableKb = Number(columns[3]);
  if (!Number.isFinite(availableKb) || availableKb < 0) {
    return null;
  }
  return Math.round((availableKb / (1024 * 1024)) * 10) / 10;
}

/** Checks EAS or local-mac build host reachability and build-volume disk space. */
export async function checkBuildHost(
  root: string,
  appRoot: string,
  config: RunnerNativeConfig,
  options: PreflightOptions,
): Promise<Array<PreflightCheck>> {
  const runner = options.runner ?? spawnRunner;
  const minFreeGb = options.minFreeGb ?? config.minFreeGb;
  if (config.strategy === 'eas') {
    const easConfig = path.join(appRoot, 'eas.json');
    if (!existsSync(easConfig)) {
      return [
        {
          id: 'build-host',
          status: 'fail',
          detail: `EAS build strategy is configured, but ${path.relative(root, easConfig)} is missing.`,
          fix: `Create ${path.relative(root, easConfig)} with your EAS build profile (for example ${config.profile ?? 'development-simulator'}).`,
        },
      ];
    }
    const cli = await runner.capture(['eas', '--version'], { cwd: appRoot });
    if (cli.code !== 0) {
      return [
        {
          id: 'build-host',
          status: 'fail',
          detail: `EAS CLI is not available on PATH (${cli.stderr.trim() || `exit ${cli.code}`}).`,
          fix: 'Install eas-cli (`bun add -g eas-cli`) or switch runner native_build.strategy to local-mac.',
        },
      ];
    }
    return [
      {
        id: 'build-host',
        status: 'pass',
        detail: `EAS ready (${cli.stdout.trim() || 'installed'}, ${path.relative(root, easConfig)} present).`,
      },
    ];
  }
  let machine: BuildMachine;
  try {
    machine = (options.machine ?? buildMachineOf)(options.env);
  } catch (error) {
    return [
      {
        id: 'build-host',
        status: 'fail',
        detail: error instanceof Error ? error.message : String(error),
        fix: 'Write ~/.config/clutch/build-machine.json with { "ssh": "<host>", "root": "<absolute folder>" }.',
      },
    ];
  }
  const volume = config.buildVolume ?? machine.root;
  const probe = await runner.capture(remote(machine.ssh, `df -kP "${volume}"`), { cwd: root });
  if (probe.code !== 0) {
    return [
      {
        id: 'build-host',
        status: 'fail',
        detail: `Build host ${machine.ssh} could not be reached or ${volume} does not exist: ${probe.stderr.trim() || `exit ${probe.code}`}.`,
        fix: `Verify \`ssh ${machine.ssh} true\` and ensure ${volume} is mounted on the build machine.`,
      },
    ];
  }
  const freeGb = parseDfAvailableGb(probe.stdout);
  if (freeGb === null) {
    return [
      { id: 'build-host', status: 'pass', detail: `Build host ${machine.ssh} reachable.` },
      {
        id: 'disk-space',
        status: 'warn',
        detail: `Could not parse free disk space from df output on ${volume}.`,
      },
    ];
  }
  if (freeGb < minFreeGb) {
    return [
      { id: 'build-host', status: 'pass', detail: `Build host ${machine.ssh} reachable.` },
      {
        id: 'disk-space',
        status: 'fail',
        detail: `Build volume ${volume} on ${machine.ssh} has ${freeGb} GiB free (minimum ${minFreeGb} GiB).`,
        fix: `Free space under ${machine.root} (prune stale work/ or old artifacts/) or point build-machine.json root to an external volume.`,
      },
    ];
  }
  return [
    { id: 'build-host', status: 'pass', detail: `Build host ${machine.ssh} reachable.` },
    {
      id: 'disk-space',
      status: 'pass',
      detail: `Build volume ${volume} has ${freeGb} GiB free (minimum ${minFreeGb} GiB).`,
    },
  ];
}

/** Verifies committed `native-fingerprint.json` matches current native inputs. */
export async function checkFingerprint(
  root: string,
  appRoot: string,
  platform: Platform,
  options: PreflightOptions,
): Promise<PreflightCheck> {
  const file = path.join(appRoot, recordName);
  const rel = path.relative(root, file);
  if (!existsSync(file)) {
    return {
      id: 'fingerprint',
      status: 'fail',
      detail: `${rel} is missing.`,
      fix: `Run \`mise exec -- bun run native:build --platform ${platform} --record\` and commit ${rel}.`,
    };
  }
  const recorded = JSON.parse(readFileSync(file, 'utf-8')) as Partial<
    Record<Platform, Fingerprint>
  >;
  const saved = recorded[platform];
  if (!saved) {
    return {
      id: 'fingerprint',
      status: 'fail',
      detail: `${rel} has no recorded ${platform} fingerprint.`,
      fix: `Run \`mise exec -- bun run native:build --platform ${platform} --record\` and commit ${rel}.`,
    };
  }
  const tool = await (options.fingerprintTool ?? expoFingerprint)(appRoot);
  const current = await tool.create(appRoot, platform);
  if (current.hash !== saved.hash) {
    return {
      id: 'fingerprint',
      status: 'fail',
      detail: `${rel} is stale for ${platform} (recorded ${saved.hash.slice(0, 8)}, current ${current.hash.slice(0, 8)}).`,
      fix: `Commit native changes and run \`mise exec -- bun run native:build --platform ${platform} --record\` before launching a build.`,
    };
  }
  return {
    id: 'fingerprint',
    status: 'pass',
    detail: `${rel} matches current ${platform} fingerprint (${current.hash.slice(0, 8)}).`,
  };
}

async function defaultProbeMetro(url: string): Promise<string | null> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(1500) });
    return await response.text();
  } catch {
    return null;
  }
}

/** Checks Metro packager state for Debug vs embedded Release runs. */
export async function checkMetro(
  configuration: BuildConfiguration,
  options: PreflightOptions,
): Promise<PreflightCheck> {
  const port = options.metroPort ?? defaultMetroPort;
  const url = `http://127.0.0.1:${port}/status`;
  const body = await (options.probeMetro ?? defaultProbeMetro)(url);
  const running = body !== null && body.includes('packager-status:running');
  if (configuration === 'Release') {
    if (running) {
      return {
        id: 'metro',
        status: 'fail',
        detail: `Metro is running on port ${port}, which invalidates embedded Release verification.`,
        fix: 'Stop Metro (`mise exec -- bun run dev --stop`) before building or verifying a Release app.',
      };
    }
    return {
      id: 'metro',
      status: 'pass',
      detail: `Metro is stopped on port ${port} (required for embedded Release).`,
    };
  }
  if (running) {
    return { id: 'metro', status: 'pass', detail: `Metro is running on port ${port}.` };
  }
  if (options.requireMetro) {
    return {
      id: 'metro',
      status: 'fail',
      detail: `Metro is not running on port ${port}.`,
      fix: 'Start dev servers with `mise exec -- bun run dev` before launching a Debug journey.',
    };
  }
  return {
    id: 'metro',
    status: 'warn',
    detail: `Metro is not running on port ${port} yet (start \`mise exec -- bun run dev\` before a Debug journey).`,
  };
}

/** Checks SimLock / T3Code device lease and daemon RPC compatibility. */
export function checkDeviceHost(
  config: RunnerNativeConfig,
  options: PreflightOptions,
): PreflightCheck | null {
  const env = options.env ?? process.env;
  const hasEnv = Boolean(env['AGENT_DEVICE']?.trim());
  if (!options.requireDevice && !hasEnv) {
    return null;
  }
  let host: DeviceHost;
  try {
    host = options.host ? options.host() : poolHost({ env });
    if (!options.host) {
      agentDeviceOf(env);
    }
  } catch (error) {
    return {
      id: 'device-host',
      status: 'fail',
      detail: error instanceof Error ? error.message : String(error),
      fix: `Open a device with ${config.deviceHostKind === 'simlock' ? 'SimLock' : 'T3 Code device_open'} and pass AGENT_DEVICE=<path>.`,
    };
  }
  const probe = host.device(['devices', '--json']);
  if (probe.exitCode !== 0) {
    const out = probe.output.trim();
    if (/protocol|rpc|version|daemon/iu.test(out)) {
      return {
        id: 'device-host',
        status: 'fail',
        detail: `Device daemon compatibility check failed (${config.deviceHostKind}): ${out}`,
        fix: 'Align the local agent-device client version with the host daemon, or re-open the lease via T3 Code device_open / SimLock.',
      };
    }
    if (/no active|lease|closed/iu.test(out)) {
      return {
        id: 'device-host',
        status: 'fail',
        detail: `The leased device session is no longer active: ${out}`,
        fix: 'Open a fresh lease with device_open (never stop an app with `agent-device close <app>`, which ends the lease).',
      };
    }
    return {
      id: 'device-host',
      status: 'fail',
      detail: `Device host probe failed (exit ${probe.exitCode}): ${out}`,
      fix: 'Check T3 Code device_list / SimLock status and re-open the device.',
    };
  }
  return {
    id: 'device-host',
    status: 'pass',
    detail: `Device host (${config.deviceHostKind}) responded cleanly.`,
  };
}
