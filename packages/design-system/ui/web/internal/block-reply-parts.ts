import { withAlpha } from '@repo/design-system/ui/block-colors';
import { SOURCE_COLORS, SUCCESS } from '@repo/design-system/ui/block-reply-data';
import type { Source } from '@repo/design-system/ui/block-reply-data';
import type { IconOptions } from '@repo/design-system/ui/options';
import { blockReply as styles } from '@repo/design-system/ui/styles/block-reply';
import { icon as uiIcon } from '@repo/design-system/ui/web/icon';
import { stopGlyph, css, srOnly } from '@repo/design-system/ui/web/internal/agent-kit';
import { blockReplyWeb as web } from '@repo/design-system/ui/web/internal/block-reply.stylex';
import type { Html } from 'effect/ui/html';
import { ArrowUp, Check, ChevronDown, Copy, Database, Lightbulb } from 'lucide';

export type CopyActionOptions<M> = {
  readonly key: string;
  readonly label: string;
  readonly copied: boolean;
  readonly onPress: M;
  /** Show "Copy" or "Copied" beside the icon, on a pill. */
  readonly labelled?: boolean | undefined;
};

/** An icon button that copies a reply, shows a check for a moment and says so to a screen reader. */
export const copyAction = <M>(h: Html.H<M>, o: CopyActionOptions<M>) =>
  h.button
    .key(o.key)
    .attr('type', 'button')
    .attr('aria-label', o.copied ? `Copied: ${o.label}` : o.label)
    .attr('title', o.label)
    .class(
      css(
        o.labelled === true ? styles.copyPill : styles.action,
        web.hoverIcon,
        o.labelled === true ? web.ink : web.muted,
      ),
    )
    .on('click', o.onPress)
    .children(
      uiIcon(h, { icon: o.copied ? Check : Copy, size: 14 }),
      o.labelled === true && h.span.children(o.copied ? 'Copied' : 'Copy'),
      h.span
        .attr('role', 'status')
        .class(srOnly)
        .children(o.copied ? 'Copied' : ''),
    );

export type IconActionOptions<M> = {
  readonly key: string;
  readonly label: string;
  readonly icon: IconOptions['icon'];
  readonly onPress: M;
  readonly pressed?: boolean | undefined;
  readonly disabled?: boolean | undefined;
};

const pressedValue = (pressed: boolean | undefined): 'true' | 'false' | undefined => {
  if (pressed === undefined) {
    return;
  }
  return pressed ? 'true' : 'false';
};

/** A 28px icon button under a reply. */
export const iconAction = <M>(h: Html.H<M>, o: IconActionOptions<M>) =>
  h.button
    .key(o.key)
    .attr('type', 'button')
    .attr('aria-label', o.label)
    .attr('title', o.label)
    .attr('aria-pressed', pressedValue(o.pressed))
    .attr('disabled', o.disabled === true ? '' : undefined)
    .class(css(styles.action, web.hoverIcon, o.pressed === true ? web.ink : web.muted))
    .on('click', o.onPress)
    .children(uiIcon(h, { icon: o.icon, size: 14 }));

/** The sparkle disc beside an assistant message. */
export const assistantDisc = <M>(h: Html.H<M>, icon: IconOptions['icon']) =>
  h.span
    .attr('aria-hidden', 'true')
    .class(css(styles.disc))
    .style({ backgroundColor: withAlpha(SUCCESS, 0.15) })
    .children(uiIcon(h, { icon, size: 14, color: SUCCESS }));

/** Overlapped discs, one for each source, as in the answer's source stack. */
const stack = <M>(h: Html.H<M>, sources: ReadonlyArray<Source>) =>
  h.span
    .attr('aria-hidden', 'true')
    .class(css(styles.stack))
    .children(
      sources.map((s, i) =>
        h.span
          .key(`stack-${s.n}`)
          .class(css(styles.stackDisc, web.stackRing, i > 0 && styles.stackOverlap))
          .style({ backgroundColor: SOURCE_COLORS[s.tone].dot }),
      ),
    );

export type SourceStripOptions<M> = {
  readonly key: string;
  /** The bold word before the stack, such as "Read clinic records". */
  readonly label: string;
  readonly sources: ReadonlyArray<Source>;
  readonly open: boolean;
  readonly onToggle: M;
  /** The card that is lit, from a citation press; 0 for none. */
  readonly lit: number;
};

