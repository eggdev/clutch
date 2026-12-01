import { afterAll, beforeAll, expect, test } from 'bun:test';

import { chromium, webkit } from '@playwright/test';
import type { Browser } from '@playwright/test';
import { runSteps } from '@repo/journeys/testing/journey';
import { advance, button, offline, open, see, tap, text } from '@repo/journeys/testing/steps';

/**
 * The clock step in a real Chromium. The page sets a timer of one minute, and
 * the journey moves its clock past it, so the test proves that `advance`
 * fires a timer of the page with no wait of a minute. It needs the Chromium
 * of `playwright install`, so it runs in the `journeys` CI job, not in
 * validate. Run it with
 * `mise exec -- bun test ./packages/journeys/testing/journey.browser.test.ts`.
 */

const minute = 60_000;
const page = `<!doctype html><title>Timer</title><main><p id="out">Waiting</p></main>
<script>setTimeout(() => { document.getElementById('out').textContent = 'The minute passed'; }, ${minute});</script>`;

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;

beforeAll(async () => {
  browser = await chromium.launch();
  server = Bun.serve({
    port: 0,
    fetch: () => new Response(page, { headers: { 'content-type': 'text/html' } }),
  });
});

afterAll(async () => {
  await browser.close();
  await server.stop(true);
});

/** Runs the steps on a new device that opens the timer page, and gives how long the run took. */
async function run(steps: Parameters<typeof runSteps>[0]): Promise<number> {
  const baseURL = `http://127.0.0.1:${server.port}`;
  const context = await browser.newContext({ baseURL });
  const first = await context.newPage();
  const start = performance.now();
  try {
    await runSteps(steps, { first, browser, baseURL });
  } finally {
    await context.close();
  }
  return performance.now() - start;
}

test('advance moves the clock of the device past a timer of the page, with no wait', async () => {
  const took = await run([open('/'), advance(minute), see(text('The minute passed'))]);
  // The timer is a minute long. The run ends in a small part of that.
  expect(took).toBeLessThan(15_000);
}, 30_000);

test('a journey with no clock step runs on real time, so the timer does not fire', async () => {
  let message = '';
  try {
    await run([open('/'), see(text('The minute passed'), { within: 500 })]);
  } catch (error) {
    message = error instanceof Error ? error.message : String(error);
  }
  // The step that waits for the text is the one that fails, and for that reason.
  expect(message).toContain('toBeVisible');
  expect(message).toContain('The minute passed');
}, 30_000);

test('a core journey starts without the development identity cookie', async () => {
  const baseURL = `http://127.0.0.1:${server.port}`;
  const context = await browser.newContext({ baseURL });
  try {
    const first = await context.newPage();
    await runSteps([open('/')], { first, browser, baseURL, core: true });
    const cookies = await context.cookies();
    expect(cookies.map((cookie) => cookie.name)).not.toContain('dev-organization-id');
  } finally {
    await context.close();
  }
});

test('offline closes an existing WebKit socket and online permits a new connection', async () => {
  let connections = 0;
  const echo = Bun.serve({
    port: 0,
    fetch: (request, serving) => {
      if (serving.upgrade(request)) {
        return;
      }
      return new Response(
        `<p id="state">Waiting</p><button onclick="connect()">Reconnect</button>
<script>function connect() {
  const socket = new WebSocket(location.origin.replace('http', 'ws'));
  socket.onmessage = () => document.getElementById('state').textContent = 'Connected';
  socket.onclose = () => document.getElementById('state').textContent = 'Disconnected';
} connect();</script>`,
        { headers: { 'content-type': 'text/html' } },
      );
    },
    websocket: {
      open: (socket) => {
        connections += 1;
        socket.send('ready');
      },
      message: () => {},
    },
  });
  const kit = await webkit.launch();
  const baseURL = `http://127.0.0.1:${echo.port}`;
  const context = await kit.newContext({ baseURL });
  try {
    const first = await context.newPage();
    await runSteps(
      [
        open('/'),
        see(text('Connected')),
        offline(true),
        see(text('Disconnected')),
        offline(false),
        tap(button('Reconnect')),
        see(text('Connected')),
      ],
      { first, browser: kit, baseURL },
    );
    expect(connections).toBe(2);
  } finally {
    await context.close();
    await kit.close();
    await echo.stop(true);
  }
}, 30_000);
