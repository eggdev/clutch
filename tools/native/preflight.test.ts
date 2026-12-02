import { expect, test } from 'bun:test';

import type { FingerprintTool } from '@tools/native/build';
import type { BuildMachine, Runner } from '@tools/native/build-machine';
import type { DeviceHost } from '@tools/native/device-host';
import { nativePreflightCli, runNativePreflight } from '@tools/native/preflight';
import { parseDfAvailableGb } from '@tools/native/preflight-checks';
import { inRepo } from '@tools/testing/in-repo';

const hashA = 'a'.repeat(40);
const hashB = 'b'.repeat(40);

const nativeRepo = {
  'apps/native/package.json': JSON.stringify({
    name: '@repo/native',
    dependencies: { expo: '55.0.0' },
  }),
  'apps/native/app.json': JSON.stringify({
    expo: { ios: { bundleIdentifier: 'com.example.native' } },
  }),
  'apps/native/native-fingerprint.json': JSON.stringify({
    ios: { hash: hashA, sources: [{ id: 'expo' }] },
  }),
  'factory/runners/spark.yaml': [
    'description: Spark.',
    'machine: spark',
    't3_environment: local',
    'workspace: worktree',
    'native_build:',
    '  strategy: local-mac',
    '  build_volume: /Volumes/Dev',
    '  min_free_gb: 10',
    'device_host:',
    '  kind: t3-code',
    '  min_free_gb: 6',
    '',
  ].join('\n'),
};

const machine = (): BuildMachine => ({ ssh: 'mac-mini', root: '/Volumes/Dev/builds' });
const dfLine = (availKb: number) =>
  `Filesystem 1024-blocks Used Available Capacity Mounted on\n/dev/disk3s1 100000000 50000000 ${availKb} 50% /Volumes/Dev\n`;

const fakeFingerprint =
  (hash: string): ((appRoot: string) => Promise<FingerprintTool>) =>
  () =>
    Promise.resolve({
      create: () => Promise.resolve({ hash, sources: [{ id: 'expo' }] }),
    });

const fakeRunner = (stdout: string, code = 0, stderr = ''): Pick<Runner, 'capture'> => ({
  capture: () => Promise.resolve({ code, stdout, stderr }),
});

test('parseDfAvailableGb parses POSIX df -kP output cleanly', () => {
  expect(parseDfAvailableGb(dfLine(15 * 1024 * 1024))).toBe(15);
  expect(parseDfAvailableGb(dfLine(2.4 * 1024 * 1024))).toBe(2.4);
  expect(parseDfAvailableGb('not valid')).toBeNull();
});

test('preflight passes when build host, disk space, fingerprint, metro and device host are healthy', async () => {
  await inRepo(nativeRepo, async (root) => {
    const host: DeviceHost = {
      name: 'pool',
      id: () => '/tmp/agent-device',
      device: () => ({ exitCode: 0, output: '{"data":{"devices":[{"model":"iPhone 17"}]}}' }),
    };
    const result = await runNativePreflight({
      root,
      platform: 'ios',
      configuration: 'Debug',
      requireMetro: true,
      requireDevice: true,
      machine,
      runner: fakeRunner(dfLine(25 * 1024 * 1024)),
      fingerprintTool: fakeFingerprint(hashA),
      probeMetro: () => Promise.resolve('packager-status:running'),
      host: () => host,
    });
    expect(result.ok).toBe(true);
    expect(result.checks.map((c) => `${c.id}:${c.status}`)).toEqual([
      'build-host:pass',
      'disk-space:pass',
      'fingerprint:pass',
      'metro:pass',
      'device-host:pass',
    ]);
  });
});

test('preflight fails fast on low disk space, stale fingerprint, Metro conflict on Release, and daemon RPC mismatch', async () => {
  await inRepo(nativeRepo, async (root) => {
    const mismatchHost: DeviceHost = {
      name: 'pool',
      id: () => '/tmp/agent-device',
      device: () => ({
        exitCode: 1,
        output: 'client/daemon RPC protocol version mismatch',
      }),
    };
    const result = await runNativePreflight({
      root,
      platform: 'ios',
      configuration: 'Release',
      requireDevice: true,
      machine,
      runner: fakeRunner(dfLine(2 * 1024 * 1024)),
      fingerprintTool: fakeFingerprint(hashB),
      probeMetro: () => Promise.resolve('packager-status:running'),
      host: () => mismatchHost,
    });
    expect(result.ok).toBe(false);
    const byId = Object.fromEntries(result.checks.map((check) => [check.id, check]));
    expect(byId['disk-space']?.status).toBe('fail');
    expect(byId['disk-space']?.detail).toContain('2 GiB free (minimum 10 GiB)');
    expect(byId['fingerprint']?.status).toBe('fail');
    expect(byId['fingerprint']?.fix).toContain('--record');
    expect(byId['metro']?.status).toBe('fail');
    expect(byId['metro']?.detail).toContain('invalidates embedded Release');
    expect(byId['device-host']?.status).toBe('fail');
    expect(byId['device-host']?.detail).toContain('daemon compatibility');
  });
});

test('preflight supports EAS runner strategy and reports missing eas.json or expired SimLock lease', async () => {
  const easRepo = {
    ...nativeRepo,
    'factory/runners/spark.yaml': [
      'description: EAS runner.',
      'machine: spark',
      't3_environment: local',
      'workspace: worktree',
      'native_build:',
      '  strategy: eas',
      '  profile: development-simulator',
      'device_host:',
      '  kind: simlock',
      '',
    ].join('\n'),
  };
  await inRepo(easRepo, async (root) => {
    const expiredHost: DeviceHost = {
      name: 'pool',
      id: () => '/tmp/agent-device',
      device: () => ({ exitCode: 1, output: 'No active proxy device lease' }),
    };
    const lines: Array<string> = [];
    const code = await nativePreflightCli(root, ['--platform', 'ios', '--device', '--json'], {
      fingerprintTool: fakeFingerprint(hashA),
      probeMetro: () => Promise.resolve(null),
      host: () => expiredHost,
      log: (line) => lines.push(line),
    });
    expect(code).toBe(1);
    const parsed = JSON.parse(lines[0] ?? '{}') as {
      ok: boolean;
      checks: Array<{ id: string; status: string; detail: string; fix?: string }>;
    };
    expect(parsed.ok).toBe(false);
    expect(parsed.checks.find((c) => c.id === 'build-host')?.detail).toContain('eas.json');
    expect(parsed.checks.find((c) => c.id === 'device-host')?.fix).toContain('device_open');
  });
});
