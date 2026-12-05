import { Pressable } from '@effect/ui-native/kit';
import type {
  OnboardingLabelMode,
  OnboardingProgressStyle,
  OnboardingStepperStep,
} from '@repo/design-system/ui/ix-onboarding-options';
import { resolveOnboardingLabelMode } from '@repo/design-system/ui/ix-onboarding-options';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { chartPath, chartSurface } from '@repo/design-system/ui/native/internal/chart-svg';
import { onboardingMarkers } from '@repo/design-system/ui/native/styles/onboarding-markers.stylex';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export type OnboardingMarkerState = {
  readonly index: number;
  readonly furthest: number;
};
export type OnboardingMarkerOptions = {
  readonly steps: ReadonlyArray<OnboardingStepperStep>;
  readonly style: OnboardingProgressStyle;
  readonly labelMode?: OnboardingLabelMode;
  readonly progressLabel?: string;
};
type MarkerView<M> = ReturnType<ThemedH<M>['view']['style']>;
export type OnboardingMarkerHandlers<M = unknown> = {
  readonly decorate?: (node: MarkerView<M>, index: number) => MarkerView<M>;
  readonly onSelect?: (index: number) => M | undefined;
};
const stateAt = (i: number, current: number) => {
  if (i < current) {
    return 'completed';
  }
  if (i === current) {
    return 'current';
  }
  return 'upcoming';
};
const stateColor = (state: string, completed: string, current: string, upcoming: string) => {
  if (state === 'completed') {
    return completed;
  }
  if (state === 'current') {
    return current;
  }
  return upcoming;
};

const markerProgress = (index: number, count: number) => (count > 1 ? index / (count - 1) : 1);

