import * as Native from '@effect/ui-native/Native';
import type { BlockAiChatOptions } from '@repo/design-system/ui/block-ai-chat-options';
import {
  ChatMessage as Message,
  chatSpec,
  chatState,
  chatView,
} from '@repo/design-system/ui/block-ai-chat-state';
import { withAlpha } from '@repo/design-system/ui/block-colors';
import { MODELS, SUCCESS, modelOf } from '@repo/design-system/ui/block-reply-data';
import { menuLabel, menuRadioGroup, menuRadioItem } from '@repo/design-system/ui/menu-nodes';
import { dropdownMenu } from '@repo/design-system/ui/native/dropdown-menu';
import { icon } from '@repo/design-system/ui/native/icon';
import { iconButton } from '@repo/design-system/ui/native/internal/agent-kit';
import { turnView } from '@repo/design-system/ui/native/internal/block-ai-chat-turn';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { sendButton } from '@repo/design-system/ui/native/internal/block-reply-parts';
import { agentKit } from '@repo/design-system/ui/native/styles/agent-kit';
import { blockAiChat as blockAiChatStyles } from '@repo/design-system/ui/native/styles/block-ai-chat';
import { textarea } from '@repo/design-system/ui/native/textarea';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Plus, Sparkles } from 'lucide';

const Control = Native.component({ ...chatSpec, reads: nativeThemeReads }).make({
  ...chatState,
  view: (h, model) => {
    const kit = agentKit(h.reads.theme);
    const s = blockAiChatStyles(h.reads.theme);
    const { theme } = h.reads;
    const v = chatView(model);
    const { chat, busy } = v;
    const current = modelOf(model.modelId);
    const header = h.view.style(s.header.view).children(
      dropdownMenu(h, {
        key: 'chats',
        trigger: { label: `${chat.title}, switch chat`, variant: 'ghost' },
        nodes: [
          menuLabel({}, 'Your chats'),
          menuRadioGroup(
            { value: chat.id, onValueChange: (id: string) => Message.PickedChat({ id }) },
            ...model.chats.map((c) => menuRadioItem({ value: c.id, label: c.title })),
          ),
        ],
      }),
      h.view.style(s.pickers.view).children(
        dropdownMenu(h, {
          key: 'models',
          trigger: { label: `Model: ${current.name}`, variant: 'outline' },
          nodes: [
            menuLabel({}, 'Model'),
            menuRadioGroup(
              { value: model.modelId, onValueChange: (id: string) => Message.PickedModel({ id }) },
              ...MODELS.map((m) => menuRadioItem({ value: m.id, label: m.name })),
            ),
          ],
        }),
        iconButton(h, { variant: 'ghost', px: 10, label: 'New chat', onPress: Message.NewChat() })
          .key('new')
          .children(icon(h, { icon: Plus, size: 16, color: theme.fgMuted })),
      ),
    );
    const empty = h.view.style(s.empty.view).children(
      h.view
        .prop('accessibilityElementsHidden', true)
        .style({ ...s.emptyDisc.view, backgroundColor: nativeColor(withAlpha(SUCCESS, 0.15)) })
        .children(icon(h, { icon: Sparkles, size: 16, color: nativeColor(SUCCESS) })),
      h.text.style(s.emptyTitle.text).children('Ask Fern about bookings, rooms or patients'),
      h.text.style(s.emptyText.text).children('Replies are sample text, written for this demo.'),
    );
    return h.view
      .prop('accessibilityLabel', 'Assistant chat')
      .style({ ...kit.surface.view, ...s.section.view })
      .children(
        header,
        h.scroll
          .prop('nestedScrollEnabled', true)
          .prop('accessibilityLabel', `${chat.title}, conversation`)
          .style(s.log.view)
          .children(
            h.view
              .style(s.column.view)
              .children(
                chat.turns.length === 0
                  ? [empty]
                  : chat.turns.map((t) => turnView(h, model, t, busy)),
              ),
          ),
        h.view.style(s.form.view).children(
          textarea(h)
            .style({ ...s.field.view, ...s.field.text })
            .prop('accessibilityLabel', 'Message Fern')
            .prop('placeholder', 'Ask about bookings, rooms or patients')
            .prop('returnKeyType', 'send')
            .prop('submitBehavior', 'submit')
            .value(model.draft)
            .on('input', ({ value }: { readonly value: string }) => Message.Typed({ value }))
            .on('submit', () => Message.Submitted()),
          sendButton(h, {
            key: 'send',
            label: 'Send',
            busy,
            disabled: model.draft.trim() === '',
            onSend: Message.Submitted(),
            onStop: Message.Stopped(),
          }),
          h.text
            .prop('accessibilityLiveRegion', 'polite')
            .style({ position: 'absolute', width: 1, height: 1, opacity: 0 })
            .children(v.status),
        ),
      );
  },
});

/**
 * A chat with an assistant: a log of questions and sample replies that stream
 * word by word, with a thought, the sources it read, citations that light a
 * source card, copy, retry and rating, editing of a question, a chat picker and
 * a model picker. Stop ends a reply early. The replies are canned sample text,
 * so nothing is sent anywhere.
 */
export function blockAiChat<M>(h: ThemedH<M>, options: BlockAiChatOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.className === undefined ? {} : { className: options.className }),
      ...(options.wordMs === undefined ? {} : { wordMs: options.wordMs }),
      ...(options.writeText === undefined ? {} : { writeText: options.writeText }),
    },
  });
}
