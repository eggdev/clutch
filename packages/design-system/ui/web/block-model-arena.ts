import { ARENA_PRESETS, withCommas } from '@repo/design-system/ui/block-model-arena-data';
import type { ArenaSlot } from '@repo/design-system/ui/block-model-arena-data';
import type { BlockModelArenaOptions } from '@repo/design-system/ui/block-model-arena-options';
import {
  BlockModelArenaMessage as Message,
  blockModelArenaSpec,
  blockModelArenaState,
  blockModelArenaView,
} from '@repo/design-system/ui/block-model-arena-state';
import { modelOf } from '@repo/design-system/ui/block-reply-data';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { Button } from '@repo/design-system/ui/web/button';
import { Icon } from '@repo/design-system/ui/web/icon';
import { Input } from '@repo/design-system/ui/web/input';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockModelArenaWeb as web } from '@repo/design-system/ui/web/internal/block-model-arena.stylex';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { Switch } from '@repo/design-system/ui/web/switch';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Play, RotateCcw, Scale } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(blockModelArenaSpec).make({
  ...blockModelArenaState,
  view: (h, model) => {
    const {
      live,
      started,
      slots,
      revealed,
      ranked,
      barWidth,
      statusText,
      shownCount,
      bodyText,
      verdict,
      liveAnnouncement,
    } = blockModelArenaView(model);

    const card = (side: 0 | 1) => {
      const slot: ArenaSlot = slots[side];
      const letter = side === 0 ? 'A' : 'B';
      const won =
        model.vote !== '' && model.vote !== 'tie' && (model.vote === 'a') === (side === 0);
      const shown = shownCount(slot);
      const mdl = modelOf(slot.id);
      return h.section
        .key(`card-${letter}`)
        .attr('aria-label', `Answer ${letter}`)
        .class(css(web.answerCard, won && web.answerCardWon))
        .children(
          h.header
            .class(css(web.answerHeader))
            .children(
              h.span
                .class(css(web.answerLead))
                .children(
                  h.span.class(css(web.answerLetter)).children(letter),
                  revealed
                    ? h.span
                        .class(css(web.modelBadge))
                        .children(
                          h.span
                            .attr('aria-hidden', 'true')
                            .class(css(web.dot))
                            .style({ backgroundColor: mdl.dot }),
                          mdl.name,
                        )
                    : h.span.class(css(web.mutedLabel)).children('Hidden model'),
                ),
              h.span.class(css(web.mutedLabel)).children(statusText(slot)),
            ),
          h.p
            .class(css(web.answerBody, !started && web.answerPlaceholder))
            .children(
              bodyText(slot),
              live && shown < slot.units
                ? h.span.key('caret').attr('aria-hidden', 'true').class(css(web.caret))
                : undefined,
            ),
        );
    };

    const voteButton = (side: 'a' | 'b' | 'tie', label: string) =>
      h.button
        .key(`vote-${side}`)
        .attr('type', 'button')
        .disabled(model.phase !== 'done')
        .class(
          css(
            web.voteBtn,
            blockChromeWeb.interactive,
            blockChromeWeb.buttonReset,
            model.phase !== 'done' && blockChrome.disabled,
          ),
        )
        .on('click', Message.Voted({ side }))
        .children(label);

    const aside = h.aside.class(css(web.aside)).children(
      h.div
        .class(css(web.asideHead))
        .children(
          h.h2
            .class(css(web.asideTitle))
            .children(Icon(h, { icon: Scale, size: 16, color: 'var(--accent)' }), 'Model arena'),
          h.p.class(css(blockChrome.subtitle)).children('Fernhill staff votes, this month'),
        ),
      h.ol
        .attr('aria-label', 'Leaderboard')
        .class(css(web.leaderboard))
        .children(
          ranked.map((s, i) => {
            const mdl = modelOf(s.id);
            return h.li
              .key(`rank-${s.id}`)
              .attr('aria-label', `${mdl.name}, rating ${withCommas(s.rating)}, ${s.votes} votes`)
              .class(css(web.rankRow))
              .children(
                h.span.class(css(web.rankNum)).children(String(i + 1)),
                h.span.class(css(web.rankName, blockChromeWeb.truncate)).children(mdl.name),
                h.span
                  .attr('aria-hidden', 'true')
                  .class(css(web.barTrack))
                  .children(
                    h.span
                      .class(css(web.barFill))
                      .style({ width: `${barWidth(s.rating)}px`, backgroundColor: mdl.dot }),
                  ),
                h.span
                  .class(css(web.rankScore, blockChromeWeb.tabular))
                  .children(
                    RollingNumber(h, { key: `rating-${s.id}`, text: withCommas(s.rating) }),
                  ),
              );
          }),
        ),
      h.label.class(css(web.hideRow)).children(
        'Hide model names until I vote',
        Switch(h, {
          key: 'arena-hide',
          checked: model.hide,
          onCheckedChange: (hide) => Message.HideChanged({ hide }),
          attrs: { 'aria-label': 'Hide model names until I vote' },
        }),
      ),
    );

    const main = h.div.class(css(web.main)).children(
      h.form
        .class(css(web.form))
        .on('submit', Message.Ran(), { preventDefault: true })
        .children(
          Input(h, { className: css(web.inputWrap) })
            .attrs({
              'aria-label': 'Prompt',
              autocomplete: 'off',
              placeholder: 'Write a prompt for both models',
              readonly: live ? '' : undefined,
            })
            .value(model.prompt)
            .on('input', ({ value }: { readonly value: string }) => Message.Typed({ value })),
          Button(h, {
            variant: 'default',
            disabled: !live && model.prompt.trim() === '',
            onPress: live ? Message.Stopped() : Message.Ran(),
          })
            .key('arena-run')
            .attr('title', live ? 'Stop (Escape)' : undefined)
            .children(
              live
                ? h.span.attr('aria-hidden', 'true').class(css(web.stopGlyph))
                : Icon(h, { icon: Play, size: 14 }),
              live ? 'Stop' : 'Run',
            ),
        ),
      h.div
        .attrs({ role: 'group', 'aria-label': 'Example prompts' })
        .class(css(web.presets))
        .children(
          ARENA_PRESETS.map((p, i) => {
            const matched = model.prompt === p.prompt;
            return h.button
              .key(`preset-${i}`)
              .attrs({ type: 'button', 'aria-pressed': matched ? 'true' : 'false' })
              .disabled(live)
              .class(
                css(
                  web.presetBtn,
                  matched && web.presetBtnOn,
                  blockChromeWeb.interactive,
                  blockChromeWeb.buttonReset,
                  live && blockChrome.disabled,
                ),
              )
              .on('click', Message.Preset({ index: i }))
              .children(p.label);
          }),
        ),
      h.div.class(css(web.cardsGrid)).children(card(0), card(1)),
      h.div.class(css(web.actionsRow)).children(
        Button(h, {
          variant: 'ghost',
          disabled: !started || live,
          onPress: Message.Ran(),
        })
          .key('arena-retry')
          .children(Icon(h, { icon: RotateCcw, size: 16 }), 'Retry'),
        model.vote === ''
          ? h.div
              .attrs({ role: 'group', 'aria-label': 'Vote' })
              .class(css(web.voteGroup))
              .children(
                voteButton('a', 'A is better'),
                voteButton('tie', 'Tie'),
                voteButton('b', 'B is better'),
              )
          : Button(h, {
              variant: 'default',
              onPress: Message.NextRound(),
            })
              .key('arena-next')
              .children('Next round'),
      ),
      h.p.class(css(web.verdict)).children(verdict),
      h.p.attr('role', 'status').class(css(blockChromeWeb.srOnly)).children(liveAnnouncement),
    );

    return h.section
      .attr('aria-label', 'Model arena')
      .class(css(blockChrome.card, web.shell), h.props.className)
      .on(
        'keydown',
        ({ key }: { readonly key: string }) => {
          let msg: typeof Message.Type | undefined;
          if (key === 'Escape' && live) {
            msg = Message.Stopped();
          }
          return msg;
        },
        { preventDefault: false },
      )
      .children(aside, main);
  },
});

/**
 * Model arena: send one prompt to two hidden models, vote for the better answer,
 * then see who wrote each.
 */
export function BlockModelArena<M>(h: Html.H<M>, options: BlockModelArenaOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.className === undefined ? {} : { className: options.className }),
      ...(options.wordMs === undefined ? {} : { wordMs: options.wordMs }),
    },
  });
}
