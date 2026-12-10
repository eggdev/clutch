import { Effect, Schema } from 'effect';
import { Component, Mount } from 'effect/ui';

/** Moves focus to `[data-step-title]` when `seq` changes after the initial render. */
export const magicLinkFocusTitle = Mount.make(
  'BlockMagicLinkFocusTitle',
  { args: { seq: Schema.Number } },
  (node, args) =>
    Effect.sync(() => {
      if (!(node instanceof HTMLElement)) {
        return;
      }
      const seen = node.dataset['titleSeq'];
      node.dataset['titleSeq'] = String(args.seq);
      if (seen === undefined || Number(seen) === args.seq) {
        return;
      }
      const target = node.querySelector('[data-step-title]');
      if (target instanceof HTMLElement) {
        requestAnimationFrame(() => target.focus());
      }
    }).pipe(Effect.as(Component.noop)),
);

/** Copies `text` to the clipboard whenever `seq` advances after the initial render. */
export const magicLinkCopyText = Mount.make(
  'BlockMagicLinkCopyText',
  { args: { seq: Schema.Number, text: Schema.String } },
  (node, args) =>
    Effect.sync(() => {
      if (!(node instanceof HTMLElement)) {
        return;
      }
      const seen = node.dataset['copySeq'];
      node.dataset['copySeq'] = String(args.seq);
      if (seen === undefined || Number(seen) === args.seq) {
        return;
      }
      void (async () => {
        try {
          await navigator.clipboard?.writeText(args.text);
        } catch {
          // ignore clipboard errors in headless environments
        }
      })();
    }).pipe(Effect.as(Component.noop)),
);
