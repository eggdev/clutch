import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { AXIS, PERIODS, summary } from '@repo/design-system/ui/block-budget-variance-data';
import type { BlockBudgetVarianceOptions } from '@repo/design-system/ui/block-budget-variance-options';
import {
  BlockBudgetVarianceMessage as Message,
  blockBudgetVarianceSpec,
  blockBudgetVarianceState,
  blockBudgetVarianceView,
} from '@repo/design-system/ui/block-budget-variance-state';
import { BlockRangePicker } from '@repo/design-system/ui/native/block-range-picker';
import { Icon } from '@repo/design-system/ui/native/icon';
import {
  Bar,
  FigureBlock,
  SubLine,
} from '@repo/design-system/ui/native/internal/block-budget-variance-parts';
import {
  blockBudgetVariance,
  blockBudgetVarianceNative,
} from '@repo/design-system/ui/native/styles/block-budget-variance';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ChevronDown, ChevronUp } from 'lucide';

/** Where a label sits over the track: its left edge, or centered on its mark, or its right edge. */
const axisPlace = (at: number, align: 'start' | 'center' | 'end') => {
  if (align === 'start') {
    return { left: `${at}%`, width: '25%', alignItems: 'flex-start' } as const;
  }
  if (align === 'end') {
    return { left: `${at - 25}%`, width: '25%', alignItems: 'flex-end' } as const;
  }
  return { left: `${at - 12.5}%`, width: '25%', alignItems: 'center' } as const;
};

const Control = Native.component({ ...blockBudgetVarianceSpec, reads: nativeThemeReads }).make({
  ...blockBudgetVarianceState,
  view: (h, model) => {
    const { theme } = h.reads;
    const own = blockBudgetVariance(theme);
    const over = blockBudgetVarianceNative(theme);
    const chrome = blockChrome(theme);
    const { period, name, total, teams } = blockBudgetVarianceView(model);

    const totalCard = h.view
      .key('total')
      .prop('accessible', true)
      .prop('accessibilityLabel', `${summary(total, 'Total operating spend')} for ${name}`)
      .style(own.total.view)
      .children(
        h.view
          .style(own.top.view)
          .children(
            h.view
              .style(own.lead.view)
              .children(
                h.text.style(own.totalName.text).children('Total operating spend'),
                SubLine(h, total),
              ),
            FigureBlock(h, total),
          ),
        Bar(h, { ratio: total.actual / total.budget, color: null, size: 'total' }),
      );

    const teamRow = ({ team, figures, open, lines }: (typeof teams)[number]) =>
      h.view
        .key(team.id)
        .style(own.team.view)
        .children(
          Pressable(h, {
            onPress: Message.Toggled({ id: team.id }),
            props: { pressedStyle: { opacity: 0.85 } },
          })
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', summary(figures, team.name))
            .prop('accessibilityState', { expanded: open })
            .style(own.trigger.view)
            .children(
              h.view.style(own.top.view).children(
                h.view
                  .style(own.lead.view)
                  .children(h.text.style(own.name.text).children(team.name), SubLine(h, figures)),
                h.view.style(own.trail.view).children(
                  FigureBlock(h, figures),
                  h.view.style(own.chevron.view).children(
                    Icon(h, {
                      icon: open ? ChevronUp : ChevronDown,
                      size: 16,
                      color: theme.fgMuted,
                    }),
                  ),
                ),
              ),
              Bar(h, { ratio: figures.actual / figures.budget, color: team.color, size: 'thick' }),
            ),
          open
            ? h.view
                .key('body')
                .prop('accessibilityLabel', `${team.name} lines`)
                .style(own.lines.view)
                .children(
                  lines.map(({ line, figures: lf }) =>
                    h.view
                      .key(line.name)
                      .prop('accessible', true)
                      .prop('accessibilityLabel', summary(lf, line.name))
                      .style(own.line.view)
                      .children(
                        h.view
                          .style(own.top.view)
                          .children(
                            h.view
                              .style(own.lead.view)
                              .children(
                                h.text.style(own.name.text).children(line.name),
                                SubLine(h, lf),
                              ),
                            FigureBlock(h, lf),
                          ),
                        Bar(h, { ratio: lf.actual / lf.budget, color: team.color, size: 'thin' }),
                      ),
                  ),
                )
            : null,
        );

    return h.view
      .key('budget-variance')
      .prop('accessibilityLabel', 'Budget against actual')
      .style(chrome.card.view)
      .children(
        h.view.style({ ...chrome.header.view, ...over.head.view }).children(
          h.view
            .style(chrome.headerLead.view)
            .children(
              h.text
                .prop('accessibilityRole', 'header')
                .style(chrome.title.text)
                .children('Budget against actual'),
              h.text.style(chrome.subtitle.text).children(`Fernhill operating spend, ${name}`),
            ),
          h.view.style({ ...own.controls.view, ...over.controls.view }).children(
            BlockRangePicker(h, {
              key: 'budget-variance-period',
              label: 'Period',
              options: PERIODS,
              value: period,
              onChange: (value) => Message.PickedPeriod({ period: value }),
            }),
          ),
        ),
        h.view.style(own.body.view).children(
          h.view
            .prop('accessible', false)
            .style(own.axis.view)
            .children(
              AXIS.map((tick) =>
                h.view
                  .key(tick.label)
                  .style({ position: 'absolute', top: 0, ...axisPlace(tick.at, tick.align) })
                  .children(h.text.style(own.axisLabel.text).children(tick.label)),
              ),
            ),
          totalCard,
          h.view.style(own.teams.view).children(teams.map(teamRow)),
        ),
      );
  },
});

/**
 * Budget against actual: each team's spend as a bar against its budget (the
 * tick is 100%, anything past it turns coral), for a month, a quarter or the
 * year to date. A team opens to show its lines; one team is open at a time.
 */
export function BlockBudgetVariance<M>(h: ThemedH<M>, options: BlockBudgetVarianceOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
