import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { hueColors, withAlpha } from '@repo/design-system/ui/block-colors';
import { AGENT, hhmm } from '@repo/design-system/ui/block-support-conversation-data';
import type { ConvMessage } from '@repo/design-system/ui/block-support-conversation-data';
import type { BlockSupportConversationOptions } from '@repo/design-system/ui/block-support-conversation-options';
import {
  BlockSupportConversationMessage as Message,
  blockSupportConversationSpec,
  blockSupportConversationState,
  blockSupportConversationView,
} from '@repo/design-system/ui/block-support-conversation-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { Textarea } from '@repo/design-system/ui/native/textarea';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { CheckCheck, ChevronRight, CircleCheck, Send } from 'lucide';

const sp = nativeMetrics.spacing;

const Control = Native.component({ ...blockSupportConversationSpec, reads: nativeThemeReads }).make(
  {
    ...blockSupportConversationState,
    view: (h, model) => {
      const { theme } = h.reads;
      const chrome = blockChrome(theme);
      const { lastMine, canSend } = blockSupportConversationView(model);
      const agentTone = hueColors[AGENT.hue];

      const avatar = (large = false) => {
        const size = large ? sp * 10 : sp * 8;
        return h.view
          .prop('accessible', false)
          .style({
            width: size,
            height: size,
            borderRadius: nativeMetrics.radiusPill,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: nativeColor(withAlpha(agentTone.fill, 0.2)),
          })
          .children(
            h.text
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: large ? 14 : 12,
                fontWeight: '600',
                color: nativeColor(agentTone.ink),
              })
              .children(AGENT.initials),
          );
      };

      const item = (m: ConvMessage, i: number) => {
        const prev = model.messages[i - 1];
        if (m.from === 'note') {
          return h.view
            .key(m.id)
            .style({ marginTop: sp * 4, alignItems: 'center' })
            .children(
              h.text
                .style({ fontFamily: nativeMetrics.fontFamily, fontSize: 12, color: theme.fgMuted })
                .children(m.text),
            );
        }
        const mine = m.from === 'me';
        const first = prev === undefined || prev.from !== m.from;
        const sender = mine ? 'You' : AGENT.name;
        return h.view
          .key(m.id)
          .style({
            flexDirection: mine ? 'row-reverse' : 'row',
            gap: sp * 2.5,
            marginTop: first ? sp * 4 : sp,
          })
          .children(
            h.view.style({ width: sp * 8 }).children(!mine && first ? avatar() : null),
            h.view
              .style({
                maxWidth: '80%',
                flexShrink: 1,
                alignItems: mine ? 'flex-end' : 'flex-start',
                gap: sp,
              })
              .children(
                first &&
                  h.text
                    .style({
                      fontFamily: nativeMetrics.fontFamily,
                      fontSize: 12,
                      color: theme.fgMuted,
                    })
                    .children(`${sender} ${hhmm(m.at)}`),
                h.view
                  .style({
                    borderRadius: sp * 4,
                    paddingHorizontal: sp * 3.5,
                    paddingVertical: sp * 2,
                    ...(mine
                      ? { backgroundColor: theme.accent, borderTopRightRadius: sp * 1.5 }
                      : {
                          backgroundColor: theme.bg,
                          borderWidth: 1,
                          borderColor: theme.line,
                          borderTopLeftRadius: sp * 1.5,
                        }),
                  })
                  .children(
                    h.text
                      .style({
                        fontFamily: nativeMetrics.fontFamily,
                        fontSize: 14,
                        color: mine ? theme.onAccent : theme.fg,
                      })
                      .children(m.text),
                  ),
                m.action !== '' &&
                  Pressable(h, { onPress: Message.OpenedSessions() })
                    .prop('accessible', true)
                    .prop('accessibilityRole', 'button')
                    .prop('accessibilityLabel', m.action)
                    .style({ ...chrome.button.view, ...chrome.h8.view, ...chrome.outline.view })
                    .children(
                      h.text
                        .style({ ...chrome.outline.text, fontWeight: '600' })
                        .children(m.action),
                      Icon(h, { icon: ChevronRight, size: 14, color: theme.fg }),
                    ),
                mine &&
                  lastMine?.id === m.id &&
                  model.seen &&
                  !model.resolved &&
                  h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp }).children(
                    Icon(h, { icon: CheckCheck, size: 14, color: theme.accentText }),
                    h.text
                      .style({
                        fontFamily: nativeMetrics.fontFamily,
                        fontSize: 12,
                        color: theme.fgMuted,
                      })
                      .children(`Seen by ${AGENT.first}`),
                  ),
              ),
          );
      };

      return h.view
        .key('support-conversation')
        .style(chrome.card.view)
        .children(
          h.view.style({ ...chrome.header.view, flexWrap: 'wrap', gap: sp * 3 }).children(
            h.view
              .style({
                flexDirection: 'row',
                alignItems: 'center',
                gap: sp * 3,
                flex: 1,
                minWidth: 0,
              })
              .children(
                avatar(true),
                h.view
                  .style(chrome.headerLead.view)
                  .children(
                    h.text
                      .prop('accessibilityRole', 'header')
                      .prop('numberOfLines', 1)
                      .style(chrome.title.text)
                      .children('Wrong clinic on Tuesday sessions'),
                    h.text
                      .prop('numberOfLines', 1)
                      .style(chrome.subtitle.text)
                      .children(`${AGENT.name}, Fernhill support. Usually replies in 4 minutes`),
                  ),
              ),
            model.resolved
              ? Pressable(h, { onPress: Message.Resolved() })
                  .key('reopen')
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'button')
                  .prop('accessibilityLabel', 'Reopen')
                  .style({ ...chrome.button.view, ...chrome.h8.view, ...chrome.outline.view })
                  .children(
                    h.text.style({ ...chrome.outline.text, fontWeight: '600' }).children('Reopen'),
                  )
              : Pressable(h, { onPress: Message.Resolved() })
                  .key('resolve')
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'button')
                  .prop('accessibilityLabel', 'Resolve')
                  .style({ ...chrome.button.view, ...chrome.h8.view, ...chrome.primary.view })
                  .children(
                    Icon(h, { icon: CircleCheck, size: 16, color: theme.onAccent }),
                    h.text.style({ ...chrome.primary.text, fontWeight: '600' }).children('Resolve'),
                  ),
          ),
          h.scroll
            .prop('accessibilityLabel', 'Conversation')
            .style({ height: 416 })
            .prop('contentContainerStyle', { paddingHorizontal: sp * 4, paddingBottom: sp * 4 })
            .children(
              h.view
                .style({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: sp * 3,
                  paddingTop: sp * 4,
                })
                .children(
                  h.view.style({ height: 1, flex: 1, backgroundColor: theme.line }),
                  h.text
                    .style({
                      fontFamily: nativeMetrics.fontFamily,
                      fontSize: 12,
                      color: theme.fgMuted,
                    })
                    .children('Today'),
                  h.view.style({ height: 1, flex: 1, backgroundColor: theme.line }),
                ),
              ...model.messages.map(item),
              model.typing &&
                h.view
                  .key('typing')
                  .prop('accessibilityLiveRegion', 'polite')
                  .style({
                    flexDirection: 'row',
                    alignItems: 'flex-end',
                    gap: sp * 2.5,
                    marginTop: sp * 4,
                  })
                  .children(
                    h.view.style({ width: sp * 8 }).children(avatar()),
                    h.view
                      .style({
                        borderRadius: sp * 4,
                        borderTopLeftRadius: sp * 1.5,
                        borderWidth: 1,
                        borderColor: theme.line,
                        backgroundColor: theme.bg,
                        paddingHorizontal: sp * 3.5,
                        paddingVertical: sp * 2.5,
                      })
                      .children(
                        h.text
                          .style({
                            fontFamily: nativeMetrics.fontFamily,
                            fontSize: 12,
                            color: theme.fgMuted,
                          })
                          .children(`${AGENT.first} is writing`),
                      ),
                  ),
            ),
          !model.resolved &&
            h.scroll
              .horizontal()
              .prop('accessibilityLabel', 'Quick replies')
              .style({ borderTopWidth: 1, borderColor: theme.line })
              .prop('contentContainerStyle', {
                paddingHorizontal: sp * 3,
                paddingVertical: sp * 2.5,
                gap: sp * 2,
              })
              .children(
                model.quick.map((q) =>
                  Pressable(h, { onPress: Message.Quick({ text: q }) })
                    .key(`q-${q}`)
                    .prop('accessible', true)
                    .prop('accessibilityRole', 'button')
                    .prop('accessibilityLabel', q)
                    .style({ ...chrome.button.view, ...chrome.h8.view, ...chrome.outline.view })
                    .children(
                      h.text.style({ ...chrome.outline.text, fontWeight: '600' }).children(q),
                    ),
                ),
              ),
          h.view
            .style({
              padding: sp * 3,
              gap: sp * 2,
              borderTopWidth: 1,
              borderColor: theme.line,
            })
            .children(
              h.view.style({ flexDirection: 'row', alignItems: 'flex-end', gap: sp * 2 }).children(
                Textarea(h, { disabled: model.resolved })
                  .prop('accessibilityLabel', 'Reply to Fernhill support')
                  .prop(
                    'placeholder',
                    model.resolved ? 'Reopen the conversation to reply.' : 'Write a reply',
                  )
                  .prop('value', model.draft)
                  .style({ flex: 1, minHeight: sp * 9, backgroundColor: theme.bg })
                  .on('input', ({ value }) => Message.Typed({ value })),
                (canSend ? Pressable(h, { onPress: Message.Sent() }) : h.view)
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'button')
                  .prop('accessibilityLabel', 'Send')
                  .prop('accessibilityState', { disabled: !canSend })
                  .style({
                    ...chrome.button.view,
                    ...chrome.h9.view,
                    ...chrome.primary.view,
                    ...(!canSend && chrome.disabled.view),
                  })
                  .children(Icon(h, { icon: Send, size: 16, color: theme.onAccent })),
              ),
              model.resolved &&
                h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: 12,
                    color: theme.fgMuted,
                  })
                  .children('Reopen the conversation to reply.'),
            ),
        );
    },
  },
);

/**
 * Support conversation: reply to a support agent, attach a picture, and
 * resolve the thread once it is fixed.
 */
export function BlockSupportConversation<M>(
  h: ThemedH<M>,
  options: BlockSupportConversationOptions = {},
) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
