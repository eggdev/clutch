import type { IxTagInputOptions } from '@repo/design-system/ui/ix-tag-input-options';
import {
  IX_TAG_FLASH_MS,
  IX_TAG_REJECT_MS,
  armedIxTagIndex,
  claimsIxTagKey,
  currentIxTags,
  ixTagBindings,
  ixTagMessage,
  ixTagRejectionMessage,
  ixTagSpec,
  ixTagSplitter,
  ixTagState,
} from '@repo/design-system/ui/ix-tag-input-state';
import { ixTagInput } from '@repo/design-system/ui/styles/ix-tag-input';
import { Icon } from '@repo/design-system/ui/web/icon';
import { ixInputsBWeb } from '@repo/design-system/ui/web/internal/ix-inputs-b.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { X } from 'lucide';

const focusContainer = Mount.make(
  'IxTagFocusContainer',
  { args: { focusSeq: Schema.Number } },
  (node: unknown, args, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return Component.noop;
      }
      let seq = args.focusSeq;
      const onPointerDown = (event: PointerEvent) => {
        if (event.target instanceof Element && !event.target.closest('button')) {
          node.querySelector('input')?.focus();
        }
      };
      node.addEventListener('pointerdown', onPointerDown);
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => node.removeEventListener('pointerdown', onPointerDown)),
      );
      yield* Effect.forkScoped(
        Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            if (next.focusSeq !== seq) {
              seq = next.focusSeq;
              node.querySelector('input')?.focus();
            }
          }),
        ),
      );
      return yield* Effect.never;
    }).pipe(Effect.scoped),
);

const rejectTimer = Mount.makeStream(
  'IxTagRejectTimer',
  { args: { seq: Schema.Number, visible: Schema.Boolean } },
  (_node: unknown, args, changes) =>
    Stream.callback<typeof ixTagMessage.Type>((queue) =>
      Effect.gen(function* () {
        let timer: ReturnType<typeof setTimeout> | undefined;
        const arm = (seq: number, visible: boolean) => {
          if (timer !== undefined) {
            clearTimeout(timer);
            timer = undefined;
          }
          if (visible) {
            timer = setTimeout(() => {
              Queue.offerUnsafe(queue, ixTagMessage.RejectExpired({ seq }));
            }, IX_TAG_REJECT_MS);
          }
        };
        arm(args.seq, args.visible);
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            if (timer !== undefined) {
              clearTimeout(timer);
            }
          }),
        );
        yield* Effect.forkScoped(
          Stream.runForEach(changes, (next) => Effect.sync(() => arm(next.seq, next.visible))),
        );
      }),
    ),
);

const flashTimer = Mount.makeStream(
  'IxTagFlashTimer',
  { args: { seq: Schema.Number, active: Schema.Boolean } },
  (_node: unknown, args, changes) =>
    Stream.callback<typeof ixTagMessage.Type>((queue) =>
      Effect.gen(function* () {
        let timer: ReturnType<typeof setTimeout> | undefined;
        const arm = (seq: number, active: boolean) => {
          if (timer !== undefined) {
            clearTimeout(timer);
            timer = undefined;
          }
          if (active) {
            timer = setTimeout(() => {
              Queue.offerUnsafe(queue, ixTagMessage.FlashExpired({ seq }));
            }, IX_TAG_FLASH_MS);
          }
        };
        arm(args.seq, args.active);
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            if (timer !== undefined) {
              clearTimeout(timer);
            }
          }),
        );
        yield* Effect.forkScoped(
          Stream.runForEach(changes, (next) => Effect.sync(() => arm(next.seq, next.active))),
        );
      }),
    ),
);

