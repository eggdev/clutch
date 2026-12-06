import { LEAD, arrived, replyAt, unitsOf } from '@repo/design-system/ui/block-ai-chat-data';
import type { Turn } from '@repo/design-system/ui/block-ai-chat-data';
import { ChatMessage as Message } from '@repo/design-system/ui/block-ai-chat-state';
import type { ChatModel } from '@repo/design-system/ui/block-ai-chat-state';
import { plainText } from '@repo/design-system/ui/block-reply-data';
import { blockAiChat as styles } from '@repo/design-system/ui/styles/block-ai-chat';
import { blockReply as replyStyles } from '@repo/design-system/ui/styles/block-reply';
import { textField } from '@repo/design-system/ui/styles/text-field';
import { Icon } from '@repo/design-system/ui/web/icon';
import { agentButton, css } from '@repo/design-system/ui/web/internal/agent-kit';
import { questionMarker } from '@repo/design-system/ui/web/internal/block-ai-chat-marker.stylex';
import { blockAiChatWeb as web } from '@repo/design-system/ui/web/internal/block-ai-chat.stylex';
import { renderBlocks } from '@repo/design-system/ui/web/internal/block-reply-blocks';
import {
  AssistantDisc,
  CopyAction,
  IconAction,
  SourceStrip,
  Thought,
} from '@repo/design-system/ui/web/internal/block-reply-parts';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { Pencil, RotateCw, Sparkles, ThumbsDown, ThumbsUp } from 'lucide';

type H = Html.H<typeof Message.Type>;
type KeyInfo = { readonly key: string; readonly shift: boolean; readonly composing: boolean };

/** Escape cancels an edit, Enter sends it, Shift+Enter breaks the line. */
const editKey = (e: KeyInfo) => {
  if (e.key === 'Escape') {
    return Message.EditCancelled();
  }
  return e.key === 'Enter' && !e.shift && !e.composing ? Message.EditSent() : undefined;
};

/** The editor that replaces a question while it is being edited. */
const editor = (h: H, text: string) =>
  h.form
    .class(css(styles.edit))
    .on('submit', Message.EditSent(), { preventDefault: true })
    .children(
      h.textarea
        .class(
          stylex.props(
            textField.field,
            textField['multiline'],
            web.field,
            styles.editField,
            web.editField,
          ).className ?? '',
        )
        .attr('aria-label', 'Edit your message')
        .attr('data-autofocus', '')
        .value(text)
        .on('input', ({ value }: { readonly value: string }) => Message.EditTyped({ value }))
        .on('keydown', (e: KeyInfo) => editKey(e), { preventDefault: true }),
      h.div.class(css(styles.editButtons)).children(
        agentButton(h, { variant: 'ghost', height: 8, pad: 3, ink: true })
          .on('click', Message.EditCancelled())
          .children('Cancel'),
        agentButton(h, { variant: 'primary', height: 8, pad: 3 })
          .attr('type', 'submit')
          .attr('disabled', text.trim() === '' ? '' : undefined)
          .children('Send'),
      ),
    );

const question = (h: H, t: Turn, editing: { readonly text: string } | null, busy: boolean) => {
  if (editing !== null) {
    return editor(h, editing.text);
  }
  return h.div.class(css(styles.questionRow, questionMarker)).children(
    h.button
      .attr('type', 'button')
      .attr('aria-label', 'Edit message')
      .attr('title', 'Edit message')
      .attr('disabled', busy ? '' : undefined)
      .class(css(styles.editButton, web.edit))
      .on('click', Message.EditStarted({ turn: t.id }))
      .children(Icon(h, { icon: Pencil, size: 14 })),
    h.p.class(css(styles.bubble)).children(t.q),
  );
};

/** Copy, retry, the two ratings, and "Stopped" after a reply that was cut short. */
const actions = (h: H, model: ChatModel, t: Turn, busy: boolean) => {
  const copyId = `copy-${t.id}`;
  return h.div.class(css(replyStyles.actions)).children(
    CopyAction(h, {
      key: copyId,
      label: 'Copy reply',
      copied: model.copied === copyId,
      onPress: Message.Copy({ id: copyId, value: plainText(replyAt(t.reply).blocks) }),
    }),
    IconAction(h, {
      key: `retry-${t.id}`,
      label: 'Retry',
      icon: RotateCw,
      onPress: Message.Retried({ turn: t.id }),
      disabled: busy,
    }),
    IconAction(h, {
      key: `up-${t.id}`,
      label: 'Good reply',
      icon: ThumbsUp,
      pressed: t.rating === 'up',
      onPress: Message.Rated({ turn: t.id, rating: 'up' }),
    }),
    IconAction(h, {
      key: `down-${t.id}`,
      label: 'Poor reply',
      icon: ThumbsDown,
      pressed: t.rating === 'down',
      onPress: Message.Rated({ turn: t.id, rating: 'down' }),
    }),
    t.stopped ? h.span.class(css(replyStyles.stopped)).children('Stopped') : '',
  );
};

/** One question and its reply. */
export const turnView = (h: H, model: ChatModel, t: Turn, busy: boolean) => {
  const reply = replyAt(t.reply);
  const live = model.live !== null && model.live.turn === t.id ? model.live : null;
  const thinking = live !== null && live.tick <= LEAD;
  const units = unitsOf(t.reply);
  const count = arrived(live, t.shown, units);
  const complete = live === null && (t.shown < 0 || t.shown >= units);
  const editing = model.editing !== null && model.editing.turn === t.id ? model.editing : null;
  const settled = complete || (live === null && t.stopped);
  return h.div
    .key(`turn-${t.id}`)
    .class(css(styles.turn))
    .children(
      question(h, t, editing, busy),
      h.div.class(css(styles.reply)).children(
        AssistantDisc(h, Sparkles),
        h.div.class(css(styles.replyBody)).children(
          Thought(h, {
            key: `thought-${t.id}`,
            label: thinking ? 'Thinking' : `Thought for ${reply.seconds} s`,
            open: t.thought,
            pending: thinking,
            onToggle: Message.ToggledThought({ turn: t.id }),
            text: reply.thought,
          }),
          thinking
            ? ''
            : SourceStrip(h, {
                key: `sources-${t.id}`,
                label: reply.strip,
                sources: reply.sources,
                open: t.sources,
                lit: t.lit,
                onToggle: Message.ToggledSources({ turn: t.id }),
              }),
          thinking
            ? ''
            : h.div
                .class(css(replyStyles.blocks))
                .attr('aria-live', 'off')
                .children(
                  ...renderBlocks(h, reply.blocks, {
                    key: `reply-${t.id}`,
                    count,
                    caret: live !== null,
                    sources: reply.sources,
                    onCite: (n) => Message.Cited({ turn: t.id, n }),
                    onCopy: (id, value) => Message.Copy({ id, value }),
                    copied: model.copied,
                  }),
                ),
          settled ? actions(h, model, t, busy) : '',
        ),
      ),
    );
};
