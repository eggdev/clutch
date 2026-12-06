import { Pressable } from '@effect/ui-native/kit';
import { LEAD, arrived, replyAt, unitsOf } from '@repo/design-system/ui/block-ai-chat-data';
import type { Turn } from '@repo/design-system/ui/block-ai-chat-data';
import { ChatMessage as Message } from '@repo/design-system/ui/block-ai-chat-state';
import type { ChatModel } from '@repo/design-system/ui/block-ai-chat-state';
import { plainText } from '@repo/design-system/ui/block-reply-data';
import { Icon } from '@repo/design-system/ui/native/icon';
import { TextButton } from '@repo/design-system/ui/native/internal/agent-kit';
import { renderBlocks } from '@repo/design-system/ui/native/internal/block-reply-blocks';
import {
  AssistantDisc,
  CopyAction,
  IconAction,
  SourceStrip,
  Thought,
} from '@repo/design-system/ui/native/internal/block-reply-parts';
import { blockAiChat } from '@repo/design-system/ui/native/styles/block-ai-chat';
import { blockReply } from '@repo/design-system/ui/native/styles/block-reply';
import { Textarea } from '@repo/design-system/ui/native/textarea';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Pencil, RotateCw, Sparkles, ThumbsDown, ThumbsUp } from 'lucide';

type H = ThemedH<typeof Message.Type>;

/** The editor that replaces a question while it is being edited. */
const editor = (h: H, text: string) => {
  const s = blockAiChat(h.reads.theme);
  return h.view
    .key('editor')
    .style(s.edit.view)
    .children(
      Textarea(h)
        .style({ ...s.editField.view, ...s.editField.text })
        .prop('accessibilityLabel', 'Edit your message')
        .prop('autoFocus', true)
        .value(text)
        .on('input', ({ value }: { readonly value: string }) => Message.EditTyped({ value })),
      h.view.style(s.editButtons.view).children(
        TextButton(h, { label: 'Cancel', variant: 'ghost', onPress: Message.EditCancelled() }).key(
          'cancel',
        ),
        TextButton(h, {
          label: 'Send the edited message',
          text: 'Send',
          variant: 'primary',
          disabled: text.trim() === '',
          onPress: Message.EditSent(),
        }).key('send'),
      ),
    );
};

const question = (h: H, t: Turn, editing: { readonly text: string } | null, busy: boolean) => {
  const s = blockAiChat(h.reads.theme);
  if (editing !== null) {
    return editor(h, editing.text);
  }
  return h.view.style(s.questionRow.view).children(
    Pressable(h, {
      onPress: busy ? undefined : Message.EditStarted({ turn: t.id }),
      props: { disabled: busy, hitSlop: 8, pressedStyle: { opacity: 0.7 } },
    })
      .prop('accessible', true)
      .prop('accessibilityRole', 'button')
      .prop('accessibilityLabel', 'Edit message')
      .prop('accessibilityState', { disabled: busy })
      .style({ ...s.editButton.view, ...(busy ? { display: 'none' as const } : {}) })
      .children(Icon(h, { icon: Pencil, size: 14, color: h.reads.theme.fgMuted })),
    h.view.style(s.bubble.view).children(h.text.style(s.bubble.text).children(t.q)),
  );
};

/** Copy, retry, the two ratings, and "Stopped" after a reply that was cut short. */
const actions = (h: H, model: ChatModel, t: Turn, busy: boolean) => {
  const r = blockReply(h.reads.theme);
  const copyId = `copy-${t.id}`;
  return h.view.style(r.actions.view).children(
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
    t.stopped ? h.text.style(r.stopped.text).children('Stopped') : null,
  );
};

/** One question and its reply. */
export const turnView = (h: H, model: ChatModel, t: Turn, busy: boolean) => {
  const s = blockAiChat(h.reads.theme);
  const r = blockReply(h.reads.theme);
  const reply = replyAt(t.reply);
  const live = model.live !== null && model.live.turn === t.id ? model.live : null;
  const thinking = live !== null && live.tick <= LEAD;
  const units = unitsOf(t.reply);
  const count = arrived(live, t.shown, units);
  const complete = live === null && (t.shown < 0 || t.shown >= units);
  const editing = model.editing !== null && model.editing.turn === t.id ? model.editing : null;
  const settled = complete || (live === null && t.stopped);
  return h.view
    .key(`turn-${t.id}`)
    .style(s.turn.view)
    .children(
      question(h, t, editing, busy),
      h.view.style(s.reply.view).children(
        AssistantDisc(h, Sparkles),
        h.view.style(s.replyBody.view).children(
          Thought(h, {
            key: `thought-${t.id}`,
            label: thinking ? 'Thinking' : `Thought for ${reply.seconds} s`,
            open: t.thought,
            pending: thinking,
            onToggle: Message.ToggledThought({ turn: t.id }),
            text: reply.thought,
          }),
          thinking
            ? null
            : SourceStrip(h, {
                key: `sources-${t.id}`,
                label: reply.strip,
                sources: reply.sources,
                open: t.sources,
                lit: t.lit,
                onToggle: Message.ToggledSources({ turn: t.id }),
              }),
          thinking
            ? null
            : h.view.style(r.blocks.view).children(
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
          settled ? actions(h, model, t, busy) : null,
        ),
      ),
    );
};
