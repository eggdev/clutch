import type {
  OnboardingLabelMode,
  OnboardingProgressStyle,
  OnboardingStepperStep,
} from '@repo/design-system/ui/ix-onboarding-options';
import { resolveOnboardingLabelMode } from '@repo/design-system/ui/ix-onboarding-options';
import { onboardingMarkers as s } from '@repo/design-system/ui/styles/onboarding-markers.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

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
export type OnboardingMarkerHandlers<M = unknown> = {
  readonly onSelect?: (index: number) => M | undefined;
};

const stateAt = (index: number, current: number): 'completed' | 'current' | 'upcoming' => {
  if (index < current) {
    return 'completed';
  }
  if (index === current) {
    return 'current';
  }
  return 'upcoming';
};
const stateStyle = (value: string, completed: MarkerStyle, current: MarkerStyle) => {
  if (value === 'completed') {
    return completed;
  }
  if (value === 'current') {
    return current;
  }
  return null;
};
type MarkerStyle = (typeof s)[keyof typeof s];
const cx = (...styles: Array<MarkerStyle | null | undefined>) => stylex.props(...styles).className;

/** Internal shared host renderer for all onboarding progress marker layouts. */
export function renderOnboardingMarkers<M>(
  h: Html.H<M>,
  state: OnboardingMarkerState,
  options: OnboardingMarkerOptions,
  handlers: OnboardingMarkerHandlers<M> = {},
) {
  const { steps, style } = options;
  if (!steps.length) {
    return null;
  }
  const index = Math.max(0, Math.min(steps.length - 1, state.index));
  const labels = resolveOnboardingLabelMode(style, options.labelMode ?? 'current');
  const stepState = (i: number) => stateAt(i, index);
  const selectProps = (i: number) => ({
    'data-step-state': stepState(i),
    'aria-current': i === index ? ('step' as const) : undefined,
  });
  const select = (node: ReturnType<Html.H<M>['span']['class']>, i: number) =>
    handlers.onSelect
      ? node
          .attrs({
            role: 'button',
            tabindex: i <= state.furthest ? '0' : '-1',
            'aria-label': `${steps[i]?.label ?? `Step ${i + 1}`}, ${stepState(i)} step`,
          })
          .on('click', () => handlers.onSelect?.(i))
      : node;
  const stepLabels = () => {
    if (labels === 'none') {
      return null;
    }
    if (labels === 'current') {
      return h.p.class(cx(s.label, s.labelCurrent)).children(steps[index]?.label ?? null);
    }
    return h.ol.class(cx(s.labels)).children(
      steps.map((step, i) =>
        h.li
          .key(step.id)
          .attrs({ 'data-step-state': stepState(i) })
          .class(cx(s.label, i === index ? s.labelCurrent : null))
          .style({ flex: '1' })
          .children(step.label),
      ),
    );
  };
  const marker = (() => {
    switch (style) {
      case 'dots': {
        return h.div
          .class(cx(s.dots))
          .attrs({ 'data-progress-style': style })
          .children(
            steps.map((step, i) => {
              const st = stepState(i);
              return select(
                h.span
                  .key(step.id)
                  .attrs({ 'data-progress-step': String(i), ...selectProps(i) })
                  .class(cx(s.dot, stateStyle(st, s.dotReached, s.dotCurrent))),
                i,
              );
            }),
          );
      }
      case 'segments': {
        return h.div
          .class(cx(s.segments))
          .attrs({ 'data-progress-style': style })
          .children(
            steps.map((step, i) => {
              const st = stepState(i);
              return select(
                h.span
                  .key(step.id)
                  .attrs(selectProps(i))
                  .class(cx(s.segment))
                  .children(
                    h.span.class(cx(s.segmentFill)).style({
                      width: st === 'upcoming' ? '0%' : '100%',
                      opacity: st === 'completed' ? '0.65' : '1',
                    }),
                  ),
                i,
              );
            }),
          );
      }
      case 'numbers': {
        return h.div
          .class(cx(s.numbers))
          .attrs({ 'data-progress-style': style })
          .children(
            steps.map((step, i) => {
              const st = stepState(i);
              return h.span
                .key(step.id)
                .class(cx(s.numberCell))
                .children(
                  select(
                    h.span
                      .attrs(selectProps(i))
                      .class(
                        cx(
                          s.number,
                          st === 'upcoming' ? null : s.reached,
                          st === 'current' ? s.current : null,
                        ),
                      )
                      .children(String(i + 1)),
                    i,
                  ),
                );
            }),
          );
      }
      case 'rail': {
        return h.div
          .class(cx(s.rail))
          .attrs({ 'data-progress-style': style })
          .children(
            h.span
              .class(cx(s.railTrack))
              .attrs({ 'aria-hidden': 'true' })
              .children(
                h.span.class(cx(s.railFill)).style({
                  width: `${steps.length > 1 ? (index / (steps.length - 1)) * 100 : 100}%`,
                }),
              ),
            steps.map((step, i) => {
              const st = stepState(i);
              return select(
                h.span
                  .key(step.id)
                  .attrs(selectProps(i))
                  .class(cx(s.railNode, stateStyle(st, s.railNodeReached, s.railNodeCurrent))),
                i,
              );
            }),
          );
      }
      case 'fraction': {
        return h.div
          .class(cx(s.fraction))
          .attrs({ 'data-progress-style': style })
          .children(
            h.div
              .class(cx(s.fractionNumbers))
              .children(
                h.span.class(cx(s.fractionCurrent)).children(String(index + 1).padStart(2, '0')),
                h.span
                  .class(cx(s.fractionTotal))
                  .children(`of ${String(steps.length).padStart(2, '0')}`),
              ),
            h.div
              .class(cx(s.progressTrack))
              .attrs({ 'aria-hidden': 'true' })
              .children(
                h.span
                  .class(cx(s.progressFill))
                  .style({ width: `${((index + 1) / steps.length) * 100}%` }),
              ),
            stepLabels(),
          );
      }
      case 'circle': {
        const progress = (index + 1) / steps.length;
        return h.div
          .class(cx(s.row))
          .attrs({ 'data-progress-style': style })
          .children(
            h.div.class(cx(s.circleWrap)).children(
              h.svg
                .attrs({ viewBox: '0 0 56 56' })
                .class(cx(s.circleSvg))
                .attrs({ 'aria-hidden': 'true' })
                .children(
                  h.circle.attrs({
                    cx: '28',
                    cy: '28',
                    r: '23',
                    fill: 'none',
                    stroke: 'currentColor',
                    'stroke-opacity': '0.12',
                    'stroke-width': '5',
                  }),
                  h.circle.attrs({
                    cx: '28',
                    cy: '28',
                    r: '23',
                    fill: 'none',
                    stroke: 'currentColor',
                    'stroke-width': '5',
                    'stroke-linecap': 'round',
                    'stroke-dasharray': `${2 * Math.PI * 23}`,
                    'stroke-dashoffset': `${2 * Math.PI * 23 * (1 - progress)}`,
                  }),
                ),
              h.span.class(cx(s.circleText)).children(`${index + 1}/${steps.length}`),
            ),
            labels === 'none'
              ? null
              : h.span.class(cx(s.labelCurrent)).children(steps[index]?.label ?? null),
          );
      }
      case 'underline': {
        return h.div
          .class(cx(s.underline))
          .attrs({ 'data-progress-style': style })
          .children(
            steps.map((step, i) => {
              const current = index === i;
              const st = stepState(i);
              return select(
                h.span
                  .key(step.id)
                  .attrs(selectProps(i))
                  .class(cx(s.underlineItem, st === 'upcoming' ? null : s.labelCurrent))
                  .children(
                    labels === 'all' || (labels === 'current' && current)
                      ? step.label
                      : String(i + 1),
                    current
                      ? h.span.class(cx(s.underlineActive)).attrs({ 'aria-hidden': 'true' })
                      : null,
                  ),
                i,
              );
            }),
          );
      }
      case 'path': {
        const pts = steps.map((_, i) => ({
          x: steps.length > 1 ? 6 + (i * 88) / (steps.length - 1) : 50,
          y: [62, 24, 58, 18, 52][i] ?? 50,
        }));
        const points = pts.map((p) => `${p.x},${p.y}`).join(' ');
        const edge = pts[index]?.x ?? 0;
        return h.div
          .class(cx(s.path))
          .attrs({ 'data-progress-style': style })
          .children(
            h.svg
              .attrs({ viewBox: '0 0 100 80', preserveAspectRatio: 'none', 'aria-hidden': 'true' })
              .class(cx(s.pathSvg, s.pathBase))
              .children(
                h.polyline.attrs({
                  points,
                  fill: 'none',
                  stroke: 'currentColor',
                  'stroke-width': '2',
                }),
              ),
            h.svg
              .attrs({ viewBox: '0 0 100 80', preserveAspectRatio: 'none', 'aria-hidden': 'true' })
              .class(cx(s.pathSvg, s.pathCurrent))
              .style({ clipPath: `inset(0 ${100 - edge}% 0 0)` })
              .children(
                h.polyline.attrs({
                  points,
                  fill: 'none',
                  stroke: 'currentColor',
                  'stroke-width': '3',
                  'stroke-linecap': 'round',
                  'stroke-linejoin': 'round',
                }),
              ),
            steps.map((step, i) => {
              const p = pts[i] ?? { x: 50, y: 50 };
              const st = stepState(i);
              return select(
                h.span
                  .key(step.id)
                  .attrs(selectProps(i))
                  .class(cx(s.pathNode, st === 'upcoming' ? null : s.pathNodeReached))
                  .style({ left: `${p.x}%`, top: `${(p.y / 80) * 100}%` })
                  .children(String(i + 1)),
                i,
              );
            }),
            stepLabels(),
          );
      }
      case 'vertical': {
        return h.div
          .class(cx(s.vertical))
          .attrs({ 'data-progress-style': style })
          .children(
            h.span.class(cx(s.verticalLine)).attrs({ 'aria-hidden': 'true' }),
            h.span
              .class(cx(s.verticalProgress))
              .style({ height: `${(steps.length > 1 ? index / (steps.length - 1) : 1) * 100}%` })
              .attrs({ 'aria-hidden': 'true' }),
            h.ol.class(cx(s.verticalList)).children(
              steps.map((step, i) => {
                const st = stepState(i);
                const item = h.li
                  .key(step.id)
                  .attrs(selectProps(i))
                  .class(cx(s.verticalItem))
                  .children(
                    h.span
                      .class(cx(s.verticalDot, stateStyle(st, s.verticalDone, s.verticalActive)))
                      .attrs({ 'aria-hidden': 'true' }),
                    h.span
                      .class(cx(st === 'current' ? s.labelCurrent : s.label))
                      .children(step.label),
                  );
                return handlers.onSelect
                  ? item
                      .attrs({ role: 'button', tabindex: i <= state.furthest ? '0' : '-1' })
                      .on('click', () => handlers.onSelect?.(i))
                  : item;
              }),
            ),
          );
      }
    }
  })();
  return h.div
    .attrs({
      'data-testid': 'onboarding-progress',
      'data-label-mode': labels,
      role: 'group',
      'aria-label': options.progressLabel ?? `Step ${index + 1} of ${steps.length}`,
    })
    .children(h.p.class(cx(s.label)).children(`Step ${index + 1} of ${steps.length}`), marker);
}
