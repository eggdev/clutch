import { DIFF, SUGGESTIONS, replyWords } from '@repo/design-system/ui/block-ai-side-panel-data';
import {
  PanelMessage as Message,
  panelKey,
} from '@repo/design-system/ui/block-ai-side-panel-state';
import type {
  PanelModel,
  PanelTurn,
  panelView,
} from '@repo/design-system/ui/block-ai-side-panel-state';
import { wordDiff } from '@repo/design-system/ui/block-prompt-studio-data';
import { blockAiSidePanel as styles } from '@repo/design-system/ui/styles/block-ai-side-panel';
import { Icon } from '@repo/design-system/ui/web/icon';
import { Caret, StopGlyph, agentButton, css } from '@repo/design-system/ui/web/internal/agent-kit';
import { searchFocusMover } from '@repo/design-system/ui/web/internal/block-ai-search-bar-mount';
import { blockAiSidePanelWeb as web } from '@repo/design-system/ui/web/internal/block-ai-side-panel.stylex';
import type { Html } from 'effect/ui/html';
import { ArrowUp, Check, Sparkles, Undo2, X } from 'lucide';

type H = Html.H<typeof Message.Type>;
type View = ReturnType<typeof panelView>;
type Keys = {
  readonly key: string;
  readonly shift: boolean;
  readonly composing: boolean;
};

/** A word diff as inline text: removed words struck through in red, added words in green. */
const diffText = (h: H, before: string, after: string, key: string) =>
  wordDiff(before, after).map((part, i) => {
    if (part.kind === 'same') {
      return h.span.key(`${key}-${i}`).children(part.text);
    }
    if (part.kind === 'del') {
      return h.del
        .key(`${key}-${i}`)
        .class(css(styles.mark, styles.del))
        .style({
          backgroundColor: DIFF.delWash,
          color: DIFF.delInk,
          textDecorationColor: DIFF.delLine,
        })
        .children(part.text);
    }
    return h.ins
      .key(`${key}-${i}`)
      .class(css(styles.mark, styles.ins))
      .style({ backgroundColor: DIFF.addWash, color: DIFF.addInk })
      .children(part.text);
  });

const editBody = (h: H, t: PanelTurn) =>
  t.state === 'dismissed'
    ? h.p.class(css(styles.editNote)).children('Edit dismissed.')
    : h.p
        .attr('aria-label', 'Proposed edit')
        .class(css(styles.diff))
        .children(...diffText(h, t.before, t.after, `diff-${t.id}`));

const decision = (h: H, t: PanelTurn) => {
  if (t.state === 'pending') {
    return h.div.class(css(styles.decide)).children(
      agentButton(h, { variant: 'primary', height: 8, pad: 3 })
        .key(`apply-${t.id}`)
        .on('click', Message.Applied({ id: t.id }))
        .children(Icon(h, { icon: Check, size: 14 }), 'Apply'),
      agentButton(h, { variant: 'outline', height: 8, pad: 3 })
        .key(`dismiss-${t.id}`)
        .on('click', Message.Dismissed({ id: t.id }))
        .children(Icon(h, { icon: X, size: 14 }), 'Dismiss'),
    );
  }
  if (t.state === 'applied') {
    return h.div
      .attr('role', 'status')
      .class(css(styles.applied))
      .children(
        h.span
          .class(css(styles.appliedText))
          .children(
            Icon(h, { icon: Check, size: 14, color: DIFF.applied }),
            'Applied to the page.',
          ),
        agentButton(h, { variant: 'ghost', height: 7, pad: 2, ink: true, extra: [styles.undo] })
          .key(`undo-${t.id}`)
          .on('click', Message.Undone({ id: t.id }))
          .children(Icon(h, { icon: Undo2, size: 14 }), 'Undo'),
      );
  }
  return '';
};

const editCard = (h: H, t: PanelTurn) =>
  h.div.key(`edit-${t.id}`).class(css(styles.edit)).children(editBody(h, t), decision(h, t));

