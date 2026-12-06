import { Pan } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { hueColors } from '@repo/design-system/ui/block-colors';
import {
  EXPLODED_BAR_HUES,
  EXPLODED_DAYS,
  EXPLODED_LAYERS,
  EXPLODED_PAYMENTS,
  EXPLODED_STEPS,
  explodedClamp,
  explodedSceneAt,
} from '@repo/design-system/ui/block-exploded-view-data';
import type { BlockExplodedViewOptions } from '@repo/design-system/ui/block-exploded-view-options';
import {
  BlockExplodedViewMessage as Message,
  blockExplodedViewSpec,
  blockExplodedViewState,
} from '@repo/design-system/ui/block-exploded-view-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Button } from '@repo/design-system/ui/native/button';
import { Icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check } from 'lucide';

const Control = Native.component({ ...blockExplodedViewSpec, reads: nativeThemeReads }).make({
  ...blockExplodedViewState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const sp = nativeMetrics.spacing;
    const scene = explodedSceneAt(model.requestP);
    const current = EXPLODED_STEPS[model.step] ?? EXPLODED_STEPS[0] ?? { label: '', text: '' };

    const mutedSmall = {
      fontFamily: nativeMetrics.fontFamily,
      fontSize: nativeMetrics.textCaption,
      color: theme.fgMuted,
    };

    const faces = [
      h.view
        .style({
          width: '100%',
          height: '100%',
          borderRadius: 24,
          borderWidth: 1,
          borderStyle: 'solid',
          borderColor: theme.line,
          backgroundColor: theme.surface,
        })
        .children(
          h.view
            .style({
              flexDirection: 'row',
              justifyContent: 'space-between',
              paddingHorizontal: sp * 4,
              paddingTop: sp * 2,
            })
            .children(
              h.text.style(mutedSmall).children('09:41'),
              h.text.style(mutedSmall).children('Harbour Street'),
            ),
        ),
      h.view
        .style({
          position: 'absolute',
          left: sp * 3,
          right: sp * 3,
          top: sp * 8,
          flexDirection: 'column',
          gap: sp * 2,
        })
        .children(
          h.view
            .style({
              flexDirection: 'row',
              alignSelf: 'flex-start',
              gap: sp,
              borderRadius: nativeMetrics.radiusPill,
              backgroundColor: theme.press,
              padding: 2,
            })
            .children(
              h.view
                .style({
                  borderRadius: nativeMetrics.radiusPill,
                  backgroundColor: theme.surface,
                  paddingHorizontal: sp * 2,
                  paddingVertical: 2,
                })
                .children(
                  h.text
                    .style({
                      fontFamily: nativeMetrics.fontFamily,
                      fontSize: nativeMetrics.textCaption,
                      fontWeight: '500',
                      color: theme.fg,
                    })
                    .children('Week'),
                ),
              h.view
                .style({ paddingHorizontal: sp * 2, paddingVertical: 2 })
                .children(h.text.style(mutedSmall).children('Month')),
            ),
          h.text.style(mutedSmall).children('Takings this week'),
          h.text
            .style({
              fontFamily: nativeMetrics.fontFamily,
              fontSize: 24,
              fontWeight: '600',
              color: theme.fg,
            })
            .children('$4,820'),
        ),
      h.view
        .style({
          position: 'absolute',
          left: sp * 3,
          right: sp * 3,
          top: 128,
          height: 80,
          flexDirection: 'row',
          alignItems: 'flex-end',
          gap: 6,
        })
        .children(
          ...EXPLODED_DAYS.map((d, i) => {
            const hue = EXPLODED_BAR_HUES[i % EXPLODED_BAR_HUES.length] ?? 'sky';
            return h.view
              .key(`day-${i}`)
              .style({
                flex: 1,
                height: '100%',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'flex-end',
                gap: sp,
              })
              .children(
                h.view.style({
                  width: '100%',
                  height: `${d.value}%`,
                  borderTopLeftRadius: 6,
                  borderTopRightRadius: 6,
                  backgroundColor: nativeColor(hueColors[hue].fill),
                }),
                h.text.style(mutedSmall).children(d.day),
              );
          }),
        ),
      h.view
        .style({
          position: 'absolute',
          left: sp * 3,
          right: sp * 3,
          top: 224,
          flexDirection: 'column',
          gap: 6,
        })
        .children(
          ...EXPLODED_PAYMENTS.map((p) =>
            h.view
              .key(p.who)
              .style({
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                borderRadius: sp * 2,
                backgroundColor: theme.press,
                paddingHorizontal: sp * 2,
                paddingVertical: 6,
              })
              .children(
                h.view.style({ flexDirection: 'column' }).children(
                  h.text
                    .style({
                      fontFamily: nativeMetrics.fontFamily,
                      fontSize: nativeMetrics.textCaption,
                      fontWeight: '500',
                      color: theme.fg,
                    })
                    .children(p.who),
                  h.text.style(mutedSmall).children(p.what),
                ),
                h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: nativeMetrics.textCaption,
                    fontWeight: '500',
                    fontVariant: ['tabular-nums'],
                    color: theme.fg,
                  })
                  .children(p.amount),
              ),
          ),
        ),
      h.view
        .style({
          position: 'absolute',
          left: sp * 3,
          right: sp * 3,
          bottom: sp * 3,
          flexDirection: 'row',
          alignItems: 'center',
          gap: sp * 2,
          borderRadius: sp * 3,
          backgroundColor: theme.fg,
          paddingHorizontal: sp * 3,
          paddingVertical: sp * 2,
        })
        .children(
          Icon(h, { icon: Check, size: 14, color: theme.surface }),
          h.text
            .style({
              flex: 1,
              fontFamily: nativeMetrics.fontFamily,
              fontSize: nativeMetrics.textCaption,
              color: theme.surface,
            })
            .children('Deposit of $30 received from A. Mistry'),
        ),
    ];

    return h.view
      .prop('accessible', false)
      .prop('accessibilityLabel', 'Inside the takings screen')
      .style(chrome.card.view)
      .children(
        h.view
          .style({ paddingHorizontal: sp * 5, paddingTop: sp * 5 })
          .children(
            h.text.style(chrome.title.text).children('Inside the takings screen'),
            h.text
              .style(chrome.subtitle.text)
              .children('Drag the frame or tap a step to take the screen apart, layer by layer.'),
          ),
        Pan(h, {
          onMove: (g) => Message.Scrubbed({ p: explodedClamp(model.requestP + g.dy / 360, 0, 1) }),
          onEnd: () => Message.Scrolled({ step: scene.step, focus: scene.focus }),
        })
          .style({
            height: 448,
            marginHorizontal: sp * 5,
            marginTop: sp * 4,
            borderRadius: sp * 3,
            backgroundColor: nativeColor('color-mix(in oklch, #888 12%, transparent)'),
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
          })
          .children(
            h.view
              .style({
                position: 'relative',
                width: 192,
                height: 384,
                transform: [{ scale: scene.size }, { translateX: scene.turn * 0.4 }],
              })
              .children(
                ...EXPLODED_LAYERS.map((layer, i) => {
                  const lift = scene.lift[i] ?? 0;
                  const shade = scene.shade[i] ?? 1;
                  const labelAlpha = scene.label[i] ?? 0;
                  return h.view
                    .key(`layer-${i}`)
                    .style({
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      right: 0,
                      bottom: 0,
                      opacity: shade,
                      transform: [{ translateY: -lift * 5 }],
                    })
                    .children(
                      faces[i],
                      labelAlpha > 0.1
                        ? h.view
                            .style({
                              position: 'absolute',
                              right: -96,
                              top: 24 + i * 64,
                              borderRadius: nativeMetrics.radiusPill,
                              borderWidth: 1,
                              borderStyle: 'solid',
                              borderColor: theme.line,
                              backgroundColor: theme.surface,
                              paddingHorizontal: sp * 2,
                              paddingVertical: 2,
                              opacity: labelAlpha,
                            })
                            .children(
                              h.text
                                .style({
                                  fontFamily: nativeMetrics.fontFamily,
                                  fontSize: nativeMetrics.textCaption,
                                  fontWeight: '500',
                                  color: theme.fg,
                                })
                                .children(layer.name),
                            )
                        : undefined,
                    );
                }),
              ),
          ),
        h.view
          .style({
            flexDirection: 'column',
            gap: sp * 3,
            paddingHorizontal: sp * 5,
            paddingTop: sp * 3,
            paddingBottom: sp * 5,
          })
          .children(
            h.text
              .style({
                minHeight: 40,
                fontFamily: nativeMetrics.fontFamily,
                fontSize: nativeMetrics.textLabel,
                color: theme.fgMuted,
              })
              .children(`${current.label}. ${current.text}`),
            h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: sp }).children(
              ...EXPLODED_STEPS.map((s, i) =>
                Button(h, {
                  variant: i === model.step ? 'secondary' : 'ghost',
                  size: 'sm',
                  label: s.label,
                  onPress: Message.StepChosen({ step: i, focus: false }),
                })
                  .key(`step-${i}`)
                  .children(s.label),
              ),
            ),
          ),
      );
  },
});

export function BlockExplodedView<M>(h: ThemedH<M>, options: BlockExplodedViewOptions = {}) {
  return Control(h, { key: options.key });
}
