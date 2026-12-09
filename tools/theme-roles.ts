/**
 * The roles of theme.css as data, for `theme-roles.json`: each role by
 * Tailwind namespace, the value of each (a `var()` resolved through `:root`),
 * the deprecated variables and the native values. A theme variable with a
 * `@deprecated use <role>` comment, on its line or the line above, is
 * deprecated. tools/design-tokens.ts writes the file; the class and style lint
 * read it, so neither keeps its own list. See
 * docs/contributing/architecture/styling.md#theme-roles.
 */

/** The Tailwind theme namespaces, longest first, so `font-weight` wins over `font`. */
const namespaces = [
  'inset-shadow',
  'drop-shadow',
  'text-shadow',
  'font-weight',
  'breakpoint',
  'container',
  'perspective',
  'tracking',
  'leading',
  'spacing',
  'animate',
  'aspect',
  'radius',
  'shadow',
  'color',
  'blur',
  'ease',
  'font',
  'text',
];

/** The value of each variable of the first `:root` block. */
const rootOf = (source: string) =>
  new Map(
    [
      ...(source.slice(source.indexOf(':root {')).split('\n}')[0] ?? '').matchAll(
        /--([\w-]+):\s*([^;]+);/gu,
      ),
    ].map(([, name = '', raw = '']) => [name, raw.trim()]),
  );

/** The variables marked `@deprecated`, with the roles each names to use instead. */
function deprecatedOf(source: string) {
  const deprecated: Record<string, Array<string>> = {};
  const lines = source.split('\n');
  for (const [index, line] of lines.entries()) {
    const name = /^\s*--([\w-]+):/u.exec(line)?.[1];
    const above = lines[index - 1]?.trim().startsWith('/*') ? lines[index - 1] : '';
    const marked = name ? /@deprecated(?:\s+use\s+([\w\s,`-]+))?/u.exec(`${above} ${line}`) : null;
    if (name && marked) {
      deprecated[name] = (marked[1] ?? '')
        .split(/[\s,`]+/u)
        .filter((role) => role && role !== 'or' && role !== 'and');
    }
  }
  return deprecated;
}

/**
 * The roles of `source`, from the declarations of its `@theme` blocks, with the
 * native palette and metrics that tools/design-tokens.ts computes.
 */
export function themeRoles(
  source: string,
  declarations: ReadonlyArray<readonly [string, string]>,
  native: { readonly palette: Record<string, string>; readonly metrics: Record<string, unknown> },
) {
  const root = rootOf(source);
  const resolve = (raw: string, depth = 0): string => {
    const read = /^var\(--([\w-]+)\)$/u.exec(raw)?.[1];
    const next = read === undefined ? undefined : root.get(read);
    return next === undefined || depth > 8 ? raw : resolve(next, depth + 1);
  };
  const families: Record<string, Array<string>> = {};
  const values: Record<string, string> = {};
  for (const [name, raw] of declarations) {
    const namespace = namespaces.find((item) => name.startsWith(`${item}-`));
    if (!namespace || name.includes('--')) {
      continue;
    }
    families[namespace] = [...(families[namespace] ?? []), name.slice(namespace.length + 1)];
    values[name] = resolve(raw);
  }
  families['speed'] = [...root.keys()]
    .filter((name) => name.startsWith('speed-'))
    .map((name) => name.slice('speed-'.length));
  return {
    families: Object.fromEntries(
      Object.entries(families).map(([family, names]) => [family, [...new Set(names)].toSorted()]),
    ),
    values,
    deprecated: deprecatedOf(source),
    variables: [...new Set([...source.matchAll(/--([\w-]+):/gu)].map(([, name = '']) => name))],
    native,
  };
}
