import { Predicate } from 'effect';

/**
 * The token rules of a StyleX style file, which the Tailwind class lint
 * (`repo-classes/no-arbitrary-values`, `speed-tokens-only`,
 * `no-transition-all`) cannot read: each color, size, radius, shadow, font and
 * speed comes from a token of tokens.stylex.ts, and no transition tweens every
 * property. `bun run tokens` runs it on each style file and its native
 * override. See docs/principles/design-tokens.md.
 */

/** Properties whose whole value is a color, such as `color`, `background`, `fill` or `borderTopColor`. */
const colorProperty = /^(?:color|background|fill|stroke)$|Color$/u;
/** Shorthands that hold a color among other words, such as `border: 'var(--line) solid'`. */
const colorShorthand =
  /^(?:border(?:Top|Right|Bottom|Left|Inline|Block)?(?:Start|End)?|outline|boxShadow|textShadow|textDecoration|columnRule)$/u;
/** The words a color shorthand may hold besides tokens: line styles, shadow and decoration keywords. */
const shorthandWord =
  /^(?:solid|dashed|dotted|double|groove|ridge|inset|outset|none|hidden|underline|overline|line-through|wavy|auto|transparent|currentcolor|inherit|initial|unset)$/iu;
/** Properties that take a plain number, as a Tailwind class such as `opacity-50` or `flex-1` writes it. */
const numberProperty = /^(?:opacity|flex|flexGrow|flexShrink|order|zIndex|border\w*Width)$/u;
/** Color keywords that name no value of their own. */
const colorKeyword = /^(?:transparent|currentcolor|inherit)$/iu;
const rawColor = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|oklch|oklab|lab|lch|color)\(/iu;
/** A length or a time written out, such as `13px`, `1rem` or `300ms`. A percentage is allowed, as `w-full` writes `100%`. */
const rawLength = /\d(?:\.\d+)?(?:px|rem|em|ch|vh|vw|dvh|svh|lvh|ms|s)\b/u;
const variable = /var\(--([\w-]+)\)/gu;

/** Each leaf value of a StyleX property: the plain value and the value of each condition. */
function leaves(value: unknown): Array<unknown> {
  return Predicate.isObject(value) && !Array.isArray(value)
    ? Object.values(value).flatMap(leaves)
    : [value];
}

/** The problem with the color in one value, or undefined when every color in it is a token. */
function colorProblem(property: string, text: string): string | undefined {
  if (rawColor.test(text)) {
    return `\`${text}\` is a raw color; use a color token`;
  }
  if (colorProperty.test(property) && !text.startsWith('var(') && !colorKeyword.test(text)) {
    return `\`${text}\` is not a color token`;
  }
  if (!colorShorthand.test(property)) {
    return undefined;
  }
  const word = text
    .replaceAll(/var\([^)]*\)|calc\([^)]*\)/gu, ' ')
    .split(/[\s,]+/u)
    .find((part) => /^[a-z-]+$/iu.test(part) && !shorthandWord.test(part));
  return word ? `\`${word}\` in \`${text}\` is not a color token` : undefined;
}

/** The problem with one value of a property, or undefined when it keeps the token rules. */
function valueProblem(
  property: string,
  value: unknown,
  themeVariables: ReadonlySet<string>,
): string | undefined {
  if (value === null || value === undefined) {
    return undefined;
  }
  if (typeof value === 'number') {
    return value === 0 || numberProperty.test(property)
      ? undefined
      : `\`${value}\` is a raw size; use a token`;
  }
  const text = String(value)
    .replace(/\s*!important$/u, '')
    .trim();
  for (const [, name = ''] of text.matchAll(variable)) {
    if (!themeVariables.has(name)) {
      return `\`var(--${name})\` is not a theme variable`;
    }
  }
  if (property === 'transition') {
    return 'the `transition` shorthand tweens every property; name them in `transitionProperty` and use a speed token';
  }
  if (property === 'transitionProperty' && /\ball\b/u.test(text)) {
    return '`all` tweens every property; name each property';
  }
  if (
    /^(?:transition|animation)(?:Duration|Delay)$/u.test(property) &&
    !text.startsWith('var(--speed-')
  ) {
    return `\`${text}\` is not a speed token`;
  }
  const color = colorProblem(property, text);
  if (color) {
    return color;
  }
  if (rawLength.test(text.replaceAll(variable, ''))) {
    return `\`${text}\` is a raw size or time; use a token`;
  }
  return undefined;
}

/**
 * Each token-rule problem of the namespaces of one style file, as
 * `<file>: <export>.<namespace>.<property>: <problem>`.
 */
export function styleTokenProblems(
  file: string,
  exports: ReadonlyArray<{ readonly name: string; readonly namespaces: object }>,
  themeVariables: ReadonlySet<string>,
): Array<string> {
  const problems: Array<string> = [];
  const inspect = (location: string, style: object) => {
    for (const [property, value] of Object.entries(style)) {
      const path = `${location}.${property}`;
      if (/^[:@&]/u.test(property) && Predicate.isObject(value)) {
        inspect(path, value);
        continue;
      }
      for (const leaf of leaves(value)) {
        const problem = valueProblem(property, leaf, themeVariables);
        if (problem) {
          problems.push(`${file}: ${path}: ${problem}.`);
        }
      }
    }
  };
  for (const { name, namespaces } of exports) {
    for (const [namespace, style] of Object.entries(namespaces)) {
      if (Predicate.isObject(style)) {
        inspect(`${name}.${namespace}`, style);
      }
    }
  }
  return problems;
}
