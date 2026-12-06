import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { Icon } from '@repo/design-system/ui/native/icon';
import {
  chartPath,
  chartSurface,
  chartText,
} from '@repo/design-system/ui/native/internal/chart-svg';
import {
  chartTouchSurface,
  locateChartTouch,
} from '@repo/design-system/ui/native/internal/chart-touch';
import { studioKit } from '@repo/design-system/ui/native/styles/studio-kit';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import {
  paymentsProps,
  PaymentsEvents,
  PaymentsMessage,
  paymentsSpec,
  formatMoney,
  rangeOf,
} from '@repo/design-system/ui/studio-charts-options';
import type { StudioPaymentsChartOptions } from '@repo/design-system/ui/studio-charts-options';
import {
  PAYMENTS_VIEW,
  paymentsPins,
  paymentsScene,
  paymentsState,
  segmentAt,
} from '@repo/design-system/ui/studio-charts-scene';
import type { PaymentsScene } from '@repo/design-system/ui/studio-charts-scene';
import { CreditCard } from 'lucide';

const tabular = { fontVariant: ['tabular-nums'] } as const;
type Theme = ThemedH<never>['reads']['theme'];

function surface(scene: PaymentsScene, t: Theme) {
  return chartSurface
    .style({ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 })
    .prop('minX', -scene.left)
    .prop('minY', -scene.top)
    .prop('vbWidth', scene.width)
    .prop('vbHeight', scene.height)
    .prop('bbWidth', '100%')
    .prop('bbHeight', '100%')
    .children(
      scene.ticks.map((tick, i) =>
        chartPath
          .key(`grid-${i}`)
          .prop('d', `M0 ${tick.y}H${scene.innerWidth}`)
          .prop('fill', 'none')
          .prop('stroke', i === 4 ? t.lineStrong : t.line)
          .prop('strokeOpacity', i === 4 ? 0.5 : 1)
          .prop('strokeWidth', 1)
          .prop('strokeDasharray', i === 4 ? [] : [3, 3]),
      ),
      scene.ticks.map((tick, i) =>
        chartText(-5, tick.y + 3, tick.label, t.fgMuted, 'end', 10).key(`tick-${i}`),
      ),
      scene.segments.flatMap((seg) => [
        seg.fillD
          ? chartPath
              .key(`fill-${seg.key}`)
              .prop('d', seg.fillD)
              .prop('fill', seg.color)
              .prop('fillOpacity', seg.dim ? 0.06 : 0.2)
          : null,
        seg.dotsD
          ? chartPath
              .key(`dots-${seg.key}`)
              .prop('d', seg.dotsD)
              .prop('fill', 'none')
              .prop('stroke', seg.color)
              .prop('strokeOpacity', seg.dim ? 0.3 : 1)
              .prop('strokeWidth', 2.4)
              .prop('strokeDasharray', [2.4, 1.6])
          : null,
      ]),
    );
}

