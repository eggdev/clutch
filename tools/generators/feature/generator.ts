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
import { journeyCommand, nativeJourneyCommands, verificationFile } from '@tools/journeys/journeys';
import ts from 'typescript';

export type FeatureOptions = { readonly name: string };

/**
 * Registers separate web and native evidence for the same data journey. A project without the config is skipped.
 */
function addJourneyFlow(tree: Tree, id: string, directory: string, hasNative: boolean) {
  const source = tree.read(verificationFile, 'utf-8');
  if (source === null) {
    return;
  }
  const config = JSON.parse(source);
  config.flows = {
    ...config.flows,
    [id]: {
      platform: 'web',
      paths: [`${directory}/**`],
      role: 'the dev actor in one browser context, against the dev servers',
      ownsStack: true,
      timeoutSeconds: 300,
      artifactPaths: ['test-results/journeys', 'test-results/visual'],
      commands: [journeyCommand(id)],
    },
  };
  if (hasNative) {
    config.flows[`${id}-native`] = {
      platform: 'native',
      role: 'the dev actor on the opened pool device',
      paths: [`${directory}/**`],
      ownsStack: true,
      timeoutSeconds: 600,
      artifactPaths: ['test-results/journeys/native', 'test-results/native'],
      commands: nativeJourneyCommands(id),
    };
  }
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

/** Reject a route key or URL collision before the generator writes any file. */
function featureRoutes(tree: Tree, name: ReturnType<typeof names>) {
  const file = 'packages/application/ui/routes.ts';
  const source = tree.read(file, 'utf-8');
  if (source === null || !source.includes('Route.union({')) {
    throw new Error(`${file} needs the shared Route.union before generating a feature.`);
  }
  const parsed = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  let routes: ts.ObjectLiteralExpression | undefined;
  function visit(node: ts.Node) {
    if (ts.isCallExpression(node) && node.expression.getText(parsed) === 'Route.union') {
      const [first] = node.arguments;
      if (first && ts.isObjectLiteralExpression(first)) {
        routes = first;
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(parsed);
  if (!routes) {
    throw new Error(`${file} needs an explicit Route.union object before generating a feature.`);
  }
  for (const route of routes.properties) {
    const key =
      route.name && (ts.isIdentifier(route.name) || ts.isStringLiteral(route.name))
        ? route.name.text
        : undefined;
    if (!key) {
      throw new Error(`${file} needs explicit route keys before generating a feature.`);
    }
    if (key === name.className) {
      throw new Error(
        `${file}: route ${name.className} already exists. Choose another feature name.`,
      );
    }
    if (ts.isPropertyAssignment(route) && ts.isCallExpression(route.initializer)) {
      const [url] = route.initializer.arguments;
      if (url && ts.isStringLiteral(url) && url.text === `/${name.fileName}`) {
        throw new Error(
          `${file}: route /${name.fileName} already exists. Choose another feature name.`,
        );
      }
    }
  }
  return { file, source };
}

/**
 * Writes a feature with its gate, platform views and a
 * draft journey, then registers it: a primitive, the gate in the `one-gate`
 * lint options, a route in the client app, and the journey as a verify flow.
 */
export function addFeature(tree: Tree, options: FeatureOptions) {
  const name = names(options.name);
  const directory = `features/${name.fileName}`;
  const routes = featureRoutes(tree, name);
  const apps = clientAppDirectories(tree);
  const hasNative = apps.some((app) => isNativeApp(readJson(tree, `${app}/package.json`)));
  const title = name.fileName.replaceAll('-', ' ');
  writeProject(tree, {
    directory,
    name: `@features/${name.fileName}`,
    tag: 'type:feature',
    native: hasNative,
    // The screen is made of the components of the design system.
    dependencies: {
      '@repo/design-system': 'workspace:*',
      '@repo/application': 'workspace:*',
      effect: versionOf(tree, 'effect'),
      '@effect/ui': uiVersion(tree, '@effect/ui'),
      ...(hasNative ? { '@effect/ui-native': uiVersion(tree, '@effect/ui-native') } : {}),
    },
    // The journey imports the accessibility check from @repo/journeys.
    devDependencies: {
      '@repo/journeys': 'workspace:*',
      ...(hasNative
        ? Object.fromEntries(
            ['vitest', 'flow-remove-types', 'sucrase'].map((dependency) => [
              dependency,
              versionOf(tree, dependency),
            ]),
          )
        : {}),
    },
    references: ['../../packages/design-system', '../../packages/application'],
  });
  const substitutions = {
    ...name,
    title,
    heading: `${title.charAt(0).toUpperCase()}${title.slice(1)}`,
  };
  generateFiles(tree, path.join(import.meta.dirname, 'files'), directory, substitutions);
  if (!hasNative) {
    tree.delete(`${directory}/native/${name.fileName}-screen.ts`);
    tree.delete(`${directory}/native/${name.fileName}-screen.test.ts`);
    tree.delete(`${directory}/vitest.config.ts`);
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
  addJourneyFlow(tree, `${name.fileName}-open`, directory, hasNative);
  tree.write(
    routes.file,
    routes.source.replace(
      'Route.union({',
      `Route.union({\n  ${name.className}: Route.make('/${name.fileName}'),`,
    ),
  );
  for (const app of apps) {
    const appFile = `${app}/src/app.ts`;
    const source = tree.read(appFile, 'utf-8');
    if (source === null || !source.includes('NotFound:')) {
      throw new Error(`${app} needs src/app.ts with a NotFound route before generating a feature.`);
    }
    const platform = isNativeApp(readJson(tree, `${app}/package.json`)) ? 'native' : 'web';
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
