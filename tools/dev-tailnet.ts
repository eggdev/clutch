import { createHash } from 'node:crypto';
import { createServer } from 'node:net';

export type Tailnet = { readonly port: number; readonly target: string; readonly url: string };

type ServeConfig = {
  TCP?: Record<string, unknown>;
  Web?: Record<string, { Handlers?: Record<string, { Proxy?: string }> }>;
  Foreground?: Record<string, ServeConfig>;
};

function tailscale(...args: Array<string>): string {
  const binary = Bun.which('tailscale');
  if (!binary) {
    throw new Error('tailscale is not installed; install it before using --tailnet.');
  }
  const result = Bun.spawnSync([binary, ...args], { timeout: 30_000 });
  if (result.exitCode !== 0) {
    throw new Error(
      `tailscale ${args.join(' ')} failed: ${result.stderr.toString().trim().replaceAll(/\s+/gu, ' ')}`,
    );
  }
  return result.stdout.toString();
}

function config(): ServeConfig {
  return JSON.parse(tailscale('serve', 'status', '--json'));
}

/** Reserve no existing Serve port, including one in a foreground session. */
export async function prepareTailnet(root: string): Promise<Tailnet> {
  const status = JSON.parse(tailscale('status', '--json'));
  const dns: string | undefined = status.Self?.DNSName;
  if (!dns) {
    throw new Error('tailscale has no node DNS name; connect it before using --tailnet.');
  }
  const port = 10_000 + (createHash('sha256').update(root).digest().readUInt32BE(0) % 50_000);
  const current = config();
  if (
    [current, ...Object.values(current.Foreground ?? {})].some(
      (entry) =>
        entry.TCP?.[String(port)] ||
        Object.keys(entry.Web ?? {}).some((host) => host.endsWith(`:${port}`)),
    )
  ) {
    throw new Error(`tailscale Serve port ${port} is already in use; stop its owner first.`);
  }
  const server = createServer();
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Could not allocate the web port.');
  }
  const target = `http://127.0.0.1:${address.port}`;
  await new Promise<void>((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error);
      } else {
        resolve();
      }
    });
  });
  return { port, target, url: `https://${dns.replace(/\.$/u, '')}:${port}` };
}

/** Check only the recorded port, including foreground sessions and extra handlers. */
function ownsEndpoint(endpoint: Tailnet, empty: boolean): boolean {
  const url = new URL(endpoint.url);
  if (Number(url.port || 443) !== endpoint.port) {
    throw new Error('Tailnet record port does not match its URL.');
  }
  const current = config();
  const sessions = [current, ...Object.values(current.Foreground ?? {})];
  const occupied = sessions.some(
    (session) =>
      session.TCP?.[String(endpoint.port)] ||
      Object.keys(session.Web ?? {}).some((host) => host.endsWith(`:${endpoint.port}`)),
  );
  if (!occupied) {
    return empty;
  }
  const entry = current.Web?.[url.host];
  if (
    entry?.Handlers?.['/']?.Proxy === endpoint.target &&
    Object.keys(entry.Handlers).length === 1 &&
    Object.keys(current.Web ?? {}).filter((host) => host.endsWith(`:${endpoint.port}`)).length ===
      1 &&
    sessions
      .slice(1)
      .every(
        (session) =>
          !session.TCP?.[String(endpoint.port)] &&
          !Object.keys(session.Web ?? {}).some((host) => host.endsWith(`:${endpoint.port}`)),
      )
  ) {
    return true;
  }
  throw new Error(
    `tailscale Serve port ${endpoint.port} changed owner; kept its rule and run record.`,
  );
}

export function startTailnet(endpoint: Tailnet): void {
  ownsEndpoint(endpoint, true);
  ownsEndpoint(endpoint, true);
  tailscale('serve', '--bg', '--yes', `--https=${endpoint.port}`, endpoint.target);
}

export function stopTailnet(endpoint: Tailnet): void {
  if (ownsEndpoint(endpoint, false) && ownsEndpoint(endpoint, false)) {
    tailscale('serve', `--https=${endpoint.port}`, 'off');
  }
}
