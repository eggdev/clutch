import {
  channelIds,
  channels,
  DROP_ORANGE,
  DROP_TEXT,
  dropNames,
  dropNodes,
  dropPercent,
  fmt,
  journeyCaption,
  linkPath,
  links,
  MINUS,
  NODE_W,
  optionLabel,
  percent,
  sourceNodes,
  STEP_GREEN,
  STEP_TEXT,
  stepNames,
  stepNodes,
  subPath,
  totals,
} from '@repo/design-system/ui/block-journey-flow-data';
import type { JourneyLink, JourneyNode } from '@repo/design-system/ui/block-journey-flow-data';
import type { BlockJourneyFlowOptions } from '@repo/design-system/ui/block-journey-flow-options';
import {
  BlockJourneyFlowMessage as Message,
  blockJourneyFlowSpec,
  blockJourneyFlowState,
  blockJourneyFlowView,
} from '@repo/design-system/ui/block-journey-flow-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { BlockRangePicker } from '@repo/design-system/ui/web/block-range-picker';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockJourneyFlowWeb as web } from '@repo/design-system/ui/web/internal/block-journey-flow.stylex';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const NAV_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Home',
  'End',
  'Enter',
  ' ',
  'Escape',
]);

const optionId = (hit: string) => `journey-${hit.replace(':', '-')}`;

