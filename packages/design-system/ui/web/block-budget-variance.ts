import { AXIS, PERIODS, summary } from '@repo/design-system/ui/block-budget-variance-data';
import type { BlockBudgetVarianceOptions } from '@repo/design-system/ui/block-budget-variance-options';
import {
  BlockBudgetVarianceMessage as Message,
  blockBudgetVarianceSpec,
  blockBudgetVarianceState,
  blockBudgetVarianceView,
} from '@repo/design-system/ui/block-budget-variance-state';
import { blockBudgetVariance as s } from '@repo/design-system/ui/styles/block-budget-variance';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { BlockRangePicker } from '@repo/design-system/ui/web/block-range-picker';
import { Icon } from '@repo/design-system/ui/web/icon';
import { css } from '@repo/design-system/ui/web/internal/agent-kit';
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
    const { period, name, total, teams } = blockBudgetVarianceView(model);

    const totalCard = h.div
      .key('total')
      .attr('role', 'group')
      .attr('aria-label', `${summary(total, 'Total operating spend')} for ${name}`)
      .class(css(s.total))
      .children(
        h.div
          .class(css(s.top))
          .children(
            h.div
              .class(css(s.lead))
              .children(
                h.p
                  .attr('aria-hidden', 'true')
                  .class(css(s.totalName))
                  .children('Total operating spend'),
                SubLine(h, 'total', total),
              ),
            FigureBlock(h, 'total', total),
          ),
        Bar(h, { ratio: total.actual / total.budget, color: null, size: 'total' }),
      );

    const teamRow = ({ team, figures, open, lines }: (typeof teams)[number]) => {
      const bodyId = `budget-variance-${team.id}`;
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
              h.span.class(css(blockChromeWeb.srOnly)).children(summary(figures, team.name)),
              h.span
                .attr('aria-hidden', 'true')
                .class(css(s.top))
                .children(
                  h.span
                    .class(css(s.lead))
                    .children(
                      h.span.class(css(s.name)).children(team.name),
                      SubLine(h, team.id, figures),
                    ),
                  h.span
                    .class(css(s.trail))
                    .children(
                      FigureBlock(h, team.id, figures),
                      h.span
                        .class(css(s.chevron, web.turn, open && web.turned))
                        .children(Icon(h, { icon: ChevronDown, size: 16 })),
                    ),
                ),
              Bar(h, { ratio: figures.actual / figures.budget, color: team.color, size: 'thick' }),
            ),
          h.div
            .key('body')
            .attr('id', bodyId)
            .attr('role', 'region')
            .attr('aria-label', `${team.name} lines`)
            .attr('inert', open ? undefined : '')
            .class(css(web.panel, open ? web.panelOpen : web.panelClosed))
            .children(
              h.div.class(css(web.clip)).children(
                h.ul.class(css(s.lines, web.listReset)).children(
                  lines.map(({ line, figures: lf }) => {
                    const id = `${team.id}-${line.name}`;
                    return h.li
                      .key(line.name)
                      .attr('aria-label', summary(lf, line.name))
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
                                SubLine(h, id, lf),
                              ),
                            FigureBlock(h, id, lf),
                          ),
                        Bar(h, { ratio: lf.actual / lf.budget, color: team.color, size: 'thin' }),
                      );
                  }),
                ),
              ),
            ),
        );
    };

    return h.section
      .attr('aria-labelledby', 'budget-variance-title')
      .class(css(blockChrome.card), h.props.className)
      .children(
        h.header.class(css(blockChrome.header)).children(
          h.div
            .class(css(blockChrome.headerLead))
            .children(
              h.h2
                .attr('id', 'budget-variance-title')
                .class(css(blockChrome.title))
                .children('Budget against actual'),
              h.p.class(css(blockChrome.subtitle)).children(`Fernhill operating spend, ${name}`),
            ),
          h.div.class(css(s.controls)).children(
            BlockRangePicker(h, {
              key: 'budget-variance-period',
              label: 'Period',
              options: PERIODS,
              value: period,
              onChange: (value) => Message.PickedPeriod({ period: value }),
            }),
          ),
        ),
        h.div.class(css(s.body)).children(
          h.div
            .attr('aria-hidden', 'true')
            .class(css(s.axis))
            .children(
              AXIS.map((tick) =>
                h.span
                  .key(tick.label)
                  .class(css(s.axisLabel, align[tick.align]))
                  .style({ left: `${tick.at}%` })
                  .children(tick.label),
              ),
            ),
          totalCard,
          h.div.class(css(s.teams)).children(teams.map(teamRow)),
        ),
      );
  },
});

/**
 * Budget against actual: each team's spend as a bar against its budget (the
 * tick is 100%, anything past it turns coral), for a month, a quarter or the
 * year to date. A team opens to show its lines; one team is open at a time.
 */
export function BlockBudgetVariance<M>(h: Html.H<M>, options: BlockBudgetVarianceOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