const Control = Html.component(ixTagSpec).make({
  ...ixTagState,
  view: (h, model) => {
    const { uid, label, placeholder, hint, className, separators, max } = h.props;
    const tags = currentIxTags(h.props, model);
    const armedIndex = armedIxTagIndex(model, tags);
    const inputId = `${uid}-input`;
    const hintId = `${uid}-hint`;
    const pastePattern = ixTagSplitter(separators);
    const rejectionText = ixTagRejectionMessage(model.rejection, max);
    const showRejection = model.rejection?.visible === true && rejectionText.length > 0;
    const seen = new Map<string, number>();

    return h.div.class(stylex.props(ixTagInput.root).className, className).children(
      label === undefined
        ? null
        : h.label
            .key('label')
            .attr('for', inputId)
            .class(stylex.props(ixTagInput.label).className)
            .children(label),
      h.ul
        .key('list')
        .class(stylex.props(ixTagInput.list, ixInputsBWeb.tagList).className)
        .onMount(focusContainer({ focusSeq: model.focusSeq }))
        .children(
          tags.map((tag, index) => {
            const count = seen.get(tag) ?? 0;
            seen.set(tag, count + 1);
            const chipKey = count === 0 ? tag : `${tag}#${count}`;
            const lit = armedIndex === index || model.flashed === tag;
            return h.li
              .key(chipKey)
              .attr('role', 'listitem')
              .attr('data-armed', armedIndex === index ? 'true' : undefined)
              .class(
                stylex.props(ixTagInput.chip, lit && ixTagInput.chipLit, ixInputsBWeb.tagChip)
                  .className,
              )
              .children(
                h.span
                  .class(
                    stylex.props(
                      ixTagInput.chipText,
                      lit && ixTagInput.chipTextLit,
                      ixInputsBWeb.truncate,
                    ).className,
                  )
                  .children(tag),
                h.button
                  .attrs({
                    type: 'button',
                    tabindex: '-1',
                    'aria-label': `Remove ${tag}`,
                  })
                  .class(
                    stylex.props(
                      ixTagInput.remove,
                      lit && ixTagInput.removeLit,
                      ixInputsBWeb.tagRemove,
                      lit && ixInputsBWeb.tagRemoveLit,
                    ).className,
                  )
                  .on('click', ixTagMessage.Removed({ index, refocus: true }))
                  .children(Icon(h, { icon: X, size: 12, strokeWidth: 1.75 })),
              );
          }),
          h.li
            .key('field')
            .class(stylex.props(ixTagInput.entryWrap).className)
            .children(
              h.input
                .key('input')
                .value(model.draft)
                .attrs({
                  id: inputId,
                  type: 'text',
                  'aria-describedby': hintId,
                  'aria-label': label ? undefined : 'Tags',
                  placeholder,
                  autocomplete: 'off',
                  autocapitalize: 'off',
                  autocorrect: 'off',
                  spellcheck: 'false',
                  enterkeyhint: 'done',
                })
                .class(stylex.props(ixTagInput.input, ixInputsBWeb.tagInput).className)
                .on('input', ({ value }) => ixTagMessage.Typed({ value }))
                .on('focus', ixTagMessage.Focused())
                .on('blur', ixTagMessage.Blurred())
                .on(
                  'keydown',
                  (event) =>
                    !event.composing &&
                    claimsIxTagKey(
                      {
                        key: event.key,
                        start: event.selectionStart,
                        end: event.selectionEnd,
                      },
                      model.draft,
                      tags,
                      armedIndex,
                      separators,
                    )
                      ? ixTagMessage.Key({
                          key: event.key,
                          repeat: event.repeat,
                          start: event.selectionStart,
                          end: event.selectionEnd,
                        })
                      : undefined,
                  { preventDefault: true },
                )
                .on(
                  'paste',
                  ({ text }) =>
                    pastePattern.test(text) ? ixTagMessage.Pasted({ text }) : undefined,
                  { preventDefault: true },
                ),
            ),
        ),
      h.div
        .key('foot')
        .class(stylex.props(ixTagInput.foot).className)
        .onMount(rejectTimer({ seq: model.rejectSeq, visible: showRejection }))
        .children(
          showRejection
            ? h.p
                .key('message')
                .id(hintId)
                .class(stylex.props(ixTagInput.message, ixInputsBWeb.truncate).className)
                .children(rejectionText)
            : h.p
                .key('hint')
                .id(hintId)
                .class(stylex.props(ixTagInput.hint, ixInputsBWeb.truncate).className)
                .children(hint),
          max === undefined
            ? null
            : h.p
                .key('count')
                .class(stylex.props(ixTagInput.count, ixInputsBWeb.tabular).className)
                .children(`${tags.length} / ${max}`),
        ),
      h.span
        .key('status')
        .attrs({ role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' })
        .class(stylex.props(ixInputsBWeb.srOnly).className)
        .onMount(flashTimer({ seq: model.flashSeq, active: model.flashed !== null }))
        .children(model.announcement),
    );
  },
});

export function IxTagInput<M>(h: Html.H<M>, options: IxTagInputOptions<M> = {}) {
  const uid = h.id('ix-tag-input', options.key ?? 'default');
  return Control(h, ixTagBindings(uid, options));
}
