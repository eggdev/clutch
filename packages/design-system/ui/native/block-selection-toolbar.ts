import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { URGENT_CHIP, requestCountText } from '@repo/design-system/ui/block-selection-toolbar-data';
import type { WaitingRequest } from '@repo/design-system/ui/block-selection-toolbar-data';
import type { BlockSelectionToolbarOptions } from '@repo/design-system/ui/block-selection-toolbar-options';
import {
  BlockSelectionToolbarMessage as Message,
  blockSelectionToolbarSpec,
  blockSelectionToolbarState,
  blockSelectionToolbarView,
} from '@repo/design-system/ui/block-selection-toolbar-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Checkbox } from '@repo/design-system/ui/native/checkbox';
import { Icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Archive, Check, Trash2, X } from 'lucide';

const sp = nativeMetrics.spacing;

const Control = Native.component({ ...blockSelectionToolbarSpec, reads: nativeThemeReads }).make({
  ...blockSelectionToolbarState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { rows, count, all, notice, noticeText } = blockSelectionToolbarView(model);

    const row = (r: WaitingRequest) => {
      const on = model.selected.includes(r.id);
      const id = `waiting-${r.id}`;
      return Pressable(h, {
        onPress: Message.Toggled({ id: r.id, on: !on }),
        props: { pressedStyle: { opacity: 0.85 } },
      })
        .key(r.id)
        .prop('accessible', true)
        .prop('accessibilityRole', 'checkbox')
        .prop('accessibilityState', { checked: on })
        .prop(
          'accessibilityLabel',
          `${r.name}, ${r.detail}, ${r.days} ${r.days === 1 ? 'day' : 'days'}`,
        )
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          gap: sp * 3,
          borderRadius: sp * 2,
          paddingHorizontal: sp * 3,
          paddingVertical: sp * 2.5,
          backgroundColor: on ? theme.press : 'transparent',
        })
        .children(
          Checkbox(h, {
            key: id,
            id,
            checked: on,
            onCheckedChange: (next) => Message.Toggled({ id: r.id, on: next }),
          }),
          h.view.style({ flex: 1, minWidth: 0 }).children(
            h.text
              .prop('numberOfLines', 1)
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: sp * 3.5,
                fontWeight: '500',
                color: theme.fg,
              })
              .children(r.name),
            h.text
              .prop('numberOfLines', 1)
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: sp * 3,
                color: theme.fgMuted,
              })
              .children(r.detail),
          ),
          r.urgent
            ? h.view
                .style({
                  borderRadius: nativeMetrics.radiusPill,
                  paddingHorizontal: sp * 2,
                  paddingVertical: sp * 0.5,
                  backgroundColor: nativeColor(URGENT_CHIP.bg),
                })
                .children(
                  h.text
                    .style({
                      fontFamily: nativeMetrics.fontFamily,
                      fontSize: sp * 3,
                      fontWeight: '500',
                      color: nativeColor(URGENT_CHIP.fg),
                    })
                    .children('Urgent'),
                )
            : null,
          h.text
            .style({
              fontFamily: nativeMetrics.fontFamily,
              fontSize: sp * 3,
              color: theme.fgMuted,
              fontVariant: ['tabular-nums'],
            })
            .children(`${r.days} ${r.days === 1 ? 'day' : 'days'}`),
        );
    };

    const action = (label: string, icon: typeof Check, msg: typeof Message.Type) =>
      Pressable(h, {
        onPress: msg,
        props: { pressedStyle: { opacity: 0.8 } },
      })
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', label)
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          gap: sp * 1.5,
          height: sp * 8,
          paddingHorizontal: sp * 2.5,
          borderRadius: nativeMetrics.radiusPill,
        })
        .children(
          Icon(h, { icon, size: 16, color: theme.fg }),
          h.text
            .style({
              fontFamily: nativeMetrics.fontFamily,
              fontSize: sp * 3.5,
              fontWeight: '600',
              color: theme.fg,
            })
            .children(label),
        );

    let allState: boolean | 'indeterminate' = false;
    if (all) {
      allState = true;
    } else if (count > 0) {
      allState = 'indeterminate';
    }

    return h.view
      .key('selection-toolbar')
      .prop('accessibilityLabel', 'Waiting list')
      .style(chrome.card.view)
      .children(
        h.view
          .style({
            ...chrome.header.view,
            flexWrap: 'wrap',
          })
          .children(
            h.view
              .style(chrome.headerLead.view)
              .children(
                h.text
                  .prop('accessibilityRole', 'header')
                  .style(chrome.title.text)
                  .children('Waiting list'),
                h.text
                  .style(chrome.subtitle.text)
                  .children(`${requestCountText(rows.length)} for an earlier slot`),
              ),
            notice === null
              ? null
              : h.view
                  .key('notice')
                  .style({ flexDirection: 'row', alignItems: 'center', gap: sp * 3 })
                  .children(
                    h.text
                      .style({
                        fontFamily: nativeMetrics.fontFamily,
                        fontSize: sp * 3.5,
                        color: theme.fgMuted,
                      })
                      .children(noticeText),
                    notice.kind === 'offered'
                      ? null
                      : Pressable(h, {
                          onPress: Message.Undone(),
                          props: { pressedStyle: { opacity: 0.85 } },
                        })
                          .prop('accessible', true)
                          .prop('accessibilityRole', 'button')
                          .prop('accessibilityLabel', 'Undo')
                          .style({
                            ...chrome.button.view,
                            ...chrome.h8.view,
                            ...chrome.outline.view,
                          })
                          .children(
                            h.text
                              .style({ ...chrome.button.text, ...chrome.outline.text })
                              .children('Undo'),
                          ),
                  ),
          ),
        h.view
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            gap: sp * 3,
            minHeight: sp * 11,
            paddingHorizontal: sp * 5,
            borderBottomWidth: 1,
            borderStyle: 'solid',
            borderBottomColor: theme.line,
          })
          .children(
            Checkbox(h, {
              key: 'waiting-all',
              id: 'waiting-all',
              checked: allState,
              disabled: rows.length === 0,
              attrs: { 'aria-label': 'Select all requests' },
              onCheckedChange: () => Message.ToggledAll({ on: !all }),
            }),
            Pressable(h, {
              onPress: Message.ToggledAll({ on: !all }),
              props: { disabled: rows.length === 0 },
            })
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', count > 0 ? `${count} of ${rows.length}` : 'Select all')
              .style({ flex: 1, paddingVertical: sp * 3 })
              .children(
                h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: sp * 3.5,
                    color: theme.fgMuted,
                  })
                  .children(count > 0 ? `${count} of ${rows.length}` : 'Select all'),
              ),
          ),
        rows.length === 0
          ? h.view
              .style({ paddingHorizontal: sp * 5, paddingVertical: sp * 10, alignItems: 'center' })
              .children(
                h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: sp * 3.5,
                    color: theme.fgMuted,
                  })
                  .children('No requests waiting.'),
              )
          : h.view
              .prop('accessibilityLabel', 'Requests')
              .style({ padding: sp * 2, gap: sp * 0.5 })
              .children(rows.map(row)),
        count === 0
          ? null
          : h.view
              .key('bar')
              .prop('accessible', true)
              .prop('accessibilityLabel', 'Selected requests')
              .style({
                flexDirection: 'row',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'center',
                gap: sp * 1,
                margin: sp * 3,
                padding: sp * 1.5,
                paddingLeft: sp * 4,
                borderRadius: nativeMetrics.radiusPill,
                borderWidth: 1,
                borderStyle: 'solid',
                borderColor: theme.line,
                backgroundColor: theme.surfaceRaised,
              })
              .children(
                h.view
                  .style({ flexDirection: 'row', alignItems: 'center', marginRight: sp * 2 })
                  .children(
                    RollingNumber(h, { key: 'selected-count', text: String(count) }),
                    h.text
                      .style({
                        fontFamily: nativeMetrics.fontFamily,
                        fontSize: sp * 3.5,
                        fontWeight: '500',
                        color: theme.fg,
                      })
                      .children(` ${count === 1 ? 'request' : 'requests'} selected`),
                  ),
                action('Offer slot', Check, Message.Offered()),
                action('Archive', Archive, Message.Archived()),
                action('Delete', Trash2, Message.Deleted()),
                Pressable(h, {
                  onPress: Message.Cleared(),
                  props: { pressedStyle: { opacity: 0.8 } },
                })
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'button')
                  .prop('accessibilityLabel', 'Clear selection')
                  .style({
                    width: sp * 8,
                    height: sp * 8,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: nativeMetrics.radiusPill,
                  })
                  .children(Icon(h, { icon: X, size: 16, color: theme.fgMuted })),
              ),
      );
  },
});

export function BlockSelectionToolbar<M>(
  h: ThemedH<M>,
  options: BlockSelectionToolbarOptions = {},
) {
  return Control(h, { key: options.key, props: { className: options.className } });
}
