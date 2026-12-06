import {
  WATERFALL_COLORS,
  WATERFALL_KINDS,
  WATERFALL_MAX_ROWS,
  WATERFALL_PERIODS,
  fmtPct,
  fmtSignedPct,
  fmtSignedUsd,
  fmtUsd,
} from '@repo/design-system/ui/block-mrr-waterfall-data';
import type { WaterfallKind } from '@repo/design-system/ui/block-mrr-waterfall-data';
import type { BlockMrrWaterfallOptions } from '@repo/design-system/ui/block-mrr-waterfall-options';
import {
  BlockMrrWaterfallMessage as Message,
  blockMrrWaterfallSpec,
  blockMrrWaterfallState,
  blockMrrWaterfallView,
} from '@repo/design-system/ui/block-mrr-waterfall-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { BlockRangePicker } from '@repo/design-system/ui/web/block-range-picker';
import { Icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockMrrWaterfallWeb as web } from '@repo/design-system/ui/web/internal/block-mrr-waterfall.stylex';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { ArrowDown, ArrowUp } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const isKind = (id: string): id is WaterfallKind => WATERFALL_KINDS.some((k) => k.kind === id);

const Control = Html.component(blockMrrWaterfallSpec).make({
  ...blockMrrWaterfallState,
  view: (h, model) => {
    const {
      p,
      percent,
      steps,
      scale,
      show,
      showSigned,
      lo,
      hi,
      step,
      at,
      gridlines,
      kind,
      list,
      added,
      removed,
      kept,
      keptPlus,
      gain,
      rose,
      endingDeltaPct,
    } = blockMrrWaterfallView(model);

    const deltaUp = endingDeltaPct >= 0;
    const deltaNode = h.span
      .class(css(web.deltaRow, blockChromeWeb.tabular, deltaUp ? web.deltaGood : web.deltaBad))
      .children(
        Icon(h, { icon: deltaUp ? ArrowUp : ArrowDown, size: 12 }),
        h.span.class(css(blockChromeWeb.srOnly)).children(deltaUp ? 'Up' : 'Down'),
        fmtPct(Math.abs(endingDeltaPct), 1),
      );

    const stat = (
      id: string,
      label: string,
      value: string,
      extra?: View.Input<typeof Message.Type, never>,
      last = false,
    ) =>
      h.div
        .key(id)
        .class(css(web.statCell, !last && web.statRule))
        .children(
          h.span.class(css(web.statLabel)).children(label),
          h.span
            .class(css(web.statValue))
            .children(RollingNumber(h, { key: `bridge-${id}`, text: value })),
          extra,
        );

    const rowHeight = 44;
    const endStep = steps.at(-1);

    const rows = h.div
      .key('rows')
      .class(css(web.rowsWrap))
      .children(
        h.div
          .key('grid')
          .attr('aria-hidden', 'true')
          .class(css(web.gridLayer))
          .children(
            ...gridlines.map((g, i) =>
              h.div
                .key(`g${i}`)
                .class(css(web.gridLine, i === 0 && web.gridLineFirst))
                .style({ left: `${((g - lo) / (hi - lo)) * 100}%` }),
            ),
            ...steps.slice(0, -1).map((s, i) => {
              const nextStep = steps[i + 1];
              if (nextStep === undefined || nextStep.tone === 'total') {
                return null;
              }
              return h.div
                .key(`c${i}`)
                .class(css(web.connector))
                .style({
                  left: `${at(s.to)}%`,
                  top: `${i * rowHeight + 34}px`,
                  height: `${rowHeight - 24}px`,
                });
            }),
            endStep === undefined
              ? undefined
              : h.div
                  .key('c-end')
                  .class(css(web.connector))
                  .style({
                    left: `${at(endStep.to)}%`,
                    top: `${(steps.length - 2) * rowHeight + 34}px`,
                    height: `${rowHeight - 24}px`,
                  }),
          ),
        ...steps.map((s, i) => {
          const hovered = model.hovered === s.id;
          const dim = model.hovered !== '' && !hovered;
          const interactive = s.tone !== 'total';
          const left = at(Math.min(s.from, s.to));
          const right = at(Math.max(s.from, s.to));
          const bar = h.span
            .key('bar')
            .attr('aria-hidden', 'true')
            .class(css(web.bar))
            .style({
              left: `${s.tone === 'total' ? 0 : left}%`,
              width: `${s.tone === 'total' ? right : Math.max(right - left, 0.6)}%`,
              background: WATERFALL_COLORS[s.tone],
              opacity: dim ? '0.3' : '1',
            });
          const valueText = s.tone === 'total' ? show(scale(s.amount)) : showSigned(s.amount);
          const label = h.span
            .key('label')
            .class(css(web.rowLabel, model.selected === s.id && web.rowLabelSelected))
            .children(
              model.selected === s.id
                ? h.span.key('marker').attr('aria-hidden', 'true').class(css(web.selectedMark))
                : undefined,
              s.label,
            );
          const value = h.span
            .key('value')
            .class(css(web.rowValue, blockChromeWeb.tabular))
            .style({ opacity: dim ? '0.5' : '1' })
            .children(valueText);
          const plot = h.span.key('plot').class(css(web.plotCell)).children(bar);

          if (!interactive || !isKind(s.id)) {
            return h.div
              .key(s.id)
              .class(css(web.rowCommon, web.rowRelative))
              .on('pointerenter', Message.Hovered({ row: s.id }))
              .on('pointerleave', Message.Hovered({ row: '' }))
              .children(label, plot, value);
          }

          const stepKind = s.id;
          const accts = p.accounts[stepKind];
          const percentOfStart = (s.amount / p.start) * 100;
          const kindMeta = WATERFALL_KINDS.find((k) => k.kind === stepKind);

          return h.div
            .key(s.id)
            .class(css(web.rowRelative))
            .children(
              h.button
                .key('button')
                .attrs({
                  type: 'button',
                  'aria-pressed': model.selected === s.id ? 'true' : 'false',
                  'aria-label': `${s.label}: ${accts.length} account${accts.length === 1 ? '' : 's'}, ${fmtSignedUsd(s.amount)}, ${fmtSignedPct(percentOfStart)} of start. Show the accounts.`,
                })
                .class(
                  css(
                    web.rowCommon,
                    web.rowBtn,
                    blockChromeWeb.interactive,
                    blockChromeWeb.buttonReset,
                  ),
                )
                .on('click', Message.Selected({ kind: s.id }))
                .on('pointerenter', Message.Hovered({ row: s.id }))
                .on('pointerleave', Message.Hovered({ row: '' }))
                .on('focus', Message.Hovered({ row: s.id }))
                .on('blur', Message.Hovered({ row: '' }))
                .children(label, plot, value),
              hovered
                ? h.div
                    .key('tip')
                    .attr('role', 'status')
                    .class(css(web.tip))
                    .style({
                      top: i >= 4 ? 'auto' : '26px',
                      bottom: i >= 4 ? '26px' : 'auto',
                    })
                    .children(
                      h.p.class(css(web.tipTitle)).children(kindMeta?.title ?? s.label),
                      h.div
                        .class(css(web.tipRow))
                        .children(
                          h.span.class(css(web.tipLabel)).children('Amount'),
                          h.span
                            .class(css(web.tipVal, blockChromeWeb.tabular))
                            .children(fmtSignedUsd(s.amount)),
                        ),
                      h.div
                        .class(css(web.tipRow))
                        .children(
                          h.span.class(css(web.tipLabel)).children('Percent of start'),
                          h.span
                            .class(css(web.tipVal, blockChromeWeb.tabular))
                            .children(fmtSignedPct(percentOfStart)),
                        ),
                      h.div
                        .class(css(web.tipRow))
                        .children(
                          h.span.class(css(web.tipLabel)).children('Total after'),
                          h.span
                            .class(css(web.tipVal, blockChromeWeb.tabular))
                            .children(fmtUsd(s.to)),
                        ),
                      h.p
                        .class(css(web.tipFooter))
                        .children(`${accts.length} account${accts.length === 1 ? '' : 's'}`),
                    )
                : undefined,
            );
        }),
      );

    const axis = h.div
      .key('axis')
      .attr('aria-hidden', 'true')
      .class(css(web.axis))
      .children(
        ...[0, 2].map((i) =>
          h.span
            .key(`t${i}`)
            .class(css(web.axisTick))
            .style({ left: `${(i / 3) * 100}%` })
            .children(percent ? `${(lo + i * step).toFixed(1)}%` : fmtUsd(lo + i * step)),
        ),
      );

    return h.section
      .attr('aria-labelledby', 'mrr-waterfall-title')
      .class(css(blockChrome.card), h.props.className)
      .children(
        h.header.class(css(web.header)).children(
          h.div
            .class(css(blockChrome.headerLead))
            .children(
              h.h2
                .attr('id', 'mrr-waterfall-title')
                .class(css(blockChrome.title))
                .children('Revenue bridge'),
              h.p.class(css(blockChrome.subtitle)).children(`Recurring revenue, ${p.sentence}`),
            ),
          h.div.class(css(web.pickers)).children(
            BlockRangePicker(h, {
              key: 'mrr-waterfall-period',
              label: 'Period',
              options: WATERFALL_PERIODS.map((x) => ({ value: x.id, label: x.label })),
              value: p.id,
              onChange: (id) => Message.PickedPeriod({ id }),
            }),
            BlockRangePicker(h, {
              key: 'mrr-waterfall-unit',
              label: 'Unit',
              options: [
                { value: 'dollars', label: 'Dollars' },
                { value: 'percent', label: 'Percent' },
              ],
              value: model.unit,
              onChange: (id) => Message.PickedUnit({ id }),
            }),
          ),
        ),
        h.div
          .class(css(web.statsGrid))
          .children(
            stat('ending', 'Ending revenue', fmtUsd(p.end), deltaNode),
            stat('keptplus', 'Kept plus upgrades', fmtPct(keptPlus, 1)),
            stat('kept', 'Revenue kept', fmtPct(kept, 1)),
            stat('gain', 'Gain to loss', `${gain.toFixed(1)}×`, undefined, true),
          ),
        h.div.class(css(web.mainGrid)).children(
          h.div.key('chart').children(
            h.p
              .attr('aria-live', 'polite')
              .class(css(web.summaryLine))
              .children(
                `Revenue ${rose ? 'rose' : 'fell'} from ${fmtUsd(p.start)} to ${fmtUsd(p.end)}.`,
              ),
            h.p
              .class(css(blockChromeWeb.srOnly))
              .children(
                `Recurring revenue ${rose ? 'rose' : 'fell'} from ${fmtUsd(p.start)} to ${fmtUsd(p.end)} in ${p.sentence}. Accounts added ${fmtUsd(added)} and removed ${fmtUsd(removed)}.`,
              ),
            rows,
            axis,
          ),
          h.div
            .key('accounts')
            .attr('aria-live', 'polite')
            .children(
              h.h3.class(css(web.accountsTitle)).children(kind.title),
              h.div.class(css(web.accountsList)).children(
                ...list.slice(0, WATERFALL_MAX_ROWS).map((acct) =>
                  h.div
                    .key(`${kind.kind}-${acct.name}`)
                    .class(css(web.accountRow))
                    .children(
                      h.span
                        .attr('title', acct.name)
                        .class(css(web.accountName, blockChromeWeb.truncate))
                        .children(acct.name),
                      h.span
                        .class(css(web.accountPlan, blockChromeWeb.truncate))
                        .children(acct.plan),
                      h.span
                        .class(css(web.accountAmt, blockChromeWeb.tabular))
                        .children(
                          percent
                            ? fmtSignedPct((acct.amount / p.start) * 100)
                            : fmtSignedUsd(acct.amount),
                        ),
                    ),
                ),
                list.length > WATERFALL_MAX_ROWS
                  ? h.p
                      .key('more')
                      .class(css(web.moreNote))
                      .children(
                        `${list.length - WATERFALL_MAX_ROWS} more account${list.length - WATERFALL_MAX_ROWS === 1 ? '' : 's'}`,
                      )
                  : undefined,
              ),
            ),
        ),
      );
  },
});

/**
 * Revenue bridge: recurring revenue from the start of a period to its end, one
 * bar for each kind of move.
 */
export function BlockMrrWaterfall<M>(h: Html.H<M>, options: BlockMrrWaterfallOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
