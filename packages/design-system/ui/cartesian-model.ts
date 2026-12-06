import { dailyTraffic } from '@repo/design-system/ui/bar-chart-data';
import { cartesianNames } from '@repo/design-system/ui/cartesian-variants';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const Series = Schema.Literals(['desktop', 'mobile']);
export type ChartSeries = typeof Series.Type;
export const chartSeries = ['desktop', 'mobile'] as const;
export const chartTotals = {
  desktop: dailyTraffic.reduce((s, v) => s + v.desktop, 0),
  mobile: dailyTraffic.reduce((s, v) => s + v.mobile, 0),
};
const Size = { width: Schema.Number, height: Schema.Number };
const Point = { x: Schema.Number, y: Schema.Number };
const ChartModel = Schema.Struct({
  ...Size,
  ...Point,
  range: Schema.Number,
  open: Schema.Boolean,
  widths: Schema.Record(Schema.String, Schema.Number),
  elapsed: Schema.Number,
  series: Series,
  hover: Schema.Int,
  /** The drawn tooltip's measured size; 0 until it is measured. */
  tip: Schema.Struct(Size),
});
export type ChartModel = typeof ChartModel.Type;
export const chartMessages = {
  Resize: { ...Size, widths: Schema.optional(Schema.Record(Schema.String, Schema.Number)) },
  Range: { range: Schema.Number },
  OpenRange: { open: Schema.Boolean },
  Frame: { elapsed: Schema.Number },
  Series: { series: Series },
  Pointer: Point,
  Hover: { index: Schema.Int, ...Point },
  TipSize: Size,
};
export const ChartMessage = UiSchema.TaggedEnum(chartMessages);
export const chartSpec = {
  name: 'DesignSystemCartesianChart',
  props: Schema.Struct({ name: Schema.Literals(cartesianNames) }),
  message: ChartMessage,
  model: ChartModel,
};