const Control = Native.component({ ...paymentsSpec, reads: nativeThemeReads }).make({
  init: paymentsState.init,
  update: {
    ...paymentsState.update,
    Touched: ($, m) => $.run(locateChartTouch.make({ x: m.x, y: m.y })),
    Located: ($, m) => {
      const range = rangeOf($.props.ranges, $.model.range);
      const seg =
        range &&
        segmentAt(
          paymentsScene({ range, methods: $.props.methods, litMethod: -1, litBranch: -1 }),
          m.x * PAYMENTS_VIEW.width - PAYMENTS_VIEW.left,
          m.y * PAYMENTS_VIEW.height - PAYMENTS_VIEW.top,
        );
      if (!seg) {
        return $.evolve({ hoverMethod: -1, hoverBranch: -1 });
      }
      const pins = paymentsPins($.model, seg.method, seg.branch);
      return $.evolve({ ...pins, hoverMethod: seg.method, hoverBranch: seg.branch }).emit(
        PaymentsEvents.SelectionChanged({ method: pins.pinMethod, branch: pins.pinBranch }),
      );
    },
  },
  view: (h, model) => {
    const { title, methods, ranges, className } = h.props;
    const t = h.reads.theme;
    const s = studioKit(t);
    const range = rangeOf(ranges, model.range);
    if (!range) {
      return h.view.prop('className', className).style(s.stack.view);
    }
    const litMethod = model.hoverMethod >= 0 ? model.hoverMethod : model.pinMethod;
    const litBranch = model.hoverBranch >= 0 ? model.hoverBranch : model.pinBranch;
    const scene = paymentsScene({ range, methods, litMethod, litBranch });
    const tip = scene.segments.find(
      (seg) => seg.method === model.hoverMethod && seg.branch === model.hoverBranch,
    );
    const up = range.change >= 0;
    const unit = (offsetX: number, offsetY: number) => ({
      x: (offsetX / Math.max(1, model.width)) * PAYMENTS_VIEW.width - PAYMENTS_VIEW.left,
      y: (offsetY / Math.max(1, model.height)) * PAYMENTS_VIEW.height - PAYMENTS_VIEW.top,
    });
    return h.view
      .prop('className', className)
      .style(s.stack.view)
      .children(
        h.view
          .key('head')
          .style(s.card.view)
          .children(
            h.view
              .style(s.titleRow.view)
              .children(
                h.view
                  .style(s.titleLeft.view)
                  .children(
                    h.text.style(s.title.text).children(title),
                    Icon(h, { icon: CreditCard, size: 14, color: t.fgMuted }),
                  ),
                h.text.style(s.caption.text).children(range.caption),
              ),
            h.view.style(s.figures.view).children(
              h.text.style({ ...s.total.text, ...tabular }).children(formatMoney(scene.total)),
              h.text
                .style({
                  ...s.delta.text,
                  ...tabular,
                  ...(up ? s.deltaUp.text : s.deltaDown.text),
                })
                .children(`${up ? '↑' : '↓'} ${Math.abs(range.change)}%`),
            ),
            h.text.style(s.caption.text).children(range.context),
          ),
        h.view
          .key('chart')
          .style(s.card.view)
          .children(
            h.view.style(s.legendInline.view).children(
              methods.map((method, i) =>
                Pressable(h, { onPress: PaymentsMessage.Pinned({ method: i, branch: -1 }) })
                  .key(`method-${i}`)
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'button')
                  .prop('accessibilityLabel', method.label)
                  .prop('accessibilityState', { selected: model.pinMethod === i })
                  .style({
                    ...s.legendRow.view,
                    ...(litMethod >= 0 && litMethod !== i && s.dim.view),
                  })
                  .children(
                    h.view.style({ ...s.swatch.view, backgroundColor: method.color }),
                    h.text.style(s.legendLabel.text).children(method.label),
                  ),
              ),
            ),
            h.view
              .style({ ...s.plot.view, aspectRatio: PAYMENTS_VIEW.width / PAYMENTS_VIEW.height })
              .on('layout', ({ layout }) =>
                PaymentsMessage.Resized({ width: layout.width, height: layout.height }),
              )
              .children(
                surface(scene, t),
                tip
                  ? h.view
                      .key('tooltip')
                      .style({
                        ...s.tooltip.view,
                        ...(tip.x > scene.innerWidth / 2
                          ? s.tooltipLeft.view
                          : s.tooltipRight.view),
                      })
                      .children(
                        h.text.style(s.tooltipTitle.text).children(tip.title),
                        h.text
                          .style({ ...s.tooltipValue.text, ...tabular })
                          .children(formatMoney(tip.amount)),
                      )
                  : null,
                h.view
                  .key('touch')
                  .ref(chartTouchSurface)
                  .style(s.fill.view)
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'image')
                  .prop('accessibilityLabel', `${title} by branch and method`)
                  .prop(
                    'accessibilityHint',
                    'Press a bar to inspect it. The legend and branch names keep one lit.',
                  )
                  .on('press', ({ x, y }) => PaymentsMessage.Touched({ x, y }))
                  .on('pointerMove', ({ offsetX, offsetY }) => {
                    const point = unit(offsetX, offsetY);
                    const seg = segmentAt(scene, point.x, point.y);
                    return PaymentsMessage.Hovered({
                      method: seg?.method ?? -1,
                      branch: seg?.branch ?? -1,
                    });
                  })
                  .on('pointerLeave', PaymentsMessage.Hovered({ method: -1, branch: -1 })),
              ),
            h.view.style(s.branchRow.view).children(
              range.branches.map((branch, i) =>
                Pressable(h, { onPress: PaymentsMessage.Pinned({ method: -1, branch: i }) })
                  .key(`branch-${model.range}-${i}`)
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'button')
                  .prop('accessibilityLabel', branch.label)
                  .prop('accessibilityState', { selected: model.pinBranch === i })
                  .style(s.branch.view)
                  .children(
                    h.text
                      .prop('numberOfLines', 1)
                      .style({
                        ...s.branchLabel.text,
                        ...(litBranch === i && s.branchLabelActive.text),
                      })
                      .children(branch.label),
                  ),
              ),
            ),
          ),
        h.view
          .key('ranges')
          .style(s.rangeGroup.view)
          .children(
            ranges.map((item) =>
              Pressable(h, {
                onPress: PaymentsMessage.Picked({ range: item.value }),
                props: { pressedStyle: { opacity: 0.8 } },
              })
                .key(item.value)
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop('accessibilityLabel', item.label)
                .prop('accessibilityState', { selected: item.value === model.range })
                .style({
                  ...s.rangeButton.view,
                  ...(item.value === model.range && s.rangeButtonActive.view),
                })
                .children(
                  h.text
                    .style({
                      ...s.rangeLabel.text,
                      ...(item.value === model.range && s.rangeLabelActive.text),
                    })
                    .children(item.label),
                ),
            ),
          ),
      );
  },
});

/**
 * Payments by branch and method as stacked dot-matrix bars: a header with the
 * total and its change, a legend, the plot, branch names and a range switch.
 * Press a bar to inspect it and keep it lit; the legend and the branch names
 * keep a method or a branch lit.
 */
export function StudioPaymentsChart<M = never>(
  h: ThemedH<M>,
  options: StudioPaymentsChartOptions<M>,
) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: paymentsProps(options),
    onEmit: {
      RangeChanged: ({ range }) => options.onRangeChange?.(range),
      SelectionChanged: ({ method, branch }) => options.onSelectionChange?.({ method, branch }),
    },
  });
}
