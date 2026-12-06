import { LINK, RELATED, SOURCES } from '@repo/design-system/ui/block-ai-answer-data';
import type { AnswerSource } from '@repo/design-system/ui/block-ai-answer-data';
import { AnswerMessage as Message } from '@repo/design-system/ui/block-ai-answer-state';
import { menuItem } from '@repo/design-system/ui/menu-nodes';
import { blockAiAnswer as styles } from '@repo/design-system/ui/styles/block-ai-answer';
import { blockAiAnswerParts as partsStyles } from '@repo/design-system/ui/styles/block-ai-answer-parts';
import { textField } from '@repo/design-system/ui/styles/text-field';
import { DropdownMenu } from '@repo/design-system/ui/web/dropdown-menu';
import { Icon } from '@repo/design-system/ui/web/icon';
import { agentButton, css } from '@repo/design-system/ui/web/internal/agent-kit';
import { blockAiAnswerWeb as web } from '@repo/design-system/ui/web/internal/block-ai-answer.stylex';
import { CopyPill } from '@repo/design-system/ui/web/internal/block-answer-blocks';
import { Popover } from '@repo/design-system/ui/web/popover';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { ChevronDown, Plus, RotateCw, Share2, Sparkles } from 'lucide';

type H = Html.H<typeof Message.Type>;

/** The "n sources" toggle and the cards it opens. */
export const strip = (
  h: H,
  o: { readonly open: boolean; readonly lit: number; readonly pending: boolean },
) => {
  const key = 'ai-answer-sources';
  const id = `${key}-cards`;
  const stack = h.span
    .attr('aria-hidden', 'true')
    .class(css(partsStyles.stack))
    .children(
      SOURCES.map((s, i) =>
        h.span
          .key(`stack-${s.n}`)
          .class(css(partsStyles.stackDisc, web.stackRing, i > 0 && partsStyles.stackOverlap))
          .style({ backgroundColor: s.dot })
          .children(s.initial),
      ),
    );
  const card = (s: AnswerSource) =>
    h.article
      .key(`${key}-card-${s.n}`)
      .attr('id', `${key}-source-${s.n}`)
      .class(
        css(
          partsStyles.card,
          web.card,
          o.lit === s.n && partsStyles.cardLit,
          o.lit === s.n && web.cardLit,
        ),
      )
      .children(
        h.span
          .class(css(partsStyles.cardWhere))
          .children(
            h.span
              .attr('aria-hidden', 'true')
              .class(css(partsStyles.cardDot))
              .style({ backgroundColor: s.dot }),
            `${s.n}. ${s.where}`,
          ),
        h.span
          .class(css(partsStyles.cardText))
          .children(
            h.span.class(css(partsStyles.cardTitle)).children(s.title),
            h.span.class(css(partsStyles.cardNote)).children(s.note),
          ),
      );
  return h.div
    .key(key)
    .class(css(partsStyles.strip))
    .children(
      h.button
        .key(`${key}-toggle`)
        .attr('type', 'button')
        .attr('aria-expanded', o.open ? 'true' : 'false')
        .attr('aria-controls', id)
        .class(css(partsStyles.stripToggle, web.stripToggle, o.open && partsStyles.stripOpen))
        .on('click', Message.ToggledSources())
        .children(
          stack,
          h.span
            .class(css(partsStyles.stripLabel))
            .children(o.pending ? 'Reading sources' : `${SOURCES.length} sources`),
          Icon(h, {
            icon: ChevronDown,
            size: 14,
            color: 'var(--fg-muted)',
            className: css(web.turn, o.open && web.open),
          }),
        ),
      o.open
        ? h.div
            .key(`${key}-panel`)
            .attr('id', id)
            .class(css(partsStyles.cards))
            .children(SOURCES.map(card))
        : '',
    );
};

