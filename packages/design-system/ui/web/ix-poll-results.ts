import type { IxPollResultsOptions } from '@repo/design-system/ui/ix-poll-results-options';
import {
  initialIxPollResultsModel,
  ixPollAnnouncement,
  ixPollResultsEvents,
  ixPollResultsMessage,
  ixPollResultsSpec,
  ixPollRows,
} from '@repo/design-system/ui/ix-poll-results-state';
import { ixPollResults } from '@repo/design-system/ui/styles/ix-poll-results';
import { Icon } from '@repo/design-system/ui/web/icon';
import { ixCardsWeb } from '@repo/design-system/ui/web/internal/ix-cards.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Check } from 'lucide';

const IxPollResultsControl = Html.component(ixPollResultsSpec).make({
  init: ($) => initialIxPollResultsModel($.props),
  update: {
    Pressed: ($, { id }) => {
      const controlled = $.props.value !== undefined;
      const chosen = controlled ? $.props.value : $.model.internal;
      if (chosen !== null) {
        return $.model;
      }
      return (controlled ? $ : $.evolve({ internal: id })).emit(ixPollResultsEvents.Voted({ id }));
    },
  },
  parts: (p, model) => {
    const chosen = p.props.value === undefined ? model.internal : p.props.value;
    const poll = ixPollRows(p.props.options, chosen);
    return {
      poll,
      announcement: ixPollAnnouncement(poll.rows, poll.total, poll.revealed),
      option: p.part('button', (button, id: string) =>
        button.on('click', ixPollResultsMessage.Pressed({ id })),
      ),
    };
  },
});

/** `<IxPollResults>`: a poll that reveals animated percentage bars and tabular vote counts after voting. */
export function IxPollResults<M>(h: Html.H<M>, options: IxPollResultsOptions<M>) {
  return IxPollResultsControl(h, {
    key: options.key,
    props: {
      label: options.label,
      options: options.options.map((entry) => ({ ...entry })),
      ...(options.value === undefined ? {} : { value: options.value }),
      ...(options.defaultValue === undefined ? {} : { defaultValue: options.defaultValue }),
    },
    onEmit: {
      Voted: ({ id }) => options.onVote?.(id),
    },
    view: ({ poll, announcement, option }) =>
      h.div
        .attrs({ role: 'group', 'aria-label': options.label })
        .class(stylex.props(ixPollResults.root).className, options.className)
        .children(
          h.p.class(stylex.props(ixPollResults.question).className).children(options.label),
          h.div.class(stylex.props(ixPollResults.list).className).children(
            poll.rows.map((row) =>
              option(
                h.button
                  .key(`row-${row.id}`)
                  .attrs({
                    type: 'button',
                    'aria-disabled': `${poll.revealed}`,
                    'aria-pressed': poll.revealed ? `${row.mine}` : undefined,
                    'aria-label': poll.revealed ? `${row.label}, ${row.percent}%` : row.label,
                  })
                  .class(
                    stylex.props(
                      ixPollResults.optionButton,
                      poll.revealed
                        ? ixPollResults.optionButtonRevealed
                        : ixCardsWeb.pollOptionInteractive,
                      poll.revealed && ixCardsWeb.pollOptionRevealed,
                      ixCardsWeb.focusRing,
                    ).className,
                  ),
                row.id,
              ).children(
                h.span
                  .key('bar-track')
                  .attr('aria-hidden', 'true')
                  .class(stylex.props(ixPollResults.barTrack).className)
                  .children(
                    h.span
                      .key('bar-fill')
                      .class(
                        stylex.props(
                          ixPollResults.barFill,
                          row.mine && ixPollResults.barFillMine,
                          ixCardsWeb.pollBarFill,
                        ).className,
                      )
                      .style({
                        transform: `scaleX(${poll.revealed ? row.share : 0})`,
                      }),
                  ),
                h.span
                  .key('body')
                  .class(stylex.props(ixPollResults.rowBody).className)
                  .children(
                    h.span
                      .class(
                        stylex.props(
                          ixPollResults.optionLabel,
                          ixCardsWeb.truncate,
                          poll.revealed && row.winner && ixPollResults.optionLabelWinner,
                        ).className,
                      )
                      .children(row.label),
                    h.span
                      .attr('aria-hidden', 'true')
                      .class(stylex.props(ixPollResults.winnerIcon).className)
                      .children(
                        poll.revealed && row.winner ? Icon(h, { icon: Check, size: 12 }) : null,
                      ),
                    h.span
                      .attr('aria-hidden', 'true')
                      .class(
                        stylex.props(
                          ixPollResults.percent,
                          ixCardsWeb.tabular,
                          ixCardsWeb.pollReadout,
                          !poll.revealed && ixPollResults.percentHidden,
                        ).className,
                      )
                      .children(`${row.percent}%`),
                  ),
              ),
            ),
          ),
          h.p
            .class(
              stylex.props(
                ixPollResults.total,
                ixCardsWeb.tabular,
                ixCardsWeb.pollReadout,
                !poll.revealed && ixPollResults.totalHidden,
              ).className,
            )
            .children(`${poll.total.toLocaleString('en-US')} votes`),
          h.span
            .attrs({ role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' })
            .class(stylex.props(ixCardsWeb.srOnly).className)
            .children(announcement),
        ),
  });
}