const turnView = (h: H, t: PanelTurn, v: View, model: PanelModel) => {
  const live = t === v.last && model.live;
  const count = v.shownWords(t);
  const done = !live && t.shown < 0;
  return h.div
    .key(`turn-${t.id}`)
    .class(css(styles.turn))
    .children(
      h.div
        .class(css(styles.said))
        .children(
          t.quote === '' ? '' : h.p.class(css(styles.quote)).children(`“${t.quote}”`),
          h.p.class(css(styles.question)).children(t.question),
        ),
      live && v.thinking
        ? h.p.class(css(styles.thinking)).children(
            Icon(h, {
              icon: Sparkles,
              size: 14,
              color: 'var(--accent)',
              className: css(web.noShrink),
            }),
            'Reading the page',
          )
        : h.p
            .class(css(styles.reply))
            .children(replyWords(t.reply).slice(0, count).join(''), ...(live ? [Caret(h)] : [])),
      done && t.edit >= 0 ? editCard(h, t) : '',
      !live && t.shown >= 0 ? h.p.class(css(styles.stopped)).children('Stopped.') : '',
    );
};

export const introView = (h: H) =>
  h.p
    .class(css(styles.intro))
    .children('Fern reads only this page. Ask a question, or select a passage and ask about it.');

export const turnsView = (h: H, model: PanelModel, v: View) =>
  model.turns.map((t) => turnView(h, t, v, model));

const suggestion = (h: H, s: string, model: PanelModel) =>
  h.button
    .key(`suggest-${s}`)
    .attr('type', 'button')
    .attr('aria-pressed', model.asked === s ? 'true' : 'false')
    .attr('disabled', model.live ? '' : undefined)
    .class(
      css(
        styles.suggestion,
        web.suggestion,
        model.asked === s ? web.suggestionOn : web.suggestionIdle,
        model.live && styles.suggestionOff,
      ),
    )
    .on('click', Message.Suggested({ text: s }))
    .children(s);

export const composer = (h: H, model: PanelModel) =>
  h.div
    .class(css(styles.composer))
    .onMount(searchFocusMover({ seq: model.focusN, target: 'composer' }))
    .children(
      h.div
        .attr('role', 'group')
        .attr('aria-label', 'Suggestions')
        .class(css(styles.suggestions))
        .children(...SUGGESTIONS.map((s) => suggestion(h, s, model))),
      model.context === ''
        ? ''
        : h.div.class(css(styles.context)).children(
            h.span.class(css(styles.contextText)).children(`About: “${model.context}”`),
            h.button
              .attr('type', 'button')
              .attr('aria-label', 'Clear the selected passage')
              .class(css(styles.contextClear, web.contextClear))
              .on('click', Message.ClearContext())
              .children(Icon(h, { icon: X, size: 12 })),
          ),
      h.form
        .class(css(styles.form))
        .on('submit', Message.Submitted(), { preventDefault: true })
        .children(
          h.textarea
            .attr('data-focus', 'composer')
            .attr(
              'aria-label',
              model.context === '' ? 'Ask about this page' : 'Ask about the selected passage',
            )
            .attr(
              'placeholder',
              model.context === '' ? 'Ask about this page' : 'Ask about the selection',
            )
            .attr('rows', '1')
            .class(css(styles.field, web.field))
            .value(model.draft)
            .on('input', ({ value }: { readonly value: string }) => Message.Typed({ value }))
            .on('keydown', (e: Keys) => panelKey(e, model.live), { preventDefault: true }),
          // One button for Send and Stop, so focus stays on it while the reply streams.
          h.button
            .key('send')
            .attr('type', model.live ? 'button' : 'submit')
            .attr('aria-label', model.live ? 'Stop the reply' : 'Send')
            .attr('title', model.live ? 'Stop (Escape)' : 'Send')
            .attr('disabled', !model.live && model.draft.trim() === '' ? '' : undefined)
            .class(
              css(
                styles.send,
                web.send,
                !model.live && model.draft.trim() === '' && styles.sendOff,
              ),
            )
            .on('click', () => (model.live ? Message.Stopped() : undefined))
            .children(model.live ? StopGlyph(h) : Icon(h, { icon: ArrowUp, size: 16 })),
        ),
    );
