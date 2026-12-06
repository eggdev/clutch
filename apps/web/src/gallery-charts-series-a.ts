import {
  areaValueLabelsData,
  brushDemoData,
  brushInitialRange,
  dataChangeButtons,
  dataChangeDatasets,
  lineBackdropDatasets,
  lineBackgroundData,
  lineBandDatasets,
  lineBollingerDatasets,
  lineDashTailData,
  overlayPalette,
} from '@repo/design-system/ui/advanced-line-overlay-demos';
import type { DataChangeKey } from '@repo/design-system/ui/advanced-line-overlay-demos';
import { advancedLineOverlay as styles } from '@repo/design-system/ui/styles/advanced-line-overlay';
import {
  AdvancedLineOverlayBrush,
  AdvancedLineOverlayChart,
  AdvancedLineOverlayLoading,
} from '@repo/design-system/ui/web/advanced-line-overlay';
import { Button } from '@repo/design-system/ui/web/button';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

const DataChangeMessage = UiSchema.TaggedEnum({
  Selected: { key: Schema.Literals(['base', 'shuffle', 'rescale', 'longer']) },
});

const initialKey: DataChangeKey = 'base';

const DataChangeDemo = Html.component({
  name: 'GalleryDataChangeOverlay',
  props: Schema.Struct({
    kind: Schema.Literals(['area', 'line']),
    title: Schema.String,
    dashFromIndex: Schema.optional(Schema.Number),
  }),
  model: Schema.Struct({ key: Schema.Literals(['base', 'shuffle', 'rescale', 'longer']) }),
  message: DataChangeMessage,
}).make({
  init: () => ({ key: initialKey }),
  update: { Selected: ($, { key }) => $.evolve({ key }) },
  view: (h, model) =>
    h.div.class(stylex.props(styles.stack).className).children(
      h.div.class(stylex.props(styles.toolbar).className).children(
        dataChangeButtons.map(([id, label]) =>
          Button(h, {
            size: 'sm',
            variant: model.key === id ? 'primary' : 'secondary',
            label,
            onPress: DataChangeMessage.Selected({ key: id }),
          }).key(id),
        ),
      ),
      AdvancedLineOverlayChart(h, {
        kind: h.props.kind,
        title: h.props.title,
        data: dataChangeDatasets[model.key],
        series: [
          {
            key: 'value',
            color: overlayPalette.primary,
            ...(h.props.dashFromIndex === undefined
              ? {}
              : { dashFromIndex: h.props.dashFromIndex }),
          },
        ],
      }),
    ),
});

const CycleMessage = UiSchema.TaggedEnum({ Next: {} });

const BackdropDemo = Html.component({
  name: 'GalleryLineBackdropDemo',
  model: Schema.Struct({ dataset: Schema.Number }),
  message: CycleMessage,
}).make({
  init: () => ({ dataset: 0 }),
  update: {
    Next: ($) => $.evolve({ dataset: ($.model.dataset + 1) % lineBackdropDatasets.length }),
  },
  view: (h, model) => {
    const data = lineBackdropDatasets[model.dataset] ?? lineBackdropDatasets[0];
    return h.div.class(stylex.props(styles.stack).className).children(
      AdvancedLineOverlayChart(h, {
        kind: 'line',
        title: 'Line chart with radial backdrop above',
        data,
        series: [{ key: 'value', color: overlayPalette.primary }],
        backdrop: {
          dataKey: 'value',
          side: 'above',
          style: 'radial',
          color: overlayPalette.primary,
          opacity: 0.32,
        },
      }),
      h.div.class(stylex.props(styles.toolbar).className).children(
        Button(h, {
          size: 'sm',
          variant: 'secondary',
          label: 'Change data',
          onPress: CycleMessage.Next(),
        }),
      ),
      AdvancedLineOverlayChart(h, {
        kind: 'line',
        title: 'Line chart with tinted backdrop below',
        data,
        series: [{ key: 'value', color: overlayPalette.primary }],
        backdrop: {
          dataKey: 'value',
          side: 'below',
          style: 'tint',
          color: overlayPalette.secondary,
          opacity: 0.25,
        },
      }),
    );
  },
});

