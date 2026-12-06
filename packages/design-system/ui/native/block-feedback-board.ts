import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { hueColors, withAlpha } from '@repo/design-system/ui/block-colors';
import {
  FEEDBACK_AREAS,
  FEEDBACK_FILTERS,
  FEEDBACK_SORTS,
  FEEDBACK_STATUS,
  feedbackInitials,
} from '@repo/design-system/ui/block-feedback-board-data';
import type { FeedbackItem } from '@repo/design-system/ui/block-feedback-board-data';
import type { BlockFeedbackBoardOptions } from '@repo/design-system/ui/block-feedback-board-options';
import {
  BlockFeedbackBoardMessage as Message,
  blockFeedbackBoardSpec,
  blockFeedbackBoardState,
  blockFeedbackBoardView,
} from '@repo/design-system/ui/block-feedback-board-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Button } from '@repo/design-system/ui/native/button';
import { Icon } from '@repo/design-system/ui/native/icon';
import { Input } from '@repo/design-system/ui/native/input';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { nativeFeedbackForm } from '@repo/design-system/ui/native/internal/block-feedback-board-parts';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ToggleGroup } from '@repo/design-system/ui/native/toggle-group';
import { ChevronUp, MessageSquare, Plus } from 'lucide';

const Control = Native.component({ ...blockFeedbackBoardSpec, reads: nativeThemeReads }).make({
  ...blockFeedbackBoardState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const sp = nativeMetrics.spacing;
    const { count, visible } = blockFeedbackBoardView(model);

    const mutedSmall = {
      fontFamily: nativeMetrics.fontFamily,
      fontSize: nativeMetrics.textCaption,
      color: theme.fgMuted,
    };

    const controls = h.view
      .style({
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: sp * 3,
        paddingHorizontal: sp * 5,
        paddingVertical: sp * 3,
        borderWidth: 0,
        borderTopWidth: 1,
        borderStyle: 'solid',
        borderColor: theme.line,
      })
      .children(
        h.scroll
          .horizontal()
          .prop('showsHorizontalScrollIndicator', false)
          .children(
            ToggleGroup(h, {
              key: 'feedback-filter',
              type: 'single',
              value: model.filter,
              onValueChange: (value) =>
                value === '' || Array.isArray(value) ? undefined : Message.Filtered({ value }),
              attrs: { 'aria-label': 'Status' },
              view: (g) =>
                g
                  .root()
                  .children(
                    FEEDBACK_FILTERS.map((f) =>
                      g.item(f.value, { label: f.label }).children(`${f.label} ${count(f.value)}`),
                    ),
                  ),
            }),
          ),
        ToggleGroup(h, {
          key: 'feedback-sort',
          type: 'single',
          value: model.sort,
          onValueChange: (value) =>
            value === '' || Array.isArray(value) ? undefined : Message.Sorted({ value }),
          attrs: { 'aria-label': 'Sort requests' },
          view: (g) =>
            g
              .root()
              .children(
                FEEDBACK_SORTS.map((s) => g.item(s.value, { label: s.label }).children(s.label)),
              ),
        }),
      );

    const row = (item: FeedbackItem, index: number, total: number) => {
      const status = FEEDBACK_STATUS[item.status];
      const area = FEEDBACK_AREAS.find((a) => a.id === item.area);
      const open = model.open.includes(item.id);
      const draft = model.drafts[item.id] ?? '';
      const statusHue = status.hue === null ? null : hueColors[status.hue];

      return h.view
        .key(`item-${item.id}`)
        .style({
          flexDirection: 'column',
          marginHorizontal: sp * 5,
          borderWidth: 0,
          borderBottomWidth: index === total - 1 ? 0 : 1,
          borderStyle: 'solid',
          borderColor: theme.line,
        })
        .children(
          h.view
            .style({
              flexDirection: 'row',
              alignItems: 'flex-start',
              gap: sp * 4,
              paddingVertical: 14,
            })
            .children(
              Pressable(h, {
                onPress: Message.Voted({ id: item.id }),
                props: { pressedStyle: { opacity: 0.85 } },
              })
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop('accessibilityLabel', `Vote for ${item.title}`)
                .prop('accessibilityState', { selected: item.voted })
                .style({
                  width: 56,
                  height: 56,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: sp * 2,
                  borderWidth: 1,
                  borderStyle: 'solid',
                  borderColor: item.voted ? theme.accent : theme.line,
                  backgroundColor: item.voted ? theme.accent : theme.surface,
                })
                .children(
                  Icon(h, {
                    icon: ChevronUp,
                    size: 16,
                    color: item.voted ? theme.onAccent : theme.fg,
                  }),
                  RollingNumber(h, { key: `votes-${item.id}`, text: String(item.votes) }),
                ),
              h.view.style({ flex: 1, minWidth: 0, flexDirection: 'column', gap: 6 }).children(
                h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: nativeMetrics.textLabel,
                    fontWeight: '500',
                    color: theme.fg,
                  })
                  .children(item.title),
                h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: nativeMetrics.textLabel,
                    color: theme.fgMuted,
                  })
                  .children(item.desc),
                h.view
                  .style({
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: sp * 3,
                  })
                  .children(
                    h.view
                      .style({
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                        borderRadius: nativeMetrics.radiusPill,
                        paddingHorizontal: sp * 2,
                        paddingVertical: 2,
                        ...(statusHue === null
                          ? { borderWidth: 1, borderStyle: 'dashed', borderColor: theme.line }
                          : { backgroundColor: nativeColor(withAlpha(statusHue.fill, 0.15)) }),
                      })
                      .children(
                        h.view.style({
                          width: 8,
                          height: 8,
                          borderRadius: 4,
                          ...(status.hollow
                            ? {
                                borderWidth: 2,
                                borderStyle: 'solid',
                                borderColor:
                                  statusHue === null ? theme.fgMuted : nativeColor(statusHue.ink),
                              }
                            : {
                                backgroundColor:
                                  statusHue === null ? theme.fgMuted : nativeColor(statusHue.ink),
                              }),
                        }),
                        h.text
                          .style({
                            fontFamily: nativeMetrics.fontFamily,
                            fontSize: nativeMetrics.textCaption,
                            fontWeight: '500',
                            color: statusHue === null ? theme.fgMuted : nativeColor(statusHue.ink),
                          })
                          .children(status.label),
                      ),
                    h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 6 }).children(
                      h.view.style({
                        width: 10,
                        height: 10,
                        borderRadius: 3,
                        backgroundColor:
                          area === undefined
                            ? theme.fgMuted
                            : nativeColor(hueColors[area.hue].fill),
                      }),
                      h.text.style(mutedSmall).children(area?.label ?? ''),
                    ),
                    h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 4 }).children(
                      Icon(h, { icon: MessageSquare, size: 14, color: theme.fgMuted }),
                      RollingNumber(h, {
                        key: `comments-${item.id}`,
                        text: String(item.comments),
                      }),
                    ),
                    h.text.style(mutedSmall).children(`${item.author}, ${item.when}`),
                    Button(h, {
                      variant: 'ghost',
                      size: 'sm',
                      label: `${open ? 'Hide comments' : 'Read comments'} on ${item.title}`,
                      onPress: Message.ThreadToggled({ id: item.id }),
                    }).children(open ? 'Hide comments' : 'Read comments'),
                  ),
              ),
            ),
          open
            ? h.view
                .style({
                  flexDirection: 'column',
                  gap: sp * 3,
                  paddingBottom: sp * 4,
                  paddingLeft: 72,
                })
                .children(
                  item.thread.length === 0
                    ? h.text.style(mutedSmall).children('No comments yet.')
                    : h.view.style({ flexDirection: 'column', gap: sp * 3 }).children(
                        ...item.thread.map((c, ci) =>
                          h.view
                            .key(`c-${item.id}-${ci}`)
                            .style({ flexDirection: 'row', alignItems: 'flex-start', gap: 10 })
                            .children(
                              h.view
                                .style({
                                  width: 24,
                                  height: 24,
                                  borderRadius: 12,
                                  backgroundColor: theme.press,
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                })
                                .children(
                                  h.text
                                    .style({
                                      fontFamily: nativeMetrics.fontFamily,
                                      fontSize: 10,
                                      fontWeight: '600',
                                      color: theme.fg,
                                    })
                                    .children(feedbackInitials(c.who)),
                                ),
                              h.view.style({ flex: 1, flexDirection: 'column' }).children(
                                h.text.style(mutedSmall).children(`${c.who} ${c.when}`),
                                h.text
                                  .style({
                                    fontFamily: nativeMetrics.fontFamily,
                                    fontSize: nativeMetrics.textLabel,
                                    color: theme.fg,
                                  })
                                  .children(c.text),
                              ),
                            ),
                        ),
                      ),
                  h.view
                    .style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2 })
                    .children(
                      Input(h, {})
                        .prop('accessibilityLabel', `Add a comment on ${item.title}`)
                        .prop('placeholder', 'Add a comment')
                        .prop('value', draft)
                        .style({ flex: 1 })
                        .on('input', ({ value }: { readonly value: string }) =>
                          Message.CommentTyped({ id: item.id, value }),
                        ),
                      Button(h, {
                        variant: 'outline',
                        label: 'Comment',
                        disabled: draft.trim() === '',
                        onPress: Message.CommentPosted({ id: item.id }),
                      }).children('Comment'),
                    ),
                )
            : undefined,
        );
    };

    return h.view
      .prop('accessible', false)
      .prop('accessibilityLabel', 'Requests from clinics')
      .style(chrome.card.view)
      .children(
        h.view
          .style({
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: sp * 3,
            paddingHorizontal: sp * 5,
            paddingTop: sp * 5,
            paddingBottom: sp * 4,
          })
          .children(
            h.view
              .style(chrome.headerLead.view)
              .children(
                h.text.style(chrome.title.text).children('Requests from clinics'),
                h.text
                  .style(chrome.subtitle.text)
                  .children(
                    'What front desks and practitioners asked for, and where each one stands.',
                  ),
              ),
            Button(h, {
              size: 'sm',
              label: 'New request',
              onPress: Message.FormToggled(),
            }).children(Icon(h, { icon: Plus, size: 16 }), 'New request'),
          ),
        model.composing ? nativeFeedbackForm(h, theme, model.idea, model.area) : undefined,
        controls,
        visible.length === 0
          ? h.view
              .style({ paddingHorizontal: sp * 5, paddingVertical: sp * 10, alignItems: 'center' })
              .children(h.text.style(mutedSmall).children('No requests here yet.'))
          : h.view
              .style({ flexDirection: 'column' })
              .children(...visible.map((item, idx) => row(item, idx, visible.length))),
      );
  },
});

export function BlockFeedbackBoard<M>(h: ThemedH<M>, options: BlockFeedbackBoardOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