const Control = Html.component(blockJourneyFlowSpec).make({
  ...blockJourneyFlowState,
  view: (h, model) => {
    const { tab, trace, tracedChannel, visited, attended } = blockJourneyFlowView(model);

    const lit = (l: JourneyLink): boolean => {
      if (trace === '') {
        return true;
      }
      if (trace.startsWith('c:')) {
        return false;
      }
      if (trace.startsWith('l:')) {
        return trace === l.hit;
      }
      return l.from === trace || l.to === trace;
    };

    const linkShapes = links.flatMap((l) => {
      const full = lit(l);
      let dim = 0.12;
      if (trace === '') {
        dim = 0.4;
      } else if (full) {
        dim = 0.5;
      }
      const shapes = [
        h.path
          .key(`link-${l.hit}-${l.to}`)
          .attrs({ d: linkPath(l), fill: l.color, 'fill-opacity': String(dim) })
          .on('pointerenter', Message.Hovered({ hit: l.hit }))
          .on('pointerleave', Message.Hovered({ hit: '' }))
          .on('click', Message.Clicked({ hit: l.hit })),
      ];
      if (tracedChannel !== undefined) {
        const d = subPath(l, tracedChannel);
        if (d !== '') {
          shapes.push(
            h.path
              .key(`sub-${l.hit}-${l.to}`)
              .attrs({ d, fill: l.color, 'fill-opacity': '0.55' })
              .on('pointerenter', Message.Hovered({ hit: l.hit }))
              .on('pointerleave', Message.Hovered({ hit: '' }))
              .on('click', Message.Clicked({ hit: l.hit })),
          );
        }
      }
      return shapes;
    });

    const nodeOption = (n: JourneyNode, color: string) =>
      h.div
        .key(`node-${n.hit}`)
        .attr('id', optionId(n.hit))
        .attr('role', 'option')
        .attr('aria-label', optionLabel(n.hit))
        .attr('aria-selected', trace === n.hit ? 'true' : 'false')
        .class(css(web.nodeOption, model.focused && model.active === n.hit && web.nodeFocused))
        .style({
          left: `${n.x}%`,
          top: `${n.top}%`,
          width: `${NODE_W}%`,
          height: `${n.height}%`,
          background: color,
        })
        .on('pointerenter', Message.Hovered({ hit: n.hit }))
        .on('pointerleave', Message.Hovered({ hit: '' }))
        .on('click', Message.Clicked({ hit: n.hit }));

    const valueLine = (count: string, pct: string | undefined) =>
      h.span
        .class(css(web.valueLine))
        .children(
          h.span.class(css(web.valueCount)).children(count),
          pct === undefined ? '' : h.span.class(css(web.valuePct)).children(`${pct}%`),
        );

    const labelBox = (
      hit: string,
      posStyle: Record<string, string>,
      rightAlign: boolean,
      name: string,
      color: string | undefined,
      value: View.Content<typeof Message.Type, never>,
    ) =>
      h.div
        .key(`label-${hit}`)
        .attr('aria-hidden', 'true')
        .class(css(web.labelBox, rightAlign ? web.textRight : web.textLeft))
        .style(posStyle)
        .on('pointerenter', Message.Hovered({ hit }))
        .on('pointerleave', Message.Hovered({ hit: '' }))
        .on('click', Message.Clicked({ hit }))
        .children(
          h.span
            .class(css(web.labelName))
            .style(color === undefined ? {} : { color })
            .children(name),
          value,
        );

    const labels = [
      ...channelIds.map((c, idx) => {
        const n = sourceNodes[idx];
        const { steps } = channels[c];
        return n === undefined
          ? ''
          : labelBox(
              n.hit,
              {
                left: '0%',
                top: `${n.top + n.height / 2}%`,
                transform: 'translate(calc(-100% - 10px), -50%)',
              },
              true,
              channels[c].name,
              channels[c].text,
              valueLine(fmt(steps[0]), percent(steps[0], totals[0])),
            );
      }),
      ...stepNodes.map((n, k) =>
        k < 4
          ? labelBox(
              n.hit,
              {
                left: `calc(${n.x + NODE_W}% - 6px)`,
                top: `${n.top}%`,
                transform: 'translate(-100%, calc(-100% - 6px))',
              },
              true,
              stepNames[k] ?? '',
              k === 0 ? undefined : STEP_TEXT,
              valueLine(
                fmt(totals[k] ?? 0),
                k === 0 ? undefined : percent(totals[k] ?? 0, totals[0]),
              ),
            )
          : labelBox(
              n.hit,
              {
                left: `calc(${n.x + NODE_W}% + 10px)`,
                top: `${n.top + n.height / 2}%`,
                transform: 'translateY(-50%)',
              },
              false,
              stepNames[k] ?? '',
              STEP_TEXT,
              valueLine(fmt(totals[k] ?? 0), percent(totals[k] ?? 0, totals[0])),
            ),
      ),
      ...dropNodes.map((n, k) =>
        labelBox(
          n.hit,
          {
            left: `calc(${n.x + NODE_W}% + 10px)`,
            top: `${n.top + n.height / 2}%`,
            transform: 'translateY(-50%)',
          },
          false,
          dropNames[k] ?? '',
          DROP_TEXT,
          valueLine(
            `${MINUS}${fmt((totals[k] ?? 0) - (totals[k + 1] ?? 0))}`,
            dropPercent(totals[k + 1] ?? 0, totals[k] ?? 1),
          ),
        ),
      ),
    ];

    const kpi = (key: string, label: string, text: string, border: boolean) =>
      h.div
        .key(`kpi-${key}`)
        .class(css(web.kpiCell, border && web.kpiRule))
        .children(
          h.p.class(css(web.kpiLabel)).children(label),
          h.p
            .class(css(web.kpiValue, blockChromeWeb.tabular))
            .children(RollingNumber(h, { key: `kpi-${key}`, text })),
        );

    return h.section
      .attr('role', 'region')
      .attr('aria-labelledby', 'journey-flow-title')
      .class(css(blockChrome.card))
      .children(
        h.header.class(css(blockChrome.header)).children(
          h.div
            .class(css(blockChrome.headerLead))
            .children(
              h.h2
                .attr('id', 'journey-flow-title')
                .class(css(blockChrome.title))
                .children('Booking journey'),
              h.p.class(css(blockChrome.subtitle)).children('Oct 2 to Oct 31'),
            ),
          BlockRangePicker(h, {
            key: 'journey-channel',
            label: 'Channel',
            options: [
              { value: 'all', label: 'All' },
              { value: 'search', label: 'Search' },
              { value: 'ads', label: 'Ads' },
              { value: 'referral', label: 'Referral' },
            ],
            value: tab,
            onChange: (value) => Message.PickedChannel({ value }),
          }),
        ),
        h.div
          .key('kpis')
          .class(css(web.kpis))
          .children(
            kpi('visited', 'Visited', fmt(visited), true),
            kpi('attended', 'Attended', fmt(attended), true),
            kpi('rate', 'Attendance rate', `${percent(attended, visited)}%`, false),
          ),
        h.p.key('caption').class(css(web.caption)).children(journeyCaption(trace)),
        h.div
          .key('diagram')
          .class(css(web.diagram))
          .children(
            h.div
              .key('plot')
              .class(css(web.plot))
              .children(
                h.svg
                  .key('svg')
                  .attrs({
                    viewBox: '0 0 100 100',
                    preserveAspectRatio: 'none',
                    'aria-hidden': 'true',
                  })
                  .class(css(web.svg))
                  .children(...linkShapes),
                h.div
                  .key('options')
                  .attr('role', 'listbox')
                  .attr('tabindex', '0')
                  .attr(
                    'aria-label',
                    'Booking journey by channel. Use the arrow keys to trace a channel or a step, Enter to keep the trace, Escape to clear it.',
                  )
                  .attr(
                    'aria-activedescendant',
                    model.focused && model.active !== '' ? optionId(model.active) : '',
                  )
                  .class(css(web.listbox))
                  .on('focus', Message.Focused())
                  .on('blur', Message.Blurred())
                  .on(
                    'keydown',
                    ({ key }: { readonly key: string }) => {
                      let msg: typeof Message.Type | undefined;
                      if (NAV_KEYS.has(key)) {
                        msg = Message.Key({ key });
                      }
                      return msg;
                    },
                    { preventDefault: true },
                  )
                  .children(
                    h.div
                      .key('nodes')
                      .class(css(web.nodesWrap))
                      .children(
                        ...sourceNodes.map((n, i) => {
                          const chId = channelIds[i];
                          return chId === undefined ? '' : nodeOption(n, channels[chId].node);
                        }),
                        ...stepNodes.map((n) => nodeOption(n, STEP_GREEN)),
                        ...dropNodes.map((n) => nodeOption(n, DROP_ORANGE)),
                      ),
                  ),
                h.div
                  .key('labels')
                  .class(css(web.labelsWrap))
                  .children(...labels),
              ),
          ),
      );
  },
});

export function BlockJourneyFlow<M>(h: Html.H<M>, options: BlockJourneyFlowOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