/** New thread on the left, Share on the right. */
export const header = (h: H, copied: string) =>
  h.header.class(css(styles.header)).children(
    agentButton(h, {
      variant: 'ghost',
      height: 8,
      pad: 3,
      ink: true,
      extra: [styles.square, styles.newThread],
    })
      .on('click', Message.NewThread())
      .children(Icon(h, { icon: Plus, size: 16, color: 'var(--fg-muted)' }), 'New thread'),
    Popover(h, {
      key: 'ai-answer-share',
      align: 'end',
      view: (p) =>
        h.div.class(css(web.contents)).children(
          p
            .trigger(
              agentButton(h, {
                variant: 'outline',
                height: 8,
                pad: 3,
                ink: true,
                extra: [styles.square],
              }),
            )
            .children(Icon(h, { icon: Share2, size: 14 }), 'Share'),
          p.content({ width: 360 })?.children(
            h.p.class(css(partsStyles.shareTitle)).children('Share this answer'),
            h.p
              .class(css(partsStyles.shareNote))
              .children('Anyone in Fernhill with the link can read it.'),
            h.div.class(css(partsStyles.shareRow)).children(
              h.input
                .attr('readonly', '')
                .attr('aria-label', 'Link to this answer')
                .attr('value', LINK)
                .class(css(partsStyles.link, web.linkField)),
              CopyPill(h, {
                key: 'ai-answer-copy-link',
                label: 'Copy link',
                copied: copied === 'link',
                onPress: Message.Copy({ id: 'link', value: LINK }),
                variant: 'link',
              }),
            ),
          ) ?? '',
        ),
    }),
  );

/** The Regenerate menu. */
export const regenerate = (h: H) =>
  DropdownMenu(h, {
    key: 'ai-answer-regenerate',
    align: 'start',
    className: css(web.menu),
    trigger: agentButton(h, {
      variant: 'ghost',
      height: 8,
      pad: 3,
      ink: true,
      extra: [styles.square, styles.regenerate],
    }).children(
      Icon(h, { icon: RotateCw, size: 14 }),
      'Regenerate',
      Icon(h, { icon: ChevronDown, size: 14, color: 'var(--fg-muted)' }),
    ),
    nodes: [
      menuItem(
        { value: 'full', onSelect: () => Message.Regenerated({ variant: 'full' }) },
        'Regenerate',
      ),
      menuItem(
        { value: 'short', onSelect: () => Message.Regenerated({ variant: 'short' }) },
        'Shorter',
      ),
      menuItem(
        { value: 'detail', onSelect: () => Message.Regenerated({ variant: 'detail' }) },
        'With more detail',
      ),
    ],
  });

/** What shows before the first question: a prompt and three questions to start from. */
export const empty = (h: H) =>
  h.div.class(css(styles.empty)).children(
    Icon(h, { icon: Sparkles, size: 24, color: 'var(--success-fg)' }),
    h.h2.class(css(styles.emptyTitle, web.tight)).children('Ask a question'),
    h.p
      .class(css(styles.emptySub))
      .children(
        'Answers cite the sources they were built from. They are sample text in this demo.',
      ),
    h.div.class(css(styles.starters)).children(
      RELATED.map((r, i) =>
        h.button
          .key(`start-${i}`)
          .attr('type', 'button')
          .class(css(styles.starter, web.starter))
          .on('click', Message.Asked({ topic: i + 1, question: r.question }))
          .children(r.question),
      ),
    ),
  );

/** The three related questions under a finished answer. */
export const related = (h: H) =>
  h.section
    .attr('aria-label', 'Related questions')
    .class(css(styles.related))
    .children(
      h.h3.class(css(styles.relatedTitle)).children('Related'),
      h.ul.class(css(styles.relatedList, web.list)).children(
        RELATED.map((r, i) =>
          h.li.key(`related-${i}`).children(
            h.button
              .attr('type', 'button')
              .class(css(styles.relatedItem, web.related))
              .on('click', Message.Asked({ topic: i + 1, question: r.question }))
              .children(r.question, Icon(h, { icon: Plus, size: 14, color: 'var(--fg-muted)' })),
          ),
        ),
      ),
    );

/** The follow-up box: a field, with Send under it. */
export const field = (h: H, label: string, draft: string, live: boolean) => {
  const send = draft.trim() === '' || live ? Message.Typed({ value: draft }) : Message.Submitted();
  const keys = (e: {
    readonly key: string;
    readonly shift: boolean;
    readonly composing: boolean;
  }) => {
    if (e.key === 'Escape' && live) {
      return Message.Stopped();
    }
    // A bare Enter never adds a line: it sends, or leaves the draft as it is.
    return e.key === 'Enter' && !e.shift && !e.composing ? send : undefined;
  };
  return h.textarea
    .class(
      stylex.props(textField.field, textField['multiline'], styles.field, web.field).className ??
        '',
    )
    .attr('aria-label', label)
    .attr('placeholder', label)
    .attr('rows', '1')
    .value(draft)
    .on('input', ({ value }: { readonly value: string }) => Message.Typed({ value }))
    .on('keydown', keys, { preventDefault: true });
};
