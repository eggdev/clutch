import type { MiniScene, MiniTooltip } from '@repo/design-system/ui/chart-chrome-options';
import { showcaseCells } from '@repo/design-system/ui/shadcn-chart-showcase-cells';
import type {
  ShadcnChartShowcaseOptions,
  ShowcaseCell,
  ShowcaseModel,
} from '@repo/design-system/ui/shadcn-chart-showcase-options';
import {
  ShadcnShowcaseMessage,
  shadcnShowcaseBehavior,
  shadcnShowcaseSpec,
} from '@repo/design-system/ui/shadcn-chart-showcase-options';
import {
  cellScene,
  cellTooltip,
  legendRows,
  tooltipAnchor,
} from '@repo/design-system/ui/shadcn-chart-showcase-scene';
import { chartsChrome as styles } from '@repo/design-system/ui/styles/charts-chrome';
import { chromeMotion as motion } from '@repo/design-system/ui/web/internal/charts-chrome.stylex';
import { LegendGlyph, MiniChart } from '@repo/design-system/ui/web/internal/mini-chart';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

type Msg = typeof ShadcnShowcaseMessage.Type;
type H = Html.H<Msg>;
type Tip = MiniTooltip & { readonly compact: boolean; readonly separator: string };

type Style = false | null | undefined | stylex.StyleXStyles;
const cx = (...styleList: ReadonlyArray<Style>) => stylex.props(...styleList).className;

/** What a screen reader hears for an inspected row, such as "Jan: Desktop 186, Mobile 80". */
function spoken(tip: Tip) {
  const rows = tip.rows.map((row) => `${row.name} ${row.value}`).join(', ');
  return tip.label === '' ? rows : `${tip.label}: ${rows}`;
}

/** The tooltip over the inspected row: it opens toward the middle of the chart, so it stays inside. */
function tooltip(h: H, scene: MiniScene, index: number, tip: Tip) {
  const anchor = tooltipAnchor(scene, index);
  const side = anchor.right ? { right: `${100 - anchor.left}%` } : { left: `${anchor.left}%` };
  return h.div
    .key('tooltip')
    .class(cx(styles.anchor, motion.fade, motion.shown))
    .attrs({ 'aria-hidden': 'true', 'data-tooltip': '' })
    .style({ top: `${anchor.top}%`, ...side })
    .children(
      h.div.class(cx(styles.panel, tip.compact && styles.panelCompact)).children(
        tip.label === ''
          ? null
          : h.div
              .key('label')
              .class(cx(styles.tipLabel, tip.compact && styles.tipLabelCompact))
              .children(tip.label),
        h.div
          .key('rows')
          .class(cx(styles.tipRows))
          .children(
            tip.rows.map((row) =>
              h.div
                .key(row.key)
                .class(cx(styles.tipRow))
                .children(
                  h.div.class(cx(styles.tipDot)).style({ backgroundColor: row.color }),
                  h.span
                    .class(cx(styles.tipName, tip.separator !== '' && styles.tipNameTight))
                    .children(`${row.name}${tip.separator}`),
                  h.span
                    .class(cx(styles.tipValue, tip.compact && styles.tipValueStrong))
                    .children(row.value),
                ),
            ),
          ),
      ),
    );
}

/** The legend of a cell. An interactive one has a button per series: a click hides it, and hover or focus dims the rest. */
function legend(h: H, cell: ShowcaseCell, model: ShowcaseModel) {
  const rows = legendRows(cell, model);
  const config = cell.legend;
  if (config === undefined || rows.length === 0) {
    return null;
  }
  const interactive = config.interactive === true;
  return h.div
    .key('legend')
    .class(
      cx(
        styles.legend,
        config.align === 'end' && styles.legendEnd,
        config.position === 'right' && styles.legendColumn,
      ),
    )
    .attrs({ role: interactive ? 'group' : 'list', 'aria-label': `${cell.title} legend` })
    .children(
      rows.map((row) => {
        const faded = interactive && model.active !== '' && model.active !== row.key;
        const look = cx(
          styles.legendItem,
          interactive && motion.row,
          interactive && motion.button,
          interactive && model.active === row.key && styles.legendHovered,
          (faded || row.off) && styles.legendOff,
        );
        const content = [
          LegendGlyph(h, row.icon, row.color),
          h.span.class(cx(styles.legendLabel, row.off && styles.legendOffText)).children(row.name),
        ];
        if (!interactive) {
          return h.div
            .key(row.key)
            .class(look)
            .attrs({ role: 'listitem' })
            .children(...content);
        }
        return h.button
          .key(row.key)
          .class(look)
          .attrs({ type: 'button', 'aria-pressed': row.off ? 'false' : 'true' })
          .on('click', ShadcnShowcaseMessage.Toggled({ key: row.key }))
          .on('pointerenter', ShadcnShowcaseMessage.Highlighted({ key: row.key }))
          .on('pointerleave', ShadcnShowcaseMessage.Highlighted({ key: '' }))
          .on('focus', ShadcnShowcaseMessage.Highlighted({ key: row.key }))
          .on('blur', ShadcnShowcaseMessage.Highlighted({ key: '' }))
          .children(...content);
      }),
    );
}

function card(h: H, cell: ShowcaseCell, model: ShowcaseModel) {
  const scene = cellScene(cell, model);
  const tip = cellTooltip(cell, model);
  const inspected = model.cell === cell.id ? model.index : -1;
  const chart = MiniChart(h, {
    scene,
    hovered: inspected,
    inspect: (index) => ShadcnShowcaseMessage.Inspected({ cell: cell.id, index }),
    clear: () => ShadcnShowcaseMessage.Cleared(),
    announce: tip ? spoken(tip) : '',
    overlay: tip ? [tooltip(h, scene, inspected, tip)] : [],
  });
  const key = legend(h, cell, model);
  const side = cell.legend?.position === 'right';
  const top = cell.legend?.position === 'top';
  return h.div
    .key(cell.id)
    .class(cx(styles.card))
    .children(
      h.div.key('title').class(cx(styles.cardTitle)).children(cell.title),
      h.div
        .key('body')
        .class(cx(side ? styles.body : styles.bodyColumn))
        .children(top ? key : null, chart, top ? null : key),
    );
}

const Showcase = Html.component(shadcnShowcaseSpec).make({
  ...shadcnShowcaseBehavior,
  view: (h, model) =>
    h.div
      .class(cx(styles.grid))
      .children(showcaseCells[h.props.name].map((cell) => card(h, cell, model))),
});

/**
 * The four shadcn chart pages as cards of mini charts: axis labels, the default legend, the default
 * tooltip, and a title with a description for assistive technology.
 */
export function ShadcnChartShowcase<M>(h: Html.H<M>, options: ShadcnChartShowcaseOptions) {
  return Showcase(h, { key: options.name, props: { name: options.name } });
}