const BandDemo = Html.component({
  name: 'GalleryLineBandDemo',
  model: Schema.Struct({ dataset: Schema.Number }),
  message: CycleMessage,
}).make({
  init: () => ({ dataset: 0 }),
  update: { Next: ($) => $.evolve({ dataset: ($.model.dataset + 1) % lineBandDatasets.length }) },
  view: (h, model) =>
    h.div.class(stylex.props(styles.stack).className).children(
      AdvancedLineOverlayChart(h, {
        kind: 'line',
        title: 'Line chart with confidence band',
        data: lineBandDatasets[model.dataset] ?? lineBandDatasets[0],
        series: [{ key: 'value', color: overlayPalette.primary }],
        band: {
          upperKey: 'upper',
          lowerKey: 'lower',
          label: 'Range',
          color: overlayPalette.primary,
          fillType: 'gradient',
          fillOpacity: 0.3,
          fadeEdges: 'right',
          upperDash: [4, 3],
        },
      }),
      h.div.class(stylex.props(styles.toolbar).className).children(
        Button(h, {
          size: 'sm',
          variant: 'secondary',
          label: 'Change data',
          onPress: CycleMessage.Next(),
        }),
      ),
    ),
});

const BollingerDemo = Html.component({
  name: 'GalleryLineBollingerDemo',
  model: Schema.Struct({ dataset: Schema.Number }),
  message: CycleMessage,
}).make({
  init: () => ({ dataset: 0 }),
  update: {
    Next: ($) => $.evolve({ dataset: ($.model.dataset + 1) % lineBollingerDatasets.length }),
  },
  view: (h, model) =>
    h.div.class(stylex.props(styles.stack).className).children(
      AdvancedLineOverlayChart(h, {
        kind: 'line',
        title: 'Price with Bollinger bands',
        data: lineBollingerDatasets[model.dataset] ?? lineBollingerDatasets[0],
        series: [
          { key: 'priceSma', label: 'SMA', color: overlayPalette.secondary, strokeWidth: 1.5 },
          { key: 'price', label: 'Price', color: overlayPalette.primary },
        ],
        band: {
          upperKey: 'priceUpper',
          lowerKey: 'priceLower',
          label: 'Bollinger',
          color: overlayPalette.primary,
          fillOpacity: 0.18,
        },
      }),
      h.div.class(stylex.props(styles.toolbar).className).children(
        Button(h, {
          size: 'sm',
          variant: 'secondary',
          label: 'Change data',
          onPress: CycleMessage.Next(),
        }),
      ),
    ),
});

