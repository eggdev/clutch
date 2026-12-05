import path from 'node:path';

import stylex from '@stylexjs/unplugin';

/**
 * Test preload, wired in bunfig.toml. StyleX throws when its styles run
 * uncompiled, so each design-system file that imports `@stylexjs/stylex`
 * compiles with the transform the web build uses. A test reads class names,
 * so the collected CSS is not written. `@stylexjs/unplugin/bun` needs a
 * bundler build, so it cannot load a module at test time.
 */
const root = path.resolve(import.meta.dirname, '../..');
const { transform } = stylex.raw(
  {
    unstable_moduleResolution: { type: 'commonJS', rootDir: root },
    aliases: { '@repo/*': [path.join(root, 'packages/*')] },
  },
  { framework: 'bun' },
);
const compile = typeof transform === 'function' ? transform : transform?.handler;

Bun.plugin({
  name: 'stylex-test',
  setup(build) {
    build.onLoad({ filter: /\/packages\/design-system\/ui\/.*\.ts$/u }, async (args) => {
      const code = await Bun.file(args.path).text();
      const result = await compile?.call(Object.create(null), code, args.path);
      const compiled = typeof result === 'string' ? result : result?.code;
      return { contents: compiled ?? code, loader: 'ts' };
    });
  },
});
