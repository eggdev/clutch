import path from 'node:path';

import type { Tree } from '@nx/devkit';
import { generateFiles, names, readJson } from '@nx/devkit';
import { isNativeApp } from '@tools/apps';
import { addGate } from '@tools/generators/shared/gates.ts';
import {
  addAppDependency,
  addPrimitive,
  afterWrite,
  clientAppDirectories,
  versionOf,
  writeProject,
} from '@tools/generators/shared/workspace.ts';

export type FeatureOptions = { readonly name: string };

/**
 * The verify config, and the flow command that runs a journey. Nx loads a
 * generator on its own, so these repeat `tools/journeys/journeys.ts`. The
 * generator test runs `check-journeys` on the result.
 */
const verificationFile = '.agents/skills/verify/verification.json';
const journeyCommand = (id: string) => ['mise', 'exec', '--', 'bun', 'run', 'journey', id];

/**
 * Registers a data journey as its web flow in the verify config. The native run
 * compiles the same file, so it has no flow of its own. A project without the config is skipped.
 */
function addJourneyFlow(tree: Tree, id: string) {
  const source = tree.read(verificationFile, 'utf-8');
  if (source === null) {
    return;
  }
  const config = JSON.parse(source);
  config.flows = {
    ...config.flows,
    [id]: {
      platform: 'web',
      role: 'the dev actor in one browser context, against the dev servers',
      ownsStack: true,
      timeoutSeconds: 300,
      artifactPaths: ['test-results/journeys', 'test-results/visual'],
      commands: [journeyCommand(id)],
    },
  };
  tree.write(verificationFile, `${JSON.stringify(config, null, 2)}\n`);
}

function uiVersion(tree: Tree, name: string): string {
  for (const app of clientAppDirectories(tree)) {
    const version = readJson(tree, `${app}/package.json`).dependencies?.[name];
    if (typeof version === 'string') {
      return version;
    }
  }
  throw new Error(`No client app declares ${name}. Install its pinned snapshot first.`);
}

/**
 * Writes a feature with its gate, platform views and a
 * draft journey, then registers it: a primitive, the gate in the `one-gate`
 * lint options, a route in the client app, and the journey as a verify flow.
 */
export function addFeature(tree: Tree, options: FeatureOptions) {
  const name = names(options.name);
  const directory = `features/${name.fileName}`;
  const apps = clientAppDirectories(tree);
  const hasNative = apps.some((app) => isNativeApp(readJson(tree, `${app}/package.json`)));
  const title = name.fileName.replaceAll('-', ' ');
  writeProject(tree, {
    directory,
    name: `@features/${name.fileName}`,
    tag: 'type:feature',
    // The screen is made of the components of the design system.
    dependencies: {
      '@repo/design-system': 'workspace:*',
      effect: versionOf(tree, 'effect'),
      '@effect/ui': uiVersion(tree, '@effect/ui'),
      ...(hasNative ? { '@effect/ui-native': uiVersion(tree, '@effect/ui-native') } : {}),
    },
    // The journey imports the accessibility check from @repo/journeys.
    devDependencies: {
      '@repo/journeys': 'workspace:*',
    },
    references: ['../../packages/design-system'],
  });
  const substitutions = {
    ...name,
    title,
    heading: `${title.charAt(0).toUpperCase()}${title.slice(1)}`,
  };
  generateFiles(tree, path.join(import.meta.dirname, 'files'), directory, substitutions);
  if (!hasNative) {
    tree.delete(`${directory}/native/${name.fileName}-screen.ts`);
  }
  addPrimitive(tree, {
    id: `${name.fileName}-feature`,
    group: 'product',
    name: `${substitutions.heading} feature`,
    kind: 'feature',
    summary: `The ${title} screen and its gate.`,
    code: [`${directory}/`],
    docs: ['docs/principles/one-gate-per-feature.md'],
  });
  addJourneyFlow(tree, `${name.fileName}-open`);
  for (const app of apps) {
    const routesFile = `${app}/src/routes.ts`;
    const appFile = `${app}/src/app.ts`;
    const routes = tree.read(routesFile, 'utf-8');
    const source = tree.read(appFile, 'utf-8');
    if (
      routes === null ||
      source === null ||
      !routes.includes('Route.union({') ||
      !source.includes('NotFound:')
    ) {
      throw new Error(
        `${app} needs src/routes.ts with Route.union and src/app.ts with a NotFound route before generating a feature.`,
      );
    }
    const platform = isNativeApp(readJson(tree, `${app}/package.json`)) ? 'native' : 'web';
    tree.write(
      routesFile,
      routes.replace(
        'Route.union({',
        `Route.union({\n  ${name.className}: Route.make('/${name.fileName}'),`,
      ),
    );
    const screen = `${name.className}Screen`;
    const imported =
      platform === 'web'
        ? `const ${screen} = Component.lazy('${screen}', async () => { const feature = await import('@features/${name.fileName}/web/${name.fileName}-screen'); return feature.${screen}; });`
        : `import { ${screen} } from '@features/${name.fileName}/native/${name.fileName}-screen';`;
    const call =
      platform === 'web'
        ? `${name.className}: () => ${screen}(h, { fallback: () => h.p.children('Loading…') }),`
        : `${name.className}: () => ${screen}(s, {}),`;
    const wired = source.replace('NotFound:', `${call}\nNotFound:`);
    tree.write(
      appFile,
      platform === 'web' ? wired.replace('const ', `${imported}\nconst `) : `${imported}\n${wired}`,
    );
    addAppDependency(tree, `${app}/package.json`, `@features/${name.fileName}`);
  }
  addGate(
    tree,
    `/${name.fileName}`,
    `${directory}/gate.ts`,
    apps.map((app) => `${app}/src/app.ts`),
  );
}

/** Adds a feature, and returns the step that installs and formats the result. */
export function featureGenerator(tree: Tree, options: FeatureOptions) {
  addFeature(tree, options);
  return afterWrite(tree, true);
}
