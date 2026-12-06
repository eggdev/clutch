import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import {
  REPLAY_BLUE,
  REPLAY_LAST,
  REPLAY_MOMENTS,
  REPLAY_ORANGE,
  REPLAY_SPEEDS,
  REPLAY_TODAY,
  REPLAY_TYPICAL_PATH,
  fmtReplayInt,
  fmtReplaySignedPct,
  hhmm,
  px,
  py,
  smoothSpline,
} from '@repo/design-system/ui/block-line-replay-data';
import type { BlockLineReplayOptions } from '@repo/design-system/ui/block-line-replay-options';
import {
  BlockLineReplayMessage as Message,
  blockLineReplaySpec,
  blockLineReplayState,
  blockLineReplayView,
} from '@repo/design-system/ui/block-line-replay-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { chartPath, chartSurface } from '@repo/design-system/ui/native/internal/chart-svg';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { Slider } from '@repo/design-system/ui/native/slider';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Pause, Play } from 'lucide';

const circlePath = (cx: number, cy: number, r: number) =>
  `M ${cx - r},${cy} a ${r},${r} 0 1,0 ${2 * r},0 a ${r},${r} 0 1,0 ${-2 * r},0`;

const Control = Native.component({ ...blockLineReplaySpec, reads: nativeThemeReads }).make({
  ...blockLineReplayState,
  view: (h: ThemedH<typeof Message.Type>, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const blue = nativeColor(REPLAY_BLUE);
    const orange = nativeColor(REPLAY_ORANGE);
    const { step, now, base, against, peak, peakVal, reached, current } =
      blockLineReplayView(model);

    const slice = REPLAY_TODAY.slice(0, step + 1).map((v, i) => [px(i), py(v)] as const);
    const line = smoothSpline(slice);
    const area = slice.length > 1 ? `${line} L ${px(step).toFixed(3)} 100 L 0 100 Z` : '';
    const x = px(step);
    const y = py(now);

    const statCell = (
      label: string,
      value: Native.NoTextInput<typeof Message.Type, never>,
      sub?: string,
    ) =>
      h.view
        .style({
          flex: 1,
          minWidth: 0,
          paddingVertical: 10,
          paddingHorizontal: 10,
          gap: 2,
        })
        .children(
          h.text
            .style({
              fontFamily: nativeMetrics.fontFamily,
              fontSize: 11,
              color: theme.fgMuted,
            })
            .children(label),
          h.view.style({ flexDirection: 'row', alignItems: 'baseline', gap: 4 }).children(
            value,
            sub === undefined
              ? null
              : h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: 11,
                    color: theme.fgMuted,
                  })
                  .children(sub),
          ),
        );

    return h.view.style(chrome.card.view).children(
      h.view
        .style({
          ...chrome.header.view,
          flexDirection: 'column',
          alignItems: 'flex-start',
          gap: 6,
        })
        .children(
          h.text
            .prop('accessibilityRole', 'header')
            .style(chrome.title.text)
            .children('Booking page, Thursday replay'),
          h.text
            .style(chrome.subtitle.text)
            .children('People on the page every ten minutes, against a typical Thursday'),
          h.view.style({ flexDirection: 'row', gap: 14, marginTop: 4 }).children(
            h.view
              .style({ flexDirection: 'row', alignItems: 'center', gap: 6 })
              .children(
                h.view.style({ width: 12, height: 2, backgroundColor: blue }),
                h.text.style({ fontSize: 12, color: theme.fgMuted }).children('Today'),
              ),
            h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 6 }).children(
              h.view.style({
                width: 12,
                height: 0,
                borderTopWidth: 1,
                borderStyle: 'dashed',
                borderColor: theme.fgMuted,
              }),
              h.text.style({ fontSize: 12, color: theme.fgMuted }).children('Typical'),
            ),
          ),
        ),
      h.view
        .style({
          flexDirection: 'row',
          borderBottomWidth: 1,
          borderStyle: 'solid',
          borderColor: theme.line,
        })
        .children(
          statCell('Time', RollingNumber(h, { key: 'lr-time', text: hhmm(step) })),
          statCell('On page', RollingNumber(h, { key: 'lr-now', text: fmtReplayInt(now) })),
          statCell(
            'Vs typical',
            RollingNumber(h, { key: 'lr-against', text: fmtReplaySignedPct(against) }),
          ),
          statCell(
            'Peak',
            RollingNumber(h, { key: 'lr-peak', text: fmtReplayInt(peakVal) }),
            `at ${hhmm(peak)}`,
          ),
        ),
      h.view.style({ padding: 16, gap: 12 }).children(
        chartSurface
          .style({ width: '100%', height: 180 })
          .prop('vbWidth', 100)
          .prop('vbHeight', 100)
          .prop('bbWidth', 320)
          .prop('bbHeight', 180)
          .children(
            chartPath
              .prop('d', REPLAY_TYPICAL_PATH)
              .prop('fill', 'none')
              .prop('stroke', theme.fgMuted)
              .prop('strokeWidth', 1.25),
            area
              ? chartPath
                  .prop('d', area)
                  .prop('fill', blue)
                  .prop('fillOpacity', 0.14)
                  .prop('stroke', 'none')
              : null,
            chartPath
              .prop('d', line)
              .prop('fill', 'none')
              .prop('stroke', blue)
              .prop('strokeWidth', 2),
            chartPath
              .prop('d', `M ${x.toFixed(2)} 0 L ${x.toFixed(2)} 100`)
              .prop('fill', 'none')
              .prop('stroke', theme.fg)
              .prop('strokeOpacity', 0.35)
              .prop('strokeWidth', 0.8),
            ...REPLAY_MOMENTS.map((m, i) =>
              reached[i]
                ? chartPath
                    .key(`dot-${i}`)
                    .prop('d', circlePath(px(m.step), py(REPLAY_TODAY[m.step] ?? 0), 2.4))
                    .prop('fill', orange)
                : null,
            ),
            chartPath
              .prop('d', circlePath(x, y, 2.5))
              .prop('fill', theme.surface)
              .prop('stroke', blue)
              .prop('strokeWidth', 1.5),
          ),
        h.view
          .style({
            flexDirection: 'row',
            justifyContent: 'space-between',
            paddingHorizontal: 10,
            paddingVertical: 6,
            borderRadius: 8,
            backgroundColor: theme.panelTint,
          })
          .children(
            h.text.style({ fontSize: 12, color: theme.fgMuted }).children(hhmm(step)),
            h.text.style({ fontSize: 12, color: theme.fg }).children(`Today: ${fmtReplayInt(now)}`),
            h.text
              .style({ fontSize: 12, color: theme.fgMuted })
              .children(`Typical: ${fmtReplayInt(base)}`),
          ),
        h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 12 }).children(
          Pressable(h, {
            onPress: Message.Toggled(),
            props: { pressedStyle: { opacity: 0.85 } },
          })
            .key('play-toggle')
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', model.playing ? 'Pause' : 'Play')
            .style({ ...chrome.button.view, ...chrome.primary.view, width: 36, height: 36 })
            .children(
              Icon(h, { icon: model.playing ? Pause : Play, size: 16, color: theme.onAccent }),
            ),
          h.view.style({ flex: 1 }).children(
            Slider(h, {
              key: 'line-replay-scrub',
              value: [step],
              min: 0,
              max: REPLAY_LAST,
              step: 1,
              onValueChange: (v) => Message.Seeked({ to: v[0] ?? 0 }),
              attrs: { 'aria-label': `Time of day, ${hhmm(step)}` },
            }),
          ),
          h.view.style(chrome.picker.view).children(
            REPLAY_SPEEDS.map((opt) => {
              const active = model.speed === opt.value;
              return Pressable(h, {
                onPress: Message.Sped({ speed: opt.value }),
                props: { pressedStyle: { opacity: 0.8 } },
              })
                .key(`speed-${opt.value}`)
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop('accessibilityLabel', `${opt.label} speed`)
                .prop('accessibilityState', { selected: active })
                .style({
                  ...chrome.pickerItem.view,
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  ...(active ? chrome.pickerItemOn.view : {}),
                })
                .children(
                  h.text
                    .style({
                      ...chrome.pickerItem.text,
                      ...(active ? chrome.pickerLabelOn.text : {}),
                    })
                    .children(opt.label),
                );
            }),
          ),
        ),
        h.view
          .style({
            borderTopWidth: 1,
            borderStyle: 'solid',
            borderColor: theme.line,
            paddingTop: 12,
            gap: 6,
          })
          .children(
            h.text
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: 14,
                fontWeight: '500',
                color: theme.fg,
              })
              .children('Key moments'),
            ...REPLAY_MOMENTS.map((m, i) =>
              Pressable(h, {
                onPress: Message.Jumped({ index: i }),
                props: { pressedStyle: { opacity: 0.75 } },
              })
                .key(`moment-${i}`)
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop('accessibilityLabel', `${hhmm(m.step)} ${m.title}`)
                .prop('accessibilityState', { selected: current === i })
                .style({
                  flexDirection: 'row',
                  alignItems: 'flex-start',
                  gap: 10,
                  paddingVertical: 6,
                })
                .children(
                  h.view
                    .style({
                      width: 22,
                      height: 22,
                      borderRadius: 11,
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderWidth: 1,
                      borderStyle: 'solid',
                      borderColor: reached[i] ? 'transparent' : theme.line,
                      backgroundColor: reached[i] ? orange : 'transparent',
                    })
                    .children(
                      h.text
                        .style({
                          fontSize: 11,
                          fontWeight: '600',
                          color: reached[i] ? '#000' : theme.fgMuted,
                        })
                        .children(String(i + 1)),
                    ),
                  h.view.style({ flex: 1, gap: 2 }).children(
                    h.text
                      .style({
                        fontFamily: nativeMetrics.fontFamily,
                        fontSize: 14,
                        fontWeight: reached[i] ? '500' : '400',
                        color: theme.fg,
                      })
                      .children(`${hhmm(m.step)} ${m.title}`),
                    reached[i]
                      ? h.text
                          .style({
                            fontFamily: nativeMetrics.fontFamily,
                            fontSize: 12,
                            color: theme.fgMuted,
                          })
                          .children(m.text)
                      : null,
                  ),
                ),
            ),
          ),
      ),
    );
  },
});

export function BlockLineReplay<M>(h: ThemedH<M>, options: BlockLineReplayOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