/** Native renderer for the nine onboarding progress layouts. */
export function renderOnboardingMarkers<M>(
  h: ThemedH<M>,
  state: OnboardingMarkerState,
  options: OnboardingMarkerOptions,
  handlers: OnboardingMarkerHandlers<M> = {},
) {
  const { steps } = options;
  if (!steps.length) {
    return null;
  }
  const t = h.reads.theme;
  const n = nativeMetrics;
  const styles = onboardingMarkers(t);
  const index = Math.max(0, Math.min(steps.length - 1, state.index));
  const mode = resolveOnboardingLabelMode(options.style, options.labelMode ?? 'current');
  const text = (value: string, style: Record<string, unknown> = {}) =>
    h.text
      .style({ fontFamily: n.fontFamily, fontSize: 12, color: t.fgMuted, ...style })
      .children(value);
  const labels = (vertical = false) => {
    if (mode === 'none') {
      return null;
    }
    if (mode === 'current') {
      return text(steps[index]?.label ?? '', {
        color: t.accent,
        fontSize: 14,
        fontWeight: '600',
        textAlign: 'center',
      });
    }
    return h.view
      .style({ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 })
      .children(
        steps.map((step, i) =>
          text(step.label, {
            flex: 1,
            textAlign: vertical ? 'left' : 'center',
            color: i === index ? t.accentText : t.fgMuted,
          }),
        ),
      );
  };
  const stepPress = (i: number, child: MarkerView<M>) => {
    if (!handlers.decorate && !handlers.onSelect) {
      return child;
    }
    const target = handlers.decorate
      ? handlers.decorate(child, i)
      : Pressable(h, {
          onPress: () => handlers.onSelect?.(i),
          props: { disabled: i > state.furthest },
        }).children(child);
    return target
      .prop('accessible', true)
      .prop('accessibilityRole', 'button')
      .prop(
        'accessibilityLabel',
        `${steps[i]?.label ?? `Step ${i + 1}`}, ${stateAt(i, index)} step`,
      )
      .prop('accessibilityState', { selected: i === index, disabled: i > state.furthest });
  };
  const circle = (i: number, diameter: number, current = false) =>
    h.view
      .style({
        width: diameter,
        height: diameter,
        borderRadius: diameter / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: i <= index ? t.accent : t.line,
        borderWidth: current ? 2 : 0,
        borderColor: t.surface,
      })
      .children(
        text(String(i + 1), { color: i <= index ? t.onAccent : t.fgMuted, fontWeight: '600' }),
      );
  const progress = markerProgress(index, steps.length);
  let shape: ReturnType<ThemedH<M>['view']['style']>;
  switch (options.style) {
    case 'dots': {
      shape = h.view.style(styles.dots.view).children(
        steps.map((step, i) =>
          stepPress(
            i,
            h.view.key(step.id).style({
              width: i === index ? 24 : 8,
              ...styles.dot.view,
              backgroundColor: i <= index ? t.accent : t.line,
            }),
          ),
        ),
      );
      break;
    }
    case 'segments': {
      shape = h.view.style({ ...styles.segments.view }).children(
        steps.map((step, i) =>
          stepPress(
            i,
            h.view
              .key(step.id)
              .style({ ...styles.segment.view })
              .children(
                h.view.style({
                  width: i <= index ? '100%' : 0,
                  ...styles.segmentFill.view,
                  opacity: i < index ? 0.65 : 1,
                }),
              ),
          ),
        ),
      );
      break;
    }
    case 'numbers': {
      shape = h.view
        .style({ height: 48, flexDirection: 'row', alignItems: 'center', gap: 8 })
        .children(
          steps.map((step, i) =>
            h.view
              .key(step.id)
              .style({ flex: 1, alignItems: 'center' })
              .children(stepPress(i, circle(i, 32, i === index))),
          ),
        );
      break;
    }
    case 'rail': {
      shape = h.view
        .style({
          height: 48,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: 8,
        })
        .children(
          h.view
            .style({
              position: 'absolute',
              left: 8,
              right: 8,
              height: 4,
              backgroundColor: t.line,
              borderRadius: 4,
            })
            .children(
              h.view.style({
                width: `${progress * 100}%`,
                height: '100%',
                backgroundColor: t.accent,
                borderRadius: 4,
              }),
            ),
          steps.map((step, i) =>
            h.view.key(step.id).children(
              stepPress(
                i,
                h.view.style({
                  width: i === index ? 16 : 12,
                  height: i === index ? 16 : 12,
                  borderRadius: 12,
                  backgroundColor: i <= index ? t.accent : t.line,
                  borderWidth: 2,
                  borderColor: t.surface,
                }),
              ),
            ),
          ),
        );
      break;
    }
    case 'fraction': {
      shape = h.view.style({ gap: 12, paddingVertical: 8 }).children(
        h.view
          .style({
            flexDirection: 'row',
            alignItems: 'baseline',
            justifyContent: 'space-between',
          })
          .children(
            text(String(index + 1).padStart(2, '0'), {
              fontSize: 24,
              fontWeight: '600',
              color: t.fg,
            }),
            text(`of ${String(steps.length).padStart(2, '0')}`),
          ),
        h.view.style({ height: 6, backgroundColor: t.line, borderRadius: 6 }).children(
          h.view.style({
            width: `${((index + 1) / steps.length) * 100}%`,
            height: '100%',
            backgroundColor: t.accent,
            borderRadius: 6,
          }),
        ),
        labels(),
      );
      break;
    }
    case 'circle': {
      const r = 23;
      const circumference = 2 * Math.PI * r;
      const dash = circumference * (1 - (index + 1) / steps.length);
      const svg = chartSurface
        .style({ width: 56, height: 56 })
        .prop('vbWidth', 56)
        .prop('vbHeight', 56)
        .children(
          chartPath
            .prop('d', `M 28 5 A 23 23 0 1 1 27.99 5`)
            .prop('fill', 'none')
            .prop('stroke', t.line)
            .prop('strokeWidth', 5),
          chartPath
            .prop('d', `M 28 5 A 23 23 0 1 1 27.99 5`)
            .prop('fill', 'none')
            .prop('stroke', t.accent)
            .prop('strokeWidth', 5)
            .prop('strokeDasharray', `${circumference} ${circumference}`)
            .prop('strokeDashoffset', dash),
        );
      shape = h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 12 }).children(
        h.view
          .style({ width: 56, height: 56, alignItems: 'center', justifyContent: 'center' })
          .children(
            svg,
            h.view
              .style({
                position: 'absolute',
                inset: 0,
                alignItems: 'center',
                justifyContent: 'center',
              })
              .children(text(`${index + 1}/${steps.length}`, { color: t.fg, fontWeight: '600' })),
          ),
        mode === 'none'
          ? null
          : text(steps[index]?.label ?? '', { color: t.fg, fontSize: 14, fontWeight: '600' }),
      );
      break;
    }
    case 'underline': {
      shape = h.view
        .style({
          minHeight: 40,
          flexDirection: 'row',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: 8,
        })
        .children(
          steps.map((step, i) =>
            stepPress(
              i,
              h.view
                .key(step.id)
                .style({
                  minWidth: 24,
                  paddingBottom: 8,
                  alignItems: 'center',
                  borderBottomWidth: i === index ? 2 : 0,
                  borderBottomColor: t.accent,
                })
                .children(
                  text(
                    mode === 'all' || (mode === 'current' && i === index)
                      ? step.label
                      : String(i + 1),
                    { color: i === index ? t.accentText : t.fgMuted },
                  ),
                ),
            ),
          ),
        );
      break;
    }
    case 'vertical': {
      shape = h.view.style({ position: 'relative' }).children(
        h.view.style({
          position: 'absolute',
          left: 4,
          top: 8,
          bottom: 8,
          width: n.hairline,
          backgroundColor: t.line,
        }),
        h.view.style({
          position: 'absolute',
          left: 4,
          top: 8,
          width: n.hairline,
          height: `${progress * 100}%`,
          backgroundColor: t.accent,
        }),
        h.view.style({ gap: 8, paddingVertical: 4 }).children(
          steps.map((step, i) =>
            h.view
              .key(step.id)
              .style({ minHeight: 20, flexDirection: 'row', alignItems: 'center', gap: 12 })
              .children(
                h.view.style({
                  width: i === index ? 12 : 8,
                  height: i === index ? 12 : 8,
                  borderRadius: 8,
                  backgroundColor: stateColor(stateAt(i, index), t.accent, t.surface, t.line),
                  borderWidth: i === index ? 2 : 0,
                  borderColor: t.accent,
                }),
                text(step.label, { color: i === index ? t.fg : t.fgMuted }),
              ),
          ),
        ),
      );
      break;
    }
    case 'path': {
      const heights = [62, 24, 58, 18, 52];
      const pts = steps.map((_, i) => ({
        x: steps.length > 1 ? 6 + (i * 88) / (steps.length - 1) : 50,
        y: heights[i] ?? 50,
      }));
      const d = pts.map((p, i) => `${i ? 'L' : 'M'} ${p.x} ${p.y}`).join(' ');
      const progressD = pts
        .slice(0, index + 1)
        .map((p, i) => `${i ? 'L' : 'M'} ${p.x} ${p.y}`)
        .join(' ');
      shape = h.view.style({ height: 80, position: 'relative' }).children(
        chartSurface
          .style({ position: 'absolute', inset: 0, width: '100%', height: '100%' })
          .prop('vbWidth', 100)
          .prop('vbHeight', 80)
          .children(
            chartPath
              .prop('d', d)
              .prop('fill', 'none')
              .prop('stroke', t.line)
              .prop('strokeWidth', 2),
            chartPath
              .prop('d', progressD)
              .prop('fill', 'none')
              .prop('stroke', t.accent)
              .prop('strokeWidth', 3),
          ),
        steps.map((step, i) =>
          h.view
            .key(step.id)
            .style({
              position: 'absolute',
              left: `${(pts[i] ?? { x: 50, y: 50 }).x}%`,
              top: `${((pts[i] ?? { x: 50, y: 50 }).y / 80) * 100}%`,
              transform: [{ translateX: -18 }, { translateY: -18 }],
            })
            .children(stepPress(i, circle(i, 36, i === index))),
        ),
      );
      break;
    }
  }
  return h.view
    .prop('accessible', !handlers.onSelect && !handlers.decorate)
    .prop('accessibilityRole', 'progressbar')
    .prop('accessibilityLabel', options.progressLabel ?? `Step ${index + 1} of ${steps.length}`)
    .prop('accessibilityValue', { min: 1, max: steps.length, now: index + 1 })
    .children(
      text(`Step ${index + 1} of ${steps.length}`),
      shape,
      options.style === 'circle' || options.style === 'vertical' ? null : labels(),
    );
}
