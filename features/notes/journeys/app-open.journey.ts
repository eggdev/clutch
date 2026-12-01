/**
 * app-open: Opening the app shows its landing page.
 * State: retained
 * Contract: docs/contributing/architecture/application.md
 * Actor and platform: a visitor, web and native.
 * Entry: the home route /.
 * Isolation and cleanup: the runner owns the browser context or simulator session; no records are changed.
 * Budget: 20 s
 * Proof: the landing heading and Open notes button are visible, with a screenshot.
 * Limits: launch only; no navigation, mutations or sync behavior is proved.
 */
import { journey } from '@repo/journeys/testing/journey';
import { button, heading, open, see, shot } from '@repo/journeys/testing/steps';

export const appOpen = journey('opening the app shows the landing page', [
  open('/'),
  see(heading('Clutch', 1)),
  see(button('Open notes')),
  shot('landing'),
]);
