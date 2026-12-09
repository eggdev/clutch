import type { BlockBudgetVarianceOptions } from '@repo/design-system/ui/block-budget-variance-options';
import {
  BlockBudgetVarianceMessage as Message,
  blockBudgetVarianceEmit,
  blockBudgetVarianceProps,
  blockBudgetVarianceSpec,
  blockBudgetVarianceState,
  blockBudgetVarianceView,
} from '@repo/design-system/ui/block-budget-variance-state';
import { blockAnalytics as analytics } from '@repo/design-system/ui/styles/block-analytics';
import { blockBudgetVariance as s } from '@repo/design-system/ui/styles/block-budget-variance';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { BlockRangePicker } from '@repo/design-system/ui/web/block-range-picker';
import { Icon } from '@repo/design-system/ui/web/icon';
import { css } from '@repo/design-system/ui/web/internal/agent-kit';
import { StatusBody } from '@repo/design-system/ui/web/internal/block-analytics';
import {
  Bar,
  FigureBlock,
  SubLine,
} from '@repo/design-system/ui/web/internal/block-budget-variance-parts';
import { blockBudgetVarianceWeb as web } from '@repo/design-system/ui/web/internal/block-budget-variance.stylex';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { Html } from 'effect/ui/html';
import { ChevronDown } from 'lucide';

const align = { start: null, center: web.centered, end: web.flushEnd } as const;

const Control = Html.component(blockBudgetVarianceSpec).make({
  ...blockBudgetVarianceState,
  view: (h, model) => {
    const p = h.props;
    const { period, labels, total, totalText, teams, axis } = blockBudgetVarianceView(p, model);
    const titleId = h.id('budget-variance-title');

    const totalCard = h.div
      .key('total')
      .attr('role', 'group')
      .attr('aria-label', totalText.summary)
      .class(css(s.total))
      .children(
        h.div
          .class(css(s.top))
          .children(
            h.div
              .class(css(s.lead))
              .children(
                h.p.attr('aria-hidden', 'true').class(css(s.totalName)).children(p.totalLabel),
                SubLine(h, 'total', totalText, labels.of),
              ),
            FigureBlock(h, 'total', total, totalText),
          ),
        Bar(h, { figures: total, slot: null, size: 'total' }),
      );

    const teamRow = ({ team, slot, figures, text, open, lines }: (typeof teams)[number]) => {
      const bodyId = h.id(`budget-variance-${team.id}`);
      return h.div
        .key(team.id)
        .class(css(s.team))
        .children(
          h.button
            .key('trigger')
            .attr('type', 'button')
            .attr('aria-expanded', open ? 'true' : 'false')
            .attr('aria-controls', bodyId)
            .class(css(s.trigger, web.trigger))
            .on('click', Message.Toggled({ id: team.id }))
            .children(
              // The name comes from this text: a label would not hold the text the figures show.
              h.span.class(css(blockChromeWeb.srOnly)).children(text.summary),
              h.span
                .attr('aria-hidden', 'true')
                .class(css(s.top))
                .children(
                  h.span
                    .class(css(s.lead))
                    .children(
                      h.span.class(css(s.name)).children(team.name),
                      SubLine(h, team.id, text, labels.of),
                    ),
                  h.span
                    .class(css(s.trail))
                    .children(
                      FigureBlock(h, team.id, figures, text),
                      h.span
                        .class(css(s.chevron, web.turn, open && web.turned))
                        .children(Icon(h, { icon: ChevronDown, size: 16 })),
                    ),
                ),
              Bar(h, { figures, slot, size: 'thick' }),
            ),
          h.div
            .key('body')
            .attr('id', bodyId)
            .attr('role', 'region')
            .attr('aria-label', `${team.name} ${labels.lines}`)
            .attr('inert', open ? undefined : '')
            .class(css(web.panel, open ? web.panelOpen : web.panelClosed))
            .children(
              h.div.class(css(web.clip)).children(
                h.ul.class(css(s.lines, web.listReset)).children(
                  lines.map(({ line, figures: lf, text: lt }) => {
                    const id = `${team.id}-${line.name}`;
                    return h.li
                      .key(line.name)
                      .attr('aria-label', lt.summary)
                      .class(css(s.line))
                      .children(
                        h.div
                          .attr('aria-hidden', 'true')
                          .class(css(s.top))
                          .children(
                            h.div
                              .class(css(s.lead))
                              .children(
                                h.span.class(css(s.name)).children(line.name),
                                SubLine(h, id, lt, labels.of),
                              ),
                            FigureBlock(h, id, lf, lt),
                          ),
                        Bar(h, { figures: lf, slot, size: 'thin' }),
                      );
                  }),
                ),
              ),
            ),
        );
    };

    return h.section
      .attr('aria-labelledby', titleId)
      .attr('aria-busy', p.status === 'loading' ? 'true' : undefined)
      .class(css(blockChrome.card), p.className)
      .children(
        h.header.class(css(blockChrome.header, analytics.header)).children(
          h.div
            .class(css(blockChrome.headerLead, analytics.headerLead))
            .children(
              h.h2.attr('id', titleId).class(css(blockChrome.title)).children(p.title),
              p.subtitle !== '' && h.p.class(css(blockChrome.subtitle)).children(p.subtitle),
            ),
          p.periods.length > 1 &&
            h.div.class(css(s.controls)).children(
              BlockRangePicker(h, {
                key: 'budget-variance-period',
                label: labels.period,
                options: p.periods,
                value: period,
                onChange: (value) => Message.PickedPeriod({ period: value }),
              }),
            ),
        ),
        StatusBody(h, {
          status: p.status,
          errorMessage: p.errorMessage,
          retry: p.canRetry ? Message.Retried() : undefined,
          empty: p.empty,
          isEmpty: teams.length === 0,
          labels,
          rows: 5,
          ready: () =>
            h.div
              .key('ready')
              .class(css(s.body))
              .children(
                h.div
                  .attr('aria-hidden', 'true')
                  .class(css(s.axis))
                  .children(
                    axis.map((tick) =>
                      h.span
                        .key(String(tick.at))
                        .class(
                          css(s.axisLabel, align[tick.align], tick.at % 80 !== 0 && web.axisWide),
                        )
                        .style({ left: `${tick.at}%` })
                        .children(tick.label),
                    ),
                  ),
                totalCard,
                h.div.class(css(s.teams)).children(teams.map(teamRow)),
              ),
        }),
      );
  },
});

/**
 * Budget against actual: each team's spend as a bar against its budget (the
 * tick is 100%, anything past it takes the warning fill) for the period the
 * caller passes. A team opens to show its lines; one team is open at a time.
 */
export function BlockBudgetVariance<M>(h: Html.H<M>, options: BlockBudgetVarianceOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: blockBudgetVarianceProps(options),
    onEmit: blockBudgetVarianceEmit(options),
  });
}
