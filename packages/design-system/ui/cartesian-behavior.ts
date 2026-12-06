import { cartesianScene } from '@repo/design-system/ui/cartesian-chart';
import type { CartesianScene } from '@repo/design-system/ui/cartesian-chart';
import { ChartMessage } from '@repo/design-system/ui/cartesian-model';
import type { ChartModel, ChartSeries } from '@repo/design-system/ui/cartesian-model';
import type { CartesianName } from '@repo/design-system/ui/cartesian-variants';
import { chartFrames } from '@repo/design-system/ui/chart-motion';

export function chartInspect(scene: CartesianScene, x: number, y: number) {
  const { left, top } = scene.config;
  let index = Math.ceil((x - left) / scene.band) - 1;
  if (scene.line) {
    index = Math.round((x - left) / scene.band);
  } else if (scene.horizontal) {
    index = Math.ceil((y - top) / scene.band) - 1;
  }
  const outside = x < left || x > left + scene.w || y < top || y > top + scene.h;
  return ChartMessage.Hover({ index: outside ? -1 : Math.max(0, index), x, y });
}
export function chartKey(scene: CartesianScene, direction: number) {
  const index = Math.max(0, Math.min(scene.rows.length - 1, scene.hover + direction));
  const category = (index + (scene.line ? 0 : 0.5)) * scene.band;
  return ChartMessage.Hover({
    index,
    x: scene.config.left + (scene.horizontal ? scene.w / 2 : category),
    y: scene.config.top + (scene.horizontal ? category : scene.h / 2),
  });
}
export const clearChart = () => ChartMessage.Hover({ index: -1, x: 0, y: 0 });

export function chartCursor(scene: CartesianScene) {
  if (!scene.config.cursor || !scene.focus) {
    return;
  }
  return {
    x: scene.config.left + scene.hover * scene.band,
    y: scene.config.top + 0.5,
    width: scene.line ? 1 : scene.band,
    height: Math.max(0, scene.h - 1),
  };
}
export function chartTooltip(scene: CartesianScene) {
  const row = scene.focus;
  if (!row) {
    return;
  }
  const category = (scene.hover + (scene.line ? 0 : 0.5)) * scene.band;
  const x = scene.horizontal ? scene.pointer.x : scene.config.left + category;
  const y = scene.horizontal ? scene.config.top + category : scene.pointer.y;
  // Recharts flips the tooltip by its measured box; estimate until measured.
  const width = scene.tip.width || (scene.config.tooltipWidth ?? 110);
  const height =
    scene.tip.height || 24 + 16 * (row.values.length + Number(!scene.config.hideHeading));
  return {
    row,
    heading: scene.config.hideHeading ? undefined : (scene.config.heading ?? row.category),
    right: x + 10 + width > scene.config.left + scene.w,
    bottom: y + 10 + height > scene.config.top + scene.h,
    x,
    y,
  };
}

const isTrace = (name: CartesianName) =>
  name.startsWith('chart-line') || name.startsWith('chart-area');

export const chartBehavior = {
  init: ({ props }: { props: { name: CartesianName } }): ChartModel => ({
    range: 90,
    open: false,
    widths: {},
    width: 910,
    height: props.name.endsWith('-interactive') ? 250 : 512,
    x: 0,
    y: 0,
    series: 'desktop',
    elapsed: 0,
    hover: -1,
    tip: { width: 0, height: 0 },
  }),
  update: {
    Range: ({ model }: { model: ChartModel }, { range }: { range: number }) => ({
      ...model,
      range,
      open: false,
      hover: -1,
      elapsed: 0,
    }),
    OpenRange: ({ model }: { model: ChartModel }, { open }: { open: boolean }) => ({
      ...model,
      open,
    }),
    Resize: (
      { model }: { model: ChartModel },
      {
        width,
        height,
        widths,
      }: { width: number; height: number; widths?: Readonly<Record<string, number>> | undefined },
    ) => ({
      ...model,
      widths: widths ?? model.widths,
      width: Math.round(width),
      height: Math.round(height),
    }),
    Frame: ({ model }: { model: ChartModel }, { elapsed }: { elapsed: number }) => ({
      ...model,
      elapsed,
    }),
    Series: ({ model }: { model: ChartModel }, { series }: { series: ChartSeries }) => ({
      ...model,
      series,
      elapsed: series === model.series ? model.elapsed : 0,
      hover: -1,
    }),
    Pointer: (
      { model, props }: { model: ChartModel; props: { name: CartesianName } },
      { x, y }: { x: number; y: number },
    ) => {
      const hit = chartInspect(cartesianScene(props.name, model), x, y);
      return { ...model, hover: hit.index, x, y };
    },
    TipSize: (
      { model }: { model: ChartModel },
      { width, height }: { width: number; height: number },
    ) =>
      model.tip.width === width && model.tip.height === height
        ? model
        : { ...model, tip: { width, height } },
    Hover: (
      { model }: { model: ChartModel },
      { index, x, y }: { index: number; x: number; y: number },
    ) => ({ ...model, hover: index, x, y }),
  },
  subscriptions: ({ model, props }: { model: ChartModel; props: { name: CartesianName } }) => [
    model.elapsed < (isTrace(props.name) ? 1500 : 400) &&
      chartFrames((elapsed) => ChartMessage.Frame({ elapsed })),
  ],
};
