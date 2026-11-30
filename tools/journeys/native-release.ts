import path from 'node:path';

import { isServerApp, manifestOf, nativeApps } from '@tools/apps';
import { devApps, isUp, urlOf } from '@tools/dev';
import { nativeMain } from '@tools/journeys/native';
import { nativeBuild } from '@tools/native/build';

/** Verify an embedded iOS bundle against the owned API with Metro unavailable. */
async function nativeRelease(root: string) {
  const apps = devApps(root);
  const api = apps.find((app) => isServerApp(manifestOf(root, path.basename(app.folder))));
  const names = nativeApps(root);
  if (!api || names.length !== 1) {
    throw new Error('Release verification requires one API and one native app.');
  }
  const origin = urlOf(root, api.name);
  const metro = apps.find((app) => app.folder === `apps/${names[0]}`);
  if (metro && (await isUp(urlOf(root, metro.name), metro.health))) {
    throw new Error(
      'Stop Metro before embedded Release verification; this flow proves launch without it.',
    );
  }
  if (!(await isUp(origin, api.health))) {
    throw new Error('Start the owned API before Release verification.');
  }
  const built = await nativeBuild({
    root,
    args: ['--platform', 'ios', '--configuration', 'Release', '--api-origin', origin, '--install'],
  });
  if (built !== 0) {
    return built;
  }
  return nativeMain(root, 'ios', { journey: 'notes-sync' });
}

if (import.meta.main) {
  try {
    process.exitCode = await nativeRelease(process.cwd());
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
