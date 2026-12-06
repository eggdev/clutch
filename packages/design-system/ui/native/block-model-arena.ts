import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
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
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Button } from '@repo/design-system/ui/native/button';
import { Icon } from '@repo/design-system/ui/native/icon';
import { Input } from '@repo/design-system/ui/native/input';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { Switch } from '@repo/design-system/ui/native/switch';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Play, RotateCcw, Scale } from 'lucide';

const Control = Native.component({ ...blockModelArenaSpec, reads: nativeThemeReads }).make({
  ...blockModelArenaState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { live, started, slots, revealed, ranked, barWidth, statusText, bodyText, verdict } =
      blockModelArenaView(model);

    const bodyTextStyle = {
      fontFamily: nativeMetrics.fontFamily,
      fontSize: 14,
      lineHeight: 20,
      color: theme.fg,
    };
    const smallMuted = {
      fontFamily: nativeMetrics.fontFamily,
      fontSize: 12,
      lineHeight: 16,
      color: theme.fgMuted,
    };

    const card = (side: 0 | 1) => {
      const slot: ArenaSlot = slots[side];
      const letter = side === 0 ? 'A' : 'B';
      const won =
        model.vote !== '' && model.vote !== 'tie' && (model.vote === 'a') === (side === 0);
      const mdl = modelOf(slot.id);
      return h.view
        .key(`card-${letter}`)
        .prop('accessibilityLabel', `Answer ${letter}`)
        .style({
          minHeight: 160,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: won ? theme.accent : theme.line,
          backgroundColor: won ? theme.panelTint : 'transparent',
          overflow: 'hidden',
        })
        .children(
          h.view
            .style({
              height: 36,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingHorizontal: 12,
              borderBottomWidth: 1,
              borderColor: theme.line,
            })
            .children(
              h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
                h.text
                  .style({ ...smallMuted, fontWeight: '600', color: theme.fg })
                  .children(letter),
                revealed
                  ? h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 6 }).children(
                      h.view.style({
                        width: 8,
                        height: 8,
                        borderRadius: 4,
                        backgroundColor: nativeColor(mdl.dot),
                      }),
                      h.text.style({ ...bodyTextStyle, fontWeight: '500' }).children(mdl.name),
                    )
                  : h.text.style(smallMuted).children('Hidden model'),
              ),
              h.text.style(smallMuted).children(statusText(slot)),
            ),
          h.text
            .style({
              fontFamily: nativeMetrics.fontFamily,
              fontSize: started ? 15 : 14,
              lineHeight: 22,
              color: started ? theme.fg : theme.fgMuted,
              padding: 12,
            })
            .children(bodyText(slot)),
        );
    };

    const voteButton = (side: 'a' | 'b' | 'tie', label: string) =>
      Pressable(h, {
        onPress: Message.Voted({ side }),
        props: { disabled: model.phase !== 'done', pressedStyle: { opacity: 0.85 } },
      })
        .key(`vote-${side}`)
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', label)
        .prop('accessibilityState', { disabled: model.phase !== 'done' })
        .style({
          height: 32,
          paddingHorizontal: 12,
          borderRadius: 6,
          backgroundColor: theme.press,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: model.phase === 'done' ? 1 : 0.45,
        })
        .children(h.text.style({ ...bodyTextStyle, fontWeight: '600' }).children(label));

    return h.view
      .key('model-arena')
      .prop('accessibilityLabel', 'Model arena')
      .style(chrome.card.view)
      .children(
        h.view
          .style({ padding: 16, gap: 14, borderBottomWidth: 1, borderColor: theme.line })
          .children(
            h.view
              .style({ gap: 4 })
              .children(
                h.view
                  .style({ flexDirection: 'row', alignItems: 'center', gap: 8 })
                  .children(
                    Icon(h, { icon: Scale, size: 16, color: theme.accent }),
                    h.text
                      .prop('accessibilityRole', 'header')
                      .style(chrome.title.text)
                      .children('Model arena'),
                  ),
                h.text.style(chrome.subtitle.text).children('Fernhill staff votes, this month'),
              ),
            h.view
              .prop('accessibilityLabel', 'Leaderboard')
              .style({ gap: 4 })
              .children(
                ranked.map((s, i) => {
                  const mdl = modelOf(s.id);
                  return h.view
                    .key(`rank-${s.id}`)
                    .prop(
                      'accessibilityLabel',
                      `${mdl.name}, rating ${withCommas(s.rating)}, ${s.votes} votes`,
                    )
                    .style({
                      height: 28,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 10,
                    })
                    .children(
                      h.text
                        .style({ ...smallMuted, width: 16, textAlign: 'center' })
                        .children(String(i + 1)),
                      h.text
                        .prop('numberOfLines', 1)
                        .style({ ...bodyTextStyle, fontWeight: '500', flex: 1 })
                        .children(mdl.name),
                      h.view.style({ width: 32 }).children(
                        h.view.style({
                          height: 4,
                          width: barWidth(s.rating),
                          borderRadius: 2,
                          backgroundColor: nativeColor(mdl.dot),
                        }),
                      ),
                      h.text
                        .style({
                          ...bodyTextStyle,
                          fontWeight: '500',
                          fontVariant: ['tabular-nums'],
                          minWidth: 44,
                          textAlign: 'right',
                        })
                        .children(
                          RollingNumber(h, {
                            key: `rating-${s.id}`,
                            text: withCommas(s.rating),
                          }),
                        ),
                    );
                }),
              ),
            h.view
              .style({
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
              })
              .children(
                h.text.style(bodyTextStyle).children('Hide model names until I vote'),
                Switch(h, {
                  key: 'arena-hide',
                  checked: model.hide,
                  onCheckedChange: (hide) => Message.HideChanged({ hide }),
                  label: 'Hide model names until I vote',
                }),
              ),
          ),
        h.view.style({ padding: 16, gap: 12 }).children(
          h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 10 }).children(
            Input(h, { disabled: live })
              .prop('accessibilityLabel', 'Prompt')
              .prop('placeholder', 'Write a prompt for both models')
              .style({ flex: 1, height: 40 })
              .value(model.prompt)
              .on('input', ({ value }: { readonly value: string }) => Message.Typed({ value })),
            Button(h, {
              variant: 'default',
              disabled: !live && model.prompt.trim() === '',
              onPress: live ? Message.Stopped() : Message.Ran(),
            })
              .key('arena-run')
              .prop('accessibilityLabel', live ? 'Stop' : 'Run')
              .children(
                live
                  ? h.view.style({
                      width: 10,
                      height: 10,
                      borderRadius: 2,
                      backgroundColor: theme.onAccent,
                    })
                  : Icon(h, { icon: Play, size: 14, color: theme.onAccent }),
                live ? 'Stop' : 'Run',
              ),
          ),
          h.view
            .prop('accessibilityLabel', 'Example prompts')
            .style({ flexDirection: 'row', flexWrap: 'wrap', gap: 8 })
            .children(
              ARENA_PRESETS.map((p, i) => {
                const matched = model.prompt === p.prompt;
                return Pressable(h, {
                  onPress: Message.Preset({ index: i }),
                  props: { disabled: live, pressedStyle: { opacity: 0.85 } },
                })
                  .key(`preset-${i}`)
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'button')
                  .prop('accessibilityLabel', p.label)
                  .prop('accessibilityState', { selected: matched, disabled: live })
                  .style({
                    height: 32,
                    paddingHorizontal: 12,
                    borderRadius: 8,
                    borderWidth: 1,
                    borderColor: theme.line,
                    backgroundColor: matched ? theme.press : 'transparent',
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: live ? 0.5 : 1,
                  })
                  .children(
                    h.text
                      .style({
                        ...bodyTextStyle,
                        fontWeight: '600',
                        color: matched ? theme.fgMuted : theme.fg,
                      })
                      .children(p.label),
                  );
              }),
            ),
          card(0),
          card(1),
          h.view
            .style({
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            })
            .children(
              Button(h, {
                variant: 'ghost',
                disabled: !started || live,
                onPress: Message.Ran(),
              })
                .key('arena-retry')
                .children(Icon(h, { icon: RotateCcw, size: 16, color: theme.fg }), 'Retry'),
              model.vote === ''
                ? h.view
                    .prop('accessibilityLabel', 'Vote')
                    .style({ flexDirection: 'row', alignItems: 'center', gap: 8 })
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
          verdict === ''
            ? undefined
            : h.text.style({ ...bodyTextStyle, color: theme.fgMuted }).children(verdict),
        ),
      );
  },
});

/**
 * Model arena: send one prompt to two hidden models, vote for the better answer,
 * then see who wrote each.
 */
export function BlockModelArena<M>(h: ThemedH<M>, options: BlockModelArenaOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.className === undefined ? {} : { className: options.className }),
      ...(options.wordMs === undefined ? {} : { wordMs: options.wordMs }),
    },
  });
}
