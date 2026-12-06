import { Animation } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { groupedInteger } from '@repo/design-system/ui/advanced-cartesian/format';
import type {
  ChartChromeCardOptions,
  ChartLegendItem,
} from '@repo/design-system/ui/chart-chrome-options';
import {
  ChartChromeMessage,
  chartChromeBehavior,
  chartChromeSpec,
  cursorCells,
  hoverLegendItems,
  idleMiniState,
  legendHoverChart,
  progressLegendItems,
} from '@repo/design-system/ui/chart-chrome-options';
import {
  cursorPanelAt,
  legendShare,
  miniChartScene,
} from '@repo/design-system/ui/chart-chrome-scene';
import { MiniChart } from '@repo/design-system/ui/native/internal/mini-chart';
import { chartsChrome } from '@repo/design-system/ui/native/styles/charts-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

type Msg = typeof ChartChromeMessage.Type;
type H = ThemedH<Msg>;

const fade = Animation.timing({ duration: 120 });
const dim = 0.4;

type ChromeLegendOptions = {
  readonly items: ReadonlyArray<ChartLegendItem>;
  readonly label: string;
  readonly title?: string;
  readonly hovered: number;
  readonly onHover: (index: number) => Msg;
  readonly showProgress?: boolean;
  readonly showPercentage?: boolean;
};

function progress(h: H, item: ChartLegendItem) {
  const s = chartsChrome(h.reads.theme);
  const share = legendShare(item);
  return h.view
    .key('progress')
    .style(s.progressTrack.view)
    .prop('accessible', true)
    .prop('accessibilityRole', 'progressbar')
    .prop('accessibilityLabel', `${item.label} progress`)
    .prop('accessibilityValue', {
      min: 0,
      max: item.maxValue ?? 0,
      now: item.value,
      text: `${Math.round(share)}%`,
    })
    .children(
      h.view.style({ ...s.progressFill.view, width: `${share}%`, backgroundColor: item.color }),
    );
}

/** The rows of a legend: pressing one dims the others and pressing it again clears; a bar can show how far each figure reaches. */
function ChromeLegend(h: H, options: ChromeLegendOptions) {
  const s = chartsChrome(h.reads.theme);
  const { hovered, onHover } = options;
  return h.view
    .key(options.label)
    .style(s.chromeLegend.view)
    .children(
      options.title === undefined
        ? null
        : h.text.key('title').style(s.chromeTitle.text).children(options.title),
      options.items.map((item, index) => {
        const share = Math.round(legendShare(item));
        const figure = options.showPercentage && item.maxValue ? `, ${share}%` : '';
        return h.view
          .key(item.label)
          .style({
            ...s.chromeItem.view,
            ...(hovered === index ? s.legendHovered.view : {}),
            ...(hovered >= 0 && hovered !== index ? { opacity: dim } : {}),
          })
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', `${item.label}: ${groupedInteger(item.value)}${figure}`)
          .prop('accessibilityState', { selected: hovered === index })
          .on('press', () => onHover(hovered === index ? -1 : index))
          .on('pointerEnter', () => onHover(index))
          .on('pointerLeave', () => onHover(-1))
          .children(
            h.view
              .key('row')
              .style(s.chromeRow.view)
              .children(
                h.view.style({ ...s.chromeMarker.view, backgroundColor: item.color }),
                h.text.style(s.chromeLabel.text).children(item.label),
                h.text.style(s.chromeValue.text).children(groupedInteger(item.value)),
                options.showPercentage && item.maxValue
                  ? h.text.style(s.chromePercent.text).children(`${share}%`)
                  : null,
              ),
            options.showProgress && item.maxValue ? progress(h, item) : null,
          );
      }),
    );
}

type Model = ReturnType<typeof chartChromeBehavior.init>;

