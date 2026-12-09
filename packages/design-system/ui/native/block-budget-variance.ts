import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { BlockBudgetVarianceOptions } from '@repo/design-system/ui/block-budget-variance-options';
import {
  BlockBudgetVarianceMessage as Message,
  blockBudgetVarianceEmit,
  blockBudgetVarianceProps,
  blockBudgetVarianceSpec,
  blockBudgetVarianceState,
  blockBudgetVarianceView,
} from '@repo/design-system/ui/block-budget-variance-state';
import { BlockRangePicker } from '@repo/design-system/ui/native/block-range-picker';
import { Icon } from '@repo/design-system/ui/native/icon';
import { StatusBody } from '@repo/design-system/ui/native/internal/block-analytics';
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
    const p = h.props;
    const { period, labels, total, totalText, teams, axis } = blockBudgetVarianceView(p, model);

    const totalCard = h.view
      .key('total')
      .prop('accessible', true)
      .prop('accessibilityLabel', totalText.summary)
      .style(own.total.view)
      .children(
        h.view
          .style(own.top.view)
          .children(
            h.view
              .style(own.lead.view)
              .children(
                h.text.style(own.totalName.text).children(p.totalLabel),
                SubLine(h, totalText, labels.of),
              ),
            FigureBlock(h, total, totalText),
          ),
        Bar(h, { figures: total, slot: null, size: 'total' }),
      );

    const teamRow = ({ team, slot, figures, text, open, lines }: (typeof teams)[number]) =>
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
            .prop('accessibilityLabel', text.summary)
            .prop('accessibilityState', { expanded: open })
            .style(own.trigger.view)
            .children(
              h.view.style(own.top.view).children(
                h.view
                  .style(own.lead.view)
                  .children(
                    h.text.style(own.name.text).children(team.name),
                    SubLine(h, text, labels.of),
                  ),
                h.view.style(own.trail.view).children(
                  FigureBlock(h, figures, text),
                  h.view.style(own.chevron.view).children(
                    Icon(h, {
                      icon: open ? ChevronUp : ChevronDown,
                      size: 16,
                      color: theme.fgMuted,
                    }),
                  ),
                ),
              ),
              Bar(h, { figures, slot, size: 'thick' }),
            ),
          open
            ? h.view
                .key('body')
                .prop('accessibilityLabel', `${team.name} ${labels.lines}`)
                .style(own.lines.view)
                .children(
                  lines.map(({ line, figures: lf, text: lt }) =>
                    h.view
                      .key(line.name)
                      .prop('accessible', true)
                      .prop('accessibilityLabel', lt.summary)
                      .style(own.line.view)
                      .children(
                        h.view
                          .style(own.top.view)
                          .children(
                            h.view
                              .style(own.lead.view)
                              .children(
                                h.text.style(own.name.text).children(line.name),
                                SubLine(h, lt, labels.of),
                              ),
                            FigureBlock(h, lf, lt),
                          ),
                        Bar(h, { figures: lf, slot, size: 'thin' }),
                      ),
                  ),
                )
            : null,
        );

    return h.view
      .key('budget-variance')
      .prop('accessibilityLabel', p.title)
      .prop('accessibilityState', { busy: p.status === 'loading' })
      .style(chrome.card.view)
      .children(
        h.view.style({ ...chrome.header.view, ...over.head.view }).children(
          h.view
            .style(chrome.headerLead.view)
            .children(
              h.text.prop('accessibilityRole', 'header').style(chrome.title.text).children(p.title),
              p.subtitle !== '' && h.text.style(chrome.subtitle.text).children(p.subtitle),
            ),
          p.periods.length > 1 &&
            h.view.style({ ...own.controls.view, ...over.controls.view }).children(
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
            h.view
              .key('ready')
              .style(own.body.view)
              .children(
                h.view
                  .prop('accessible', false)
                  .style(own.axis.view)
                  .children(
                    axis.map((tick) =>
                      h.view
                        .key(String(tick.at))
                        .style({ position: 'absolute', top: 0, ...axisPlace(tick.at, tick.align) })
                        .children(h.text.style(own.axisLabel.text).children(tick.label)),
                    ),
                  ),
                totalCard,
                h.view.style(own.teams.view).children(teams.map(teamRow)),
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
export function BlockBudgetVariance<M>(h: ThemedH<M>, options: BlockBudgetVarianceOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: blockBudgetVarianceProps(options),
    onEmit: blockBudgetVarianceEmit(options),
  });
}