export function galleryChartsSeriesA<M>(h: Html.H<M>) {
  return {
    'charts-area-data-change': () =>
      DataChangeDemo(h, {
        key: 'charts-area-data-change',
        props: { kind: 'area', title: 'Area chart data change' },
      }),
    'charts-area-loading': () =>
      h.div.class(stylex.props(styles.stack).className).children(
        AdvancedLineOverlayLoading(h, {
          key: 'charts-area-loading-pulse',
          loadingStyle: 'pulse',
          label: 'Loading',
        }),
        AdvancedLineOverlayLoading(h, {
          key: 'charts-area-loading-sweep',
          loadingStyle: 'sweep',
          label: 'Fetching',
        }),
      ),
    'charts-area-value-labels': () =>
      h.div.class(stylex.props(styles.stack).className).children(
        AdvancedLineOverlayChart(h, {
          kind: 'area',
          title: 'Visitors and signups with value labels',
          aspectRatio: '3 / 1',
          data: areaValueLabelsData,
          series: [
            { key: 'visitors', color: overlayPalette.primary, showValue: true },
            {
              key: 'signups',
              color: overlayPalette.secondary,
              showValue: true,
              valueLabelMaxCount: 4,
            },
          ],
        }),
        AdvancedLineOverlayChart(h, {
          kind: 'area',
          title: 'Visitors with faded compact value labels',
          aspectRatio: '3 / 1',
          showYAxis: false,
          data: areaValueLabelsData,
          series: [
            {
              key: 'visitors',
              color: overlayPalette.primary,
              fadeEdges: true,
              showValue: true,
              fadeValueLabels: true,
              valueLabelMinCount: 6,
              valueLabelFormat: 'compact',
            },
          ],
        }),
      ),
    'charts-brush': () =>
      h.div.class(stylex.props(styles.stack).className).children(
        AdvancedLineOverlayBrush(h, {
          title: 'Brushed time series',
          data: brushDemoData,
          series: [{ key: 'value', color: overlayPalette.primary }],
          initialStart: brushInitialRange.startIndex,
          initialEnd: brushInitialRange.endIndex,
        }),
        AdvancedLineOverlayChart(h, {
          kind: 'area',
          title: 'Diagonal pattern brush strip',
          aspectRatio: '5 / 1',
          showGrid: false,
          showXAxis: false,
          showYAxis: false,
          interactive: false,
          data: brushDemoData,
          series: [{ key: 'value', color: overlayPalette.primary }],
          brush: {
            startIndex: brushInitialRange.startIndex,
            endIndex: brushInitialRange.endIndex,
            pattern: 'diagonal',
            color: overlayPalette.primary,
            opacity: 0.35,
          },
        }),
      ),
    'charts-line-backdrop': () => BackdropDemo(h, { key: 'charts-line-backdrop' }),
    'charts-line-background': () =>
      h.div.class(stylex.props(styles.stack).className).children(
        AdvancedLineOverlayChart(h, {
          kind: 'line',
          title: 'Revenue with grid background',
          aspectRatio: '3 / 1',
          showGrid: false,
          showYAxis: false,
          data: lineBackgroundData,
          series: [{ key: 'revenue', color: overlayPalette.primary }],
          background: { pattern: 'grid', fadeVertical: true, opacity: 0.5, scale: 1 },
        }),
        AdvancedLineOverlayChart(h, {
          kind: 'line',
          title: 'Revenue with dotted background',
          aspectRatio: '3 / 1',
          showGrid: false,
          showYAxis: false,
          data: lineBackgroundData,
          series: [{ key: 'revenue', color: overlayPalette.secondary }],
          background: { pattern: 'dots', fadeVertical: false, opacity: 0.8, scale: 1.5 },
        }),
      ),
    'charts-line-band': () => BandDemo(h, { key: 'charts-line-band' }),
    'charts-line-bollinger': () => BollingerDemo(h, { key: 'charts-line-bollinger' }),
    'charts-line-dash-data-change': () =>
      DataChangeDemo(h, {
        key: 'charts-line-dash-data-change',
        props: { kind: 'line', title: 'Dashed tail line data change', dashFromIndex: 16 },
      }),
    'charts-line-dash-tail': () =>
      h.div.class(stylex.props(styles.stack).className).children(
        AdvancedLineOverlayChart(h, {
          kind: 'line',
          title: 'Revenue and cost with dashed tails',
          aspectRatio: '3 / 1',
          data: lineDashTailData,
          series: [
            { key: 'revenue', color: overlayPalette.primary, dashFromIndex: 18 },
            {
              key: 'cost',
              color: overlayPalette.secondary,
              dashFromIndex: 14,
              dashArray: [2, 6],
              strokeGradient: [overlayPalette.secondary, overlayPalette.tertiary],
            },
          ],
        }),
        AdvancedLineOverlayChart(h, {
          kind: 'area',
          title: 'Revenue area with dashed tail',
          aspectRatio: '3 / 1',
          showYAxis: false,
          data: lineDashTailData,
          series: [{ key: 'revenue', color: overlayPalette.primary, dashFromIndex: 16 }],
        }),
      ),
    'charts-line-data-change': () =>
      DataChangeDemo(h, {
        key: 'charts-line-data-change',
        props: { kind: 'line', title: 'Line chart data change' },
      }),
  };
}