function cursorCard(h: H, model: Model) {
  const s = chartsChrome(h.reads.theme);
  const cell = cursorCells[model.index] ?? cursorCells[0];
  const place = cursorPanelAt(model, model);
  const reduced = h.reads.theme.reducedMotion === true;
  return h.view
    .style(s.cursorBox.view)
    .on('layout', ({ layout }) =>
      ChartChromeMessage.Boxed({ left: 0, top: 0, width: layout.width, height: layout.height }),
    )
    .on('pointerMove', ({ offsetX, offsetY }) =>
      ChartChromeMessage.Moved({ x: offsetX, y: offsetY }),
    )
    .on('pointerLeave', () => ChartChromeMessage.Left())
    .children(
      h.view
        .key('cells')
        .style(s.cursorRow.view)
        .children(
          cursorCells.map((item, index) =>
            h.view
              .key(item.name)
              .style({
                ...s.cursorCell.view,
                ...(index === cursorCells.length - 1 ? s.cursorCellLast.view : {}),
              })
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', `${item.name}: ${groupedInteger(item.visits)} visits`)
              .prop('accessibilityState', { selected: model.visible && model.index === index })
              .on('press', () => ChartChromeMessage.Toggled({ index }))
              .on('pointerEnter', () => ChartChromeMessage.Entered({ index }))
              .children(h.text.style(s.cursorCell.text).children(item.name)),
          ),
        ),
      h.view
        .key('panel')
        .style({ ...s.cursorPanel.view, left: place.left, top: place.top })
        .prop('pointerEvents', 'none')
        .prop('accessibilityElementsHidden', true)
        .prop('importantForAccessibility', 'no-hide-descendants')
        .pipe(
          Animation.style({ opacity: model.visible ? 1 : 0 }, reduced ? Animation.immediate : fade),
        )
        .children(
          h.text
            .key('name')
            .style(s.cursorTitle.text)
            .children(cell?.name ?? ''),
          h.text
            .key('visits')
            .style(s.cursorText.text)
            .children(`${groupedInteger(cell?.visits ?? 0)} visits`),
        ),
    );
}

function hoverCard(h: H, model: Model) {
  const s = chartsChrome(h.reads.theme);
  const series = legendHoverChart.series[model.hovered];
  const scene = miniChartScene(legendHoverChart, { ...idleMiniState, active: series?.key ?? '' });
  return h.view.style(s.root.view).children(
    MiniChart(h, { scene }),
    h.view
      .key('legends')
      .style(s.chromeColumns.view)
      .children(
        ChromeLegend(h, {
          items: hoverLegendItems,
          label: 'Chart legend',
          hovered: model.hovered,
          onHover: (index) => ChartChromeMessage.Hovered({ index }),
        }),
        ChromeLegend(h, {
          items: hoverLegendItems,
          label: 'Uncontrolled legend',
          hovered: model.local,
          onHover: (index) => ChartChromeMessage.Localized({ index }),
        }),
      ),
  );
}

function progressCard(h: H, model: Model) {
  const s = chartsChrome(h.reads.theme);
  return h.view.style(s.chromeStack.view).children(
    ChromeLegend(h, {
      items: progressLegendItems,
      label: 'Uncontrolled legend',
      title: 'Uncontrolled legend',
      hovered: model.local,
      showPercentage: true,
      showProgress: true,
      onHover: (index) => ChartChromeMessage.Localized({ index }),
    }),
    ChromeLegend(h, {
      items: progressLegendItems,
      label: 'Chart legend',
      title: 'Chart legend',
      hovered: model.hovered,
      showProgress: true,
      onHover: (index) => ChartChromeMessage.Hovered({ index }),
    }),
  );
}

const views = {
  'charts-cursor-tooltip': cursorCard,
  'charts-legend-hover': hoverCard,
  'charts-legend-progress': progressCard,
};

const Card = Native.component({ ...chartChromeSpec, reads: nativeThemeReads }).make({
  ...chartChromeBehavior,
  view: (h, model) => views[h.props.name](h, model),
});

/**
 * The chart chrome demos: a tooltip that follows the pointer over a grid and sits on a touched cell,
 * and the hover and progress legends, whose pressed rows dim the others.
 */
export function ChartChromeCard<M>(h: ThemedH<M>, options: ChartChromeCardOptions) {
  return Card(h, { key: options.name, props: { name: options.name } });
}
