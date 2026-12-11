import { tokenize } from '@repo/design-system/ui/agent-kit';
import { MARK } from '@repo/design-system/ui/block-ai-inline-edit-data';
import type { BlockAiInlineEditOptions } from '@repo/design-system/ui/block-ai-inline-edit-options';
import {
  InlineEditMessage as Message,
  inlineEditSpec,
  inlineEditState,
  inlineEditView,
} from '@repo/design-system/ui/block-ai-inline-edit-state';
import type {
  InlineEditModel,
  InlineEditView,
} from '@repo/design-system/ui/block-ai-inline-edit-state';
import { withAlpha } from '@repo/design-system/ui/block-colors';
import { agentKit as kit } from '@repo/design-system/ui/styles/agent-kit';
import { blockAiInlineEdit as styles } from '@repo/design-system/ui/styles/block-ai-inline-edit';
import { icon as uiIcon } from '@repo/design-system/ui/web/icon';
import { caret, agentButton, css, srOnly } from '@repo/design-system/ui/web/internal/agent-kit';
import { inlineEditFocus } from '@repo/design-system/ui/web/internal/block-ai-inline-edit-focus';
import {
  bar,
  field,
  prompt,
} from '@repo/design-system/ui/web/internal/block-ai-inline-edit-panels';
import { blockAiInlineEditWeb as web } from '@repo/design-system/ui/web/internal/block-ai-inline-edit.stylex';
import { Html } from 'effect/ui/html';
import { Check, Redo2, Sparkles, Undo2, X } from 'lucide';

type H = Html.H<typeof Message.Type>;
type Keys = {
  readonly key: string;
  readonly shift: boolean;
  readonly ctrl: boolean;
  readonly meta: boolean;
  readonly alt: boolean;
};

const marks = (head: boolean) =>
  css(styles.sentence, web.sentence, head && styles.sentenceHead, head && web.underline);

/** One sentence, with the rewrite that is waiting on it. */
const sentence = (h: H, text: string, i: number, model: InlineEditModel, v: InlineEditView) => {
  const { review } = v;
  const k = review === null ? -1 : review.indices.indexOf(i);
  const selected = i >= v.lo && i <= v.hi;
  const isHead = i === model.head && (!selected || (review === null && model.panel === 'closed'));
  const original = h.span
    .key(`s-${i}`)
    .attr('data-index', String(i))
    .class(marks(isHead))
    .style({
      ...(selected ? { backgroundColor: MARK.selected } : {}),
      ...(isHead ? { textDecorationColor: MARK.head } : {}),
    })
    .on(
      'click',
      (e: { readonly shift: boolean }) => Message.Select({ index: i, extend: e.shift }),
      {
        preventDefault: false,
      },
    )
    .children(`${text} `);
  const decision = review === null || k < 0 ? undefined : review.decided[k];
  if (review === null || k < 0 || decision === 'r') {
    return [original];
  }
  const rewrite = review.texts[k] ?? '';
  if (decision === 'a') {
    return [h.span.key(`s-${i}`).class(css(styles.sentence)).children(`${rewrite} `)];
  }
  const words = tokenize(rewrite);
  const n = v.written[k] ?? 0;
  const complete = n === words.length;
  return [
    h.span
      .key(`s-${i}`)
      .attr('data-index', String(i))
      .class(css(styles.sentence, web.sentence, styles.sentenceStruck))
      .style({ textDecorationColor: MARK.struck })
      .children(`${text} `),
    h.span
      .key(`n-${i}`)
      .class(css(styles.sentence))
      .style({ backgroundColor: MARK.added, color: MARK.addedInk })
      .children(words.slice(0, n).join(''), v.streaming && !complete ? caret(h) : ''),
    complete
      ? h.span
          .key(`d-${i}`)
          .class(css(styles.decide))
          .children(
            agentButton(h, { variant: 'outline', height: 6, square: true })
              .attr('aria-label', `Accept the change to sentence ${i + 1}`)
              .on('click', Message.Accepted({ at: i }))
              .children(uiIcon(h, { icon: Check, size: 12 })),
            agentButton(h, { variant: 'outline', height: 6, square: true })
              .attr('aria-label', `Reject the change to sentence ${i + 1}`)
              .on('click', Message.Rejected({ at: i }))
              .children(uiIcon(h, { icon: X, size: 12 })),
          )
      : '',
  ];
};

const documentKeys = (e: Keys) => {
  const mod = e.ctrl || e.meta;
  if (mod && e.key.toLowerCase() === 'k') {
    return Message.Opened();
  }
  const plain = !mod && !e.alt;
  if (plain && (e.key === 'ArrowRight' || e.key === 'ArrowDown')) {
    return Message.Move({ delta: 1, extend: e.shift });
  }
  return plain && (e.key === 'ArrowLeft' || e.key === 'ArrowUp')
    ? Message.Move({ delta: -1, extend: e.shift })
    : undefined;
};

