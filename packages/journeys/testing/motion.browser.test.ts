import { afterAll, beforeAll, expect, test } from 'bun:test';

import { chromium } from '@playwright/test';
import type { Browser, Page } from '@playwright/test';
import { expectMotion } from '@repo/journeys/testing/motion';

/**
 * The motion helper in a real Chromium. A sheet slides in on a tap, with a
 * speed that reduced motion zeroes, a spring that passes its end, or a speed
 * that ignores reduced motion. It needs the Chromium of `playwright install`,
 * so it runs in the `journeys` CI job, not in validate. Run it with
 * `mise exec -- bun test ./packages/journeys/testing/motion.browser.test.ts`.
 */

/** A page whose sheet slides 200px on `x` with `easing`, over `--speed`, which reduced motion sets to `reduced`. */
const page = (easing: string, reduced: string) => `<!doctype html><title>Sheet</title>
<style>
  :root { --speed: 200ms; }
  @media (prefers-reduced-motion: reduce) { :root { --speed: ${reduced}; } }
  #sheet { position: fixed; top: 40px; left: 0; width: 120px; height: 80px; background: #333;
    transition: translate var(--speed) ${easing}; }
  body.open #sheet { translate: 200px 0; }
</style>
<button id="open" onclick="document.body.classList.add('open')">Open</button>
<button id="close" onclick="document.body.classList.remove('open')">Close</button>
<div id="sheet" aria-label="Sheet"></div>`;

let browser: Browser;

beforeAll(async () => {
  browser = await chromium.launch();
});

afterAll(() => browser.close());

/** Proves the sheet's motion on a page made from `html`. */
async function sheet(html: string) {
  const context = await browser.newContext();
  const tab: Page = await context.newPage();
  try {
    await tab.setContent(html);
    return await expectMotion(tab, {
      name: 'the sheet',
      element: tab.locator('#sheet'),
      axis: 'x',
      interaction: () => tab.locator('#open').click(),
      undo: () => tab.locator('#close').click(),
    });
  } finally {
    await context.close();
  }
}

/** The message that proving the sheet's motion fails with, or an empty string when it holds. */
async function failure(html: string): Promise<string> {
  try {
    await sheet(html);
    return '';
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

test('an eased slide lands on its box, moves one way, and jumps with reduced motion', async () => {
  const motion = await sheet(page('cubic-bezier(0.2, 0, 0, 1)', '0s'));
  expect(motion.run).toMatchObject({ from: 0, to: 200, reversalPx: 0, offTargetPx: 0 });
  expect(motion.run.between).toBeGreaterThanOrEqual(2);
  expect(motion.run.durationMs).toBeGreaterThan(100);
  expect(motion.reduced).toMatchObject({ between: 0, to: 200 });
  // A jump lands between two frames, so it takes at most one frame.
  expect(motion.reduced.durationMs).toBeLessThan(20);
}, 30_000);

test('a spring that passes its end fails as a bounce, with its numbers', async () => {
  expect(await failure(page('cubic-bezier(0.3, 1.8, 0.6, 1)', '0s'))).toMatch(
    /the sheet moves back [\d.]+px on x: an overshoot or a bounce\. Numbers: /u,
  );
}, 30_000);

test('a speed that ignores reduced motion fails with the fix', async () => {
  expect(await failure(page('ease-out', '200ms'))).toContain(
    'with reduced motion. Zero its speed token under prefers-reduced-motion.',
  );
}, 30_000);
