import { fill } from '@repo/design-system/ui/block-analytics';
import type {
  ArenaAnswer,
  BlockModelArenaOptions,
} from '@repo/design-system/ui/block-model-arena-options';
import {
  BlockModelArenaMessage as Message,
  blockModelArenaEmit,
  blockModelArenaProps,
  blockModelArenaSpec,
  blockModelArenaState,
  blockModelArenaView,
} from '@repo/design-system/ui/block-model-arena-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { Button } from '@repo/design-system/ui/web/button';
import { Field } from '@repo/design-system/ui/web/field';
import { Icon } from '@repo/design-system/ui/web/icon';
import { Input } from '@repo/design-system/ui/web/input';
import { StatusBody } from '@repo/design-system/ui/web/internal/block-analytics';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockModelArenaWeb as web } from '@repo/design-system/ui/web/internal/block-model-arena.stylex';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { Switch } from '@repo/design-system/ui/web/switch';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Play, RotateCcw, Scale, Square } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const fillOf = (slot: number) => `var(--data-${slot}-fill)`;

const Control = Html.component(blockModelArenaSpec).make({
  ...blockModelArenaState,
  view: (h, model) => {
    const { props } = h;
    const v = blockModelArenaView(props, model);
    const { l, live, phase } = v;
    const { round } = props;

    const card = (side: 'a' | 'b') => {
      const answer: ArenaAnswer | undefined = round?.[side];
      const letter = side.toUpperCase();
      const won = props.vote === side;
      const body = () => {
        if (answer === undefined) {
          return h.p.class(css(web.answerBody, web.answerPlaceholder)).children(l.idleBody);
        }
        if (answer.status === 'error') {
          return h.p.class(css(web.answerBody, web.answerFailed)).children(l.failedBody);
        }
        return h.p
          .class(css(web.answerBody))
          .children(
            answer.text,
            answer.status === 'writing'
              ? h.span.key('caret').attr('aria-hidden', 'true').class(css(web.caret))
              : undefined,
          );
      };
      return h.section
        .key(`card-${letter}`)
        .attr('aria-label', fill(l.answer, { side: letter }))
        .attr('aria-busy', answer?.status === 'thinking' ? 'true' : undefined)
        .class(css(web.answerCard, won && web.answerCardWon))
        .children(
          h.header.class(css(web.answerHeader)).children(
            h.span.class(css(web.answerLead)).children(
              h.span.class(css(web.answerLetter)).children(letter),
              answer !== undefined && v.revealed
                ? h.span.class(css(web.modelBadge)).children(
                    h.span
                      .attr('aria-hidden', 'true')
                      .class(css(web.dot))
                      .style({ backgroundColor: fillOf(v.slotOf(answer.modelId)) }),
                    h.span.class(css(blockChromeWeb.truncate)).children(v.nameOf(answer.modelId)),
                  )
                : h.span.class(css(web.mutedLabel)).children(l.hiddenModel),
            ),
            h.span.class(css(web.mutedLabel)).children(v.statusText(answer)),
          ),
          body(),
        );
    };

    const voteButton = (vote: 'a' | 'b' | 'tie', label: string) => {
      const loading = props.votePending && model.pressed === vote;
      return Button(h, {
        variant: 'secondary',
        label,
        disabled: !v.canVote && !loading,
        loading,
        loadingLabel: l.voting,
        onPress: Message.Voted({ vote }),
      }).key(`vote-${vote}`);
    };

    const leaderboard = () =>
      h.ol
        .attr('aria-label', l.leaderboard)
        .class(css(web.leaderboard))
        .children(
          v.ranked.map((s, i) =>
            h.li
              .key(`rank-${s.modelId}`)
              .attr('aria-label', v.rankLabel(s))
              .class(css(web.rankRow))
              .children(
                h.span
                  .attr('aria-hidden', 'true')
                  .class(css(web.rankNum))
                  .children(String(i + 1)),
                h.span
                  .attr('aria-hidden', 'true')
                  .class(css(web.rankLead))
                  .children(
                    h.span
                      .class(css(web.rankName, blockChromeWeb.truncate))
                      .children(v.nameOf(s.modelId)),
                    h.span.class(css(web.barTrack)).children(
                      h.span.class(css(web.barFill)).style({
                        width: `${v.barShare(s.rating)}%`,
                        backgroundColor: fillOf(v.slotOf(s.modelId)),
                      }),
                    ),
                  ),
                h.span
                  .attr('aria-hidden', 'true')
                  .class(css(web.rankScore, blockChromeWeb.tabular))
                  .children(
                    RollingNumber(h, { key: `rating-${s.modelId}`, text: v.rating(s.rating) }),
                  ),
              ),
          ),
        );

    const aside = h.aside.class(css(web.aside)).children(
      h.div.class(css(web.asideHead)).children(
        h.h2
          .attr('id', h.id('arena-title'))
          .class(css(web.asideTitle))
          .children(Icon(h, { icon: Scale, size: 16, color: 'var(--accent)' }), props.title),
        props.subtitle === ''
          ? undefined
          : h.p.class(css(blockChrome.subtitle)).children(props.subtitle),
      ),
      StatusBody(h, {
        status: props.status,
        errorMessage: props.errorMessage,
        retry: props.canRetry ? Message.Retried() : undefined,
        empty: props.empty,
        isEmpty: props.standings.length === 0,
        labels: l,
        rows: 5,
        ready: leaderboard,
      }),
      h.label.class(css(web.hideRow)).children(
        l.hideNames,
        Switch(h, {
          key: 'arena-hide',
          checked: model.hide,
          onCheckedChange: (hide) => Message.HideChanged({ hide }),
        }),
      ),
    );

    const main = h.div.class(css(web.main)).children(
      h.form
        .class(css(web.form))
        .on('submit', Message.Ran(), { preventDefault: true })
        .children(
          Field(h, {
            label: l.prompt,
            className: css(web.inputWrap),
            children: Input(h)
              .attrs({
                autocomplete: 'off',
                placeholder: l.placeholder,
                readonly: live ? '' : undefined,
              })
              .value(model.prompt)
              .on('input', ({ value }: { readonly value: string }) => Message.Typed({ value })),
          }),
          Button(h, {
            variant: 'primary',
            icon: live ? Square : Play,
            label: live ? l.stop : l.run,
            disabled: !live && model.prompt.trim() === '',
            onPress: live ? Message.Stopped() : Message.Ran(),
          })
            .key('arena-run')
            .attr('title', live ? l.stopHint : undefined),
        ),
      props.presets.length === 0
        ? undefined
        : h.div
            .attrs({ role: 'group', 'aria-label': l.examples })
            .class(css(web.presets))
            .children(
              props.presets.map((p, i) =>
                h.button
                  .key(`preset-${i}`)
                  .attrs({
                    type: 'button',
                    'aria-pressed': model.prompt === p.prompt ? 'true' : 'false',
                  })
                  .disabled(live)
                  .class(
                    css(
                      web.presetBtn,
                      model.prompt === p.prompt && web.presetBtnOn,
                      blockChromeWeb.interactive,
                      blockChromeWeb.buttonReset,
                      live && blockChrome.disabled,
                    ),
                  )
                  .on('click', Message.Preset({ index: i }))
                  .children(p.label),
              ),
            ),
      h.div.class(css(web.cardsGrid)).children(card('a'), card('b')),
      h.div.class(css(web.actionsRow)).children(
        Button(h, {
          variant: 'ghost',
          icon: RotateCcw,
          label: l.runAgain,
          disabled: round === null || live,
          onPress: Message.Ran(),
        }).key('arena-again'),
        props.vote === null
          ? h.div
              .attrs({ role: 'group', 'aria-label': l.vote })
              .class(css(web.voteGroup))
              .children(
                voteButton('a', l.aBetter),
                voteButton('tie', l.tie),
                voteButton('b', l.bBetter),
              )
          : Button(h, {
              variant: 'secondary',
              label: l.nextRound,
              onPress: Message.NextRound(),
            }).key('arena-next'),
      ),
      h.p.class(css(web.verdict)).children(v.verdict),
      h.p.attr('role', 'status').class(css(blockChromeWeb.srOnly)).children(v.announcement),
    );

    return h.section
      .attr('aria-labelledby', h.id('arena-title'))
      .attr('data-phase', phase)
      .class(css(blockChrome.card, web.root), props.className)
      .on(
        'keydown',
        ({ key }: { readonly key: string }) =>
          key === 'Escape' && live ? Message.Stopped() : undefined,
        { preventDefault: false },
      )
      .children(h.div.class(css(web.shell)).children(aside, main));
  },
});

/**
 * Model arena: send one prompt to two hidden models, vote for the better
 * answer, then see who wrote each. The caller runs the round and keeps the
 * leaderboard.
 */
export function BlockModelArena<M>(h: Html.H<M>, options: BlockModelArenaOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: blockModelArenaProps(options),
    onEmit: blockModelArenaEmit(options),
  });
}
