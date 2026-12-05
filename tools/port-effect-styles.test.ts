import { expect, test } from 'bun:test';
import path from 'node:path';

import { __unstable__loadDesignSystem } from '@tailwindcss/node';
import { portClassCalls, translateUtilities } from '@tools/port-effect-styles';

const theme = path.resolve('apps/web/global.css');
const compiler = await __unstable__loadDesignSystem(await Bun.file(theme).text(), {
  base: path.dirname(theme),
});

test('the codemod composes conditional styles before resolving the class name', () => {
  const { component, styles } = portClassCalls(
    "h.div.attr('class',cn('flex text-fg',picked && 'text-accent',options.className))",
    compiler,
  );
  expect(component).toContain(
    '.class(stylex.props(styles.div, (picked && styles.div2)).className, options.className)',
  );
  expect(styles).toContain('"color": "var(--accent)"');
  expect(translateUtilities('hover:bg-hover px-4 disabled:opacity-50', compiler)).toEqual({
    paddingInline: 'calc(var(--spacing) * 4)',
    backgroundColor: {
      default: null,
      ':hover': { default: null, '@media (hover: hover)': 'var(--hover)' },
    },
    opacity: { default: null, ':disabled': 0.5 },
  });
});

test('unknown utilities, external class factories and descendant styles require an explicit port', () => {
  expect(() => translateUtilities('no-such-control-style', compiler)).toThrow('Unknown utility');
  expect(() => portClassCalls('h.span.class(dynamicClass(state))', compiler)).toThrow(
    'Dynamic class',
  );
  expect(() => translateUtilities('[&>svg]:w-4', compiler)).toThrow();
});

test('the codemod preserves other imports and refuses utilities whose values depend on each other', () => {
  const converted = portClassCalls(
    "import { cn, helper } from './utils'; h.div.class(cn('flex', options.className)); helper();",
    compiler,
  );
  expect(converted.component).toContain('import { helper }');
  expect(converted.component).not.toContain('cn,');
  expect(() => translateUtilities('ring-2 ring-accent', compiler)).toThrow('Utilities share');
});
