import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { MAKERS, PICKER_MODELS } from '@repo/design-system/ui/block-model-picker-data';
import type { BlockModelPickerOptions } from '@repo/design-system/ui/block-model-picker-options';
import {
  BlockModelPickerMessage as Message,
  blockModelPickerSpec,
  blockModelPickerState,
  blockModelPickerView,
} from '@repo/design-system/ui/block-model-picker-state';
import { EFFORTS } from '@repo/design-system/ui/block-reply-data';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { Popover } from '@repo/design-system/ui/native/popover';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, ChevronDown } from 'lucide';

const Control = Native.component({ ...blockModelPickerSpec, reads: nativeThemeReads }).make({
  ...blockModelPickerState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { mdl, eff, stats } = blockModelPickerView(model);

    const labelText = {
      fontFamily: nativeMetrics.fontFamily,
      fontSize: 13,
      lineHeight: 18,
      color: theme.fgMuted,
    };
    const bodyText = {
      fontFamily: nativeMetrics.fontFamily,
      fontSize: 14,
      lineHeight: 20,
      color: theme.fg,
    };
    const smallMuted = {
      fontFamily: nativeMetrics.fontFamily,
      fontSize: 12,
      lineHeight: 16,
      color: theme.fgMuted,
    };

    const picker = Popover(h, {
      key: 'model-picker-popover',
      open: model.open,
      onOpenChange: (open) => Message.Opened({ open }),
      view: (p) =>
        h.view.children(
          p
            .trigger(
              h.view.prop('accessibilityLabel', `Model: ${mdl.name}, ${eff.label} effort`).style({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                height: 36,
                paddingHorizontal: 12,
                borderRadius: 8,
                borderWidth: 1,
                borderColor: theme.line,
                alignSelf: 'flex-start',
              }),
            )
            .children(
              h.view.style({
                width: 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: nativeColor(mdl.dot),
              }),
              h.text.style({ ...bodyText, fontWeight: '500' }).children(mdl.name),
              h.text.style({ ...bodyText, color: theme.fgMuted }).children(eff.label),
              Icon(h, { icon: ChevronDown, size: 14, color: theme.fgMuted }),
            ),
          p.content()?.children(
            h.scroll
              .prop('accessibilityRole', 'radiogroup')
              .prop('accessibilityLabel', 'Model')
              .style({ maxHeight: 320, width: 320, padding: 6 })
              .children(
                ...MAKERS.flatMap((maker) => [
                  h.text
                    .key(`maker-${maker}`)
                    .style({
                      ...smallMuted,
                      paddingHorizontal: 10,
                      paddingTop: 8,
                      paddingBottom: 4,
                    })
                    .children(maker),
                  ...PICKER_MODELS.filter((m) => m.maker === maker).map((m) => {
                    const selected = m.id === model.modelId;
                    return Pressable(h, {
                      onPress: Message.PickedModel({ id: m.id }),
                      props: { pressedStyle: { opacity: 0.85 } },
                    })
                      .key(`model-${m.id}`)
                      .prop('accessible', true)
                      .prop('accessibilityRole', 'radio')
                      .prop('accessibilityLabel', `${m.name}: ${m.blurb}`)
                      .prop('accessibilityState', { checked: selected })
                      .style({
                        flexDirection: 'row',
                        alignItems: 'flex-start',
                        gap: 10,
                        paddingHorizontal: 10,
                        paddingVertical: 8,
                        borderRadius: 8,
                        backgroundColor: selected ? theme.press : 'transparent',
                      })
                      .children(
                        h.view.style({
                          width: 8,
                          height: 8,
                          borderRadius: 4,
                          marginTop: 6,
                          backgroundColor: nativeColor(m.dot),
                        }),
                        h.view
                          .style({ flex: 1, minWidth: 0 })
                          .children(
                            h.text.style({ ...bodyText, fontWeight: '500' }).children(m.name),
                            h.text.prop('numberOfLines', 1).style(smallMuted).children(m.blurb),
                          ),
                        selected ? Icon(h, { icon: Check, size: 16, color: theme.fg }) : undefined,
                      );
                  }),
                ]),
              ),
            h.view
              .style({
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                paddingHorizontal: 14,
                paddingVertical: 10,
                borderTopWidth: 1,
                borderColor: theme.line,
              })
              .children(
                h.text.style(smallMuted).children('Effort'),
                h.view
                  .prop('accessibilityRole', 'radiogroup')
                  .prop('accessibilityLabel', 'Effort')
                  .style({
                    flexDirection: 'row',
                    gap: 2,
                    padding: 2,
                    borderRadius: 6,
                    backgroundColor: theme.press,
                  })
                  .children(
                    EFFORTS.map((e) => {
                      const on = model.effort === e.id;
                      return Pressable(h, {
                        onPress: Message.PickedEffort({ id: e.id }),
                        props: { pressedStyle: { opacity: 0.85 } },
                      })
                        .key(`effort-${e.id}`)
                        .prop('accessible', true)
                        .prop('accessibilityRole', 'radio')
                        .prop('accessibilityLabel', `${e.label} effort`)
                        .prop('accessibilityState', { checked: on })
                        .style({
                          paddingHorizontal: 10,
                          paddingVertical: 4,
                          borderRadius: 5,
                          backgroundColor: on ? theme.bg : 'transparent',
                        })
                        .children(
                          h.text
                            .style({
                              ...smallMuted,
                              fontWeight: '500',
                              color: on ? theme.fg : theme.fgMuted,
                            })
                            .children(e.label),
                        );
                    }),
                  ),
              ),
          ),
        ),
    });

    return h.view
      .key('model-picker')
      .prop('accessibilityLabel', 'Model picker')
      .style({ ...chrome.card.view, padding: 20, gap: 14 })
      .children(
        h.view
          .style({ gap: 10 })
          .children(
            h.text
              .prop('accessibilityRole', 'header')
              .style(chrome.title.text)
              .children('Model for the clinic assistant'),
            picker,
          ),
        h.text
          .style({ ...bodyText, color: theme.fgMuted })
          .children(`${mdl.name} from ${mdl.maker}. ${mdl.blurb}`),
        h.view
          .style({
            borderRadius: 11,
            borderWidth: 1,
            borderColor: theme.line,
            overflow: 'hidden',
          })
          .children(
            stats.map((s, i) =>
              h.view
                .key(s.key)
                .style({
                  paddingHorizontal: 16,
                  paddingVertical: 12,
                  gap: 2,
                  borderBottomWidth: i < stats.length - 1 ? 1 : 0,
                  borderColor: theme.line,
                })
                .children(
                  h.text.style(labelText).children(s.label),
                  h.text
                    .style({
                      fontFamily: nativeMetrics.fontFamily,
                      fontSize: 22,
                      lineHeight: 28,
                      fontWeight: '600',
                      color: theme.fg,
                    })
                    .children(RollingNumber(h, { key: `${s.key}-value`, text: s.value })),
                  h.text.style(smallMuted).children(s.sub),
                ),
            ),
          ),
        h.text.style(smallMuted).children('Prices are samples for this demo, not quotes.'),
      );
  },
});

/**
 * Model picker: pick the model and effort the assistant uses, and compare its
 * context size and sample prices.
 */
export function BlockModelPicker<M>(h: ThemedH<M>, options: BlockModelPickerOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
