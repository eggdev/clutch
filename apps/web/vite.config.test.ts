import { expect, test } from 'bun:test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { getCACertificates } from 'node:tls';

import { apiProxyAgent } from '@/vite.config';

test('the local HTTPS proxy appends the portless CA to Node trust when extra roots are configured', () => {
  const folder = mkdtempSync(path.join(tmpdir(), 'vite-proxy-ca-'));
  try {
    writeFileSync(path.join(folder, 'ca.pem'), 'portless public CA');
    const env = { PORTLESS_STATE_DIR: folder, NODE_EXTRA_CA_CERTS: '/other/ca.pem' };
    const options = Reflect.get(
      apiProxyAgent(new URL('https://api.acme.localhost:1355'), env),
      'options',
    );
    expect(options.servername).toBe('api.acme.localhost');
    expect(options.ca).toEqual([...getCACertificates('default'), 'portless public CA']);
    const remote = Reflect.get(apiProxyAgent(new URL('https://api.example.test'), env), 'options');
    expect(remote.ca).toBeUndefined();
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