/** The "n sources" toggle and the cards it opens. */
export const sourceStrip = <M>(h: Html.H<M>, o: SourceStripOptions<M>) => {
  const id = `${o.key}-cards`;
  const cards = h.div
    .key(`${o.key}-panel`)
    .attr('id', id)
    .class(css(styles.cards))
    .children(
      o.sources.map((s) => {
        const colors = SOURCE_COLORS[s.tone];
        return h.article
          .key(`${o.key}-card-${s.n}`)
          .attr('id', `${o.key}-source-${s.n}`)
          .class(css(styles.card, o.lit === s.n && styles.cardLit))
          .children(
            h.span
              .attr('aria-hidden', 'true')
              .class(css(styles.cardTile))
              .style({ backgroundColor: colors.wash, color: colors.ink })
              .children(String(s.n)),
            h.span
              .class(css(styles.cardText))
              .children(
                h.span.class(css(styles.cardTitle, web.clip)).children(s.title),
                h.span.class(css(styles.cardWhere, web.clip)).children(s.where),
              ),
          );
      }),
    );
  return h.div
    .key(o.key)
    .class(css(styles.sources))
    .children(
      h.button
        .key(`${o.key}-toggle`)
        .attr('type', 'button')
        .attr('aria-expanded', o.open ? 'true' : 'false')
        .attr('aria-controls', id)
        .class(css(styles.sourceToggle, o.open && styles.sourceToggleOpen, web.hover))
        .on('click', o.onToggle)
        .children(
          uiIcon(h, { icon: Database, size: 14, color: SUCCESS }),
          h.span.class(css(styles.sourceLabel)).children(o.label),
          stack(h, o.sources),
          h.span.class(css(styles.sourceCount)).children(`${o.sources.length} sources`),
          uiIcon(h, {
            icon: ChevronDown,
            size: 14,
            color: 'var(--fg-muted)',
            className: css(web.turn, o.open && web.open),
          }),
        ),
      o.open ? cards : '',
    );
};

export type ThoughtOptions<M> = {
  readonly key: string;
  /** "Thought for 4 s", "Thinking" while it runs. */
  readonly label: string;
  readonly open: boolean;
  readonly onToggle: M;
  readonly text: string;
  readonly pending?: boolean | undefined;
};

/** The "Thought for" disclosure. */
export const thought = <M>(h: Html.H<M>, o: ThoughtOptions<M>) => {
  const id = `${o.key}-text`;
  return h.div
    .key(o.key)
    .class(css(styles.thought))
    .children(
      o.pending === true
        ? h.div
            .attr('role', 'status')
            .class(css(styles.thoughtPending))
            .children(uiIcon(h, { icon: Lightbulb, size: 14, className: css(web.pulse) }), o.label)
        : h.button
            .attr('type', 'button')
            .attr('aria-expanded', o.open ? 'true' : 'false')
            .attr('aria-controls', id)
            .class(css(styles.thoughtButton, web.hover, o.open ? web.ink : web.muted))
            .on('click', o.onToggle)
            .children(
              uiIcon(h, { icon: Lightbulb, size: 14 }),
              o.label,
              uiIcon(h, {
                icon: ChevronDown,
                size: 12,
                className: css(web.turn, !o.open && web.closed),
              }),
            ),
      o.open && o.pending !== true
        ? h.p.attr('id', id).class(css(styles.thoughtText)).children(o.text)
        : '',
    );
};

export type SendButtonOptions<M> = {
  readonly key: string;
  /** "Send" or "Send follow-up". */
  readonly label: string;
  readonly busy: boolean;
  readonly disabled: boolean;
  readonly onSend: M;
  readonly onStop: M;
  readonly small?: boolean | undefined;
};

/** The arrow that sends, which becomes the stop square while a reply streams. */
export const sendButton = <M>(h: Html.H<M>, o: SendButtonOptions<M>) =>
  o.busy
    ? h.button
        .key(`${o.key}-stop`)
        .attr('type', 'button')
        .attr('aria-label', 'Stop the reply')
        .attr('title', 'Stop (Escape)')
        .class(css(styles.send, styles.sendStop, web.sendStop, o.small === true && styles.small))
        .on('click', o.onStop)
        .children(stopGlyph(h, 10))
    : h.button
        .key(`${o.key}-send`)
        .attr('type', 'submit')
        .attr('aria-label', o.label)
        .attr('disabled', o.disabled ? '' : undefined)
        .class(css(styles.send, web.sendOn, o.small === true && styles.small))
        .on('click', o.onSend)
        .children(uiIcon(h, { icon: ArrowUp, size: 16 }));