const iconButton = (
  h: H,
  label: string,
  icon: typeof Undo2,
  enabled: boolean,
  message: typeof Message.Type,
) =>
  agentButton(h, { variant: 'ghost', height: 8, square: true, disabled: !enabled })
    .key(label)
    .attr('aria-label', label)
    .attr('disabled', enabled ? undefined : '')
    .on('click', message)
    .children(uiIcon(h, { icon, size: 16 }));

const header = (h: H, model: InlineEditModel, v: InlineEditView) =>
  h.header.class(css(styles.header)).children(
    h.div.class(css(styles.who)).children(
      h.span
        .attr('aria-hidden', 'true')
        .class(css(styles.avatar))
        .style({ backgroundColor: withAlpha(MARK.sky.fill, 0.2), color: MARK.sky.ink })
        .children('PN'),
      h.div.children(
        h.h2.class(css(styles.docTitle)).children('Late cancellation policy'),
        h.p
          .class(css(styles.docSub))
          .children(`Priya Nair, Harbour Street, ${model.edited ? 'edited' : 'saved'}`),
      ),
    ),
    h.div.class(css(styles.tools)).children(
      iconButton(h, 'Undo', Undo2, model.past.length > 0 && v.review === null, Message.Undone()),
      iconButton(h, 'Redo', Redo2, model.future.length > 0 && v.review === null, Message.Redone()),
      agentButton(h, { variant: 'outline', height: 9, pad: 3, ink: true, extra: [styles.rewrite] })
        .key('rewrite')
        .attr('aria-keyshortcuts', 'Control+K Meta+K')
        .attr('disabled', v.review === null ? undefined : '')
        .on('click', Message.Opened())
        .children(
          uiIcon(h, { icon: Sparkles, size: 16 }),
          'Rewrite',
          h.kbd.class(css(styles.kbd)).children('Ctrl K'),
        ),
    ),
  );

const paragraphs = (h: H, model: InlineEditModel, v: InlineEditView) => {
  let at = 0;
  return model.paras.flatMap((p, pi) => {
    const first = at;
    const content = p.flatMap((s) => sentence(h, s, at++, model, v));
    const showsPanel = v.promptTarget >= first && v.promptTarget <= at - 1;
    const panel = model.panel === 'prompt' ? prompt(h, model, v) : bar(h, model, v);
    return [
      h.div.key(`p-${pi}`).children(h.p.class(css(styles.paragraph)).children(...content)),
      showsPanel ? panel : '',
    ];
  });
};

const Control = Html.component(inlineEditSpec).make({
  ...inlineEditState,
  view: (h, model) => {
    const v = inlineEditView(model);
    return h.section
      .attr('aria-label', 'Late cancellation policy')
      .class(css(kit.surface), h.props.className)
      .on(
        'keydown',
        ({ key }: { readonly key: string }) => {
          if (key === 'Escape' && v.streaming) {
            return Message.Stopped();
          }
          return key === 'Escape' && model.panel === 'prompt' ? Message.Closed() : undefined;
        },
        { preventDefault: false },
      )
      .children(
        header(h, model, v),
        h.div
          .class(css(styles.body))
          .onMount(inlineEditFocus({ seq: model.focusSeq, target: model.focusTarget }))
          .children(
            h.div
              .attr('tabindex', '0')
              .attr('role', 'group')
              .attr('aria-roledescription', 'document')
              .attr(
                'aria-label',
                'Policy text. Arrows move between sentences, Shift with an arrow selects, Control K asks for a rewrite.',
              )
              .attr('data-focus', 'doc')
              .class(css(styles.doc, web.doc))
              .on('keydown', documentKeys, { preventDefault: true })
              .children(...paragraphs(h, model, v)),
            h.p.attr('role', 'status').class(srOnly).children(v.status),
            h.div.class(css(styles.add)).children(
              field(h, styles.addField)
                .attr('aria-label', 'Add a sentence')
                .attr('placeholder', 'Start a new sentence, for example: Please call')
                .attr('autocomplete', 'off')
                .value(model.draft)
                .on('input', ({ value }: { readonly value: string }) =>
                  Message.DraftTyped({ value }),
                )
                .on(
                  'keydown',
                  ({ key }: { readonly key: string }) =>
                    key === 'Enter' ? Message.Appended() : undefined,
                  {
                    preventDefault: false,
                  },
                ),
            ),
          ),
      );
  },
});

/**
 * Rewrite sentences in a document. Pick one or more sentences (arrow keys move
 * between them, Shift extends, Ctrl K or the Rewrite button asks), choose a
 * style, then accept or reject each change as it is written. The rewrites are
 * sample text, three styles for each sentence, and Stop or Escape ends a rewrite
 * and keeps the changes that were finished.
 */
export function blockAiInlineEdit<M>(h: Html.H<M>, options: BlockAiInlineEditOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.className === undefined ? {} : { className: options.className }),
      ...(options.wordMs === undefined ? {} : { wordMs: options.wordMs }),
    },
  });
}
