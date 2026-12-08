import { expect, test } from 'bun:test';

import classes from '@tools/lint/class-policy.mjs';
import components from '@tools/lint/component-policy.mjs';
import layout from '@tools/lint/layout-policy.mjs';

type Plugin = {
  meta: { name: string };
  rules: Record<string, { meta: { messages: Record<string, string> } }>;
};

/** One sentence names what to use instead, then gives the reason after `, so` or `, because`. */
const insteadAndWhy = /\b(?:Use|Pass|Name|Read)\b[^.]*, (?:so|because) [^.]+\./u;

test('each design rule message says what to use instead and why, in one sentence', () => {
  const plugins: Array<Plugin> = [classes, components, layout];
  const messages = plugins.flatMap((plugin) =>
    Object.entries(plugin.rules).flatMap(([rule, { meta }]) =>
      Object.entries(meta.messages).map(([id, text]) => ({
        id: `${plugin.meta.name}/${rule}/${id}`,
        text,
      })),
    ),
  );
  expect(messages.length).toBeGreaterThanOrEqual(9);
  const missing = messages.filter(({ text }) => !insteadAndWhy.test(text)).map(({ id }) => id);
  expect(missing).toEqual([]);
});
