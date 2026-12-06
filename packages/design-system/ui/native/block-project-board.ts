import * as Native from '@effect/ui-native/Native';
import { hueColors } from '@repo/design-system/ui/block-colors';
import { STAGES } from '@repo/design-system/ui/block-project-board-data';
import type { BlockProjectBoardOptions } from '@repo/design-system/ui/block-project-board-options';
import {
  BlockProjectBoardMessage as Message,
  blockProjectBoardSpec,
  blockProjectBoardState,
  blockProjectBoardView,
} from '@repo/design-system/ui/block-project-board-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Button } from '@repo/design-system/ui/native/button';
import { Icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import {
  nativeAddForm,
  nativeAvatarRow,
  nativePillSwitch,
  nativeTaskCard,
} from '@repo/design-system/ui/native/internal/block-project-board-views';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Plus } from 'lucide';

const Control = Native.component({ ...blockProjectBoardSpec, reads: nativeThemeReads }).make({
  ...blockProjectBoardState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const sp = nativeMetrics.spacing;
    const { total, done, fraction, visible } = blockProjectBoardView(model);

    const column = (stage: number) => {
      const tasks = visible.filter((t) => t.stage === stage);
      return h.view
        .key(`stage-${stage}`)
        .style({ flexDirection: 'column', gap: sp * 2 })
        .children(
          h.view
            .style({
              flexDirection: 'row',
              alignItems: 'center',
              gap: sp * 2,
              paddingHorizontal: sp,
            })
            .children(
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: nativeMetrics.textLabel,
                  fontWeight: '500',
                  color: theme.fg,
                })
                .children(STAGES[stage] ?? ''),
              h.view
                .style({
                  borderRadius: nativeMetrics.radiusPill,
                  borderWidth: 1,
                  borderStyle: 'solid',
                  borderColor: theme.line,
                  paddingHorizontal: 6,
                })
                .children(
                  h.text
                    .style({
                      fontFamily: nativeMetrics.fontFamily,
                      fontSize: nativeMetrics.textCaption,
                      fontVariant: ['tabular-nums'],
                      color: theme.fgMuted,
                    })
                    .children(String(tasks.length)),
                ),
            ),
          stage === 0 && model.adding ? nativeAddForm(h, theme, model.draft) : undefined,
          h.view
            .style({
              flexDirection: 'column',
              gap: sp * 2,
              minHeight: sp * 16,
              borderRadius: sp * 3,
              ...(tasks.length === 0
                ? { borderWidth: 1, borderStyle: 'dashed', borderColor: theme.line }
                : {}),
            })
            .children(tasks.map((task) => nativeTaskCard(h, theme, task))),
        );
    };

    return h.view
      .prop('accessible', true)
      .prop('accessibilityLabel', 'Booking sprint 14')
      .style(chrome.card.view)
      .children(
        h.view
          .style({
            flexDirection: 'column',
            gap: sp * 3,
            paddingHorizontal: sp * 5,
            paddingVertical: sp * 4,
            borderBottomWidth: 1,
            borderStyle: 'solid',
            borderColor: theme.line,
          })
          .children(
            h.view
              .style({
                flexDirection: 'row',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: sp * 3,
              })
              .children(
                h.view
                  .style({ flexDirection: 'column' })
                  .children(
                    h.text.style(chrome.title.text).children('Booking sprint 14'),
                    h.text
                      .style(chrome.subtitle.text)
                      .children(
                        RollingNumber(h, { key: 'points-done', text: String(done) }),
                        ` of ${total} points done this sprint`,
                      ),
                  ),
                h.view
                  .style({
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: sp * 3,
                  })
                  .children(
                    nativeAvatarRow(h, theme),
                    nativePillSwitch(h, theme, model.filter, (value) =>
                      Message.Filtered({ value }),
                    ),
                    Button(h, {
                      size: 'sm',
                      onPress: Message.OpenedAdd(),
                    })
                      .prop('accessibilityLabel', 'Add task')
                      .children(
                        Icon(h, { icon: Plus, size: 16, color: theme.onAccent }),
                        'Add task',
                      ),
                  ),
              ),
            h.view
              .prop('accessible', true)
              .prop('accessibilityRole', 'progressbar')
              .prop('accessibilityLabel', 'Sprint points done')
              .prop('accessibilityValue', { min: 0, max: 100, now: Math.round(fraction * 100) })
              .style({
                width: '100%',
                height: 6,
                borderRadius: nativeMetrics.radiusPill,
                overflow: 'hidden',
                backgroundColor: theme.press,
              })
              .children(
                h.view.style({
                  width: `${Math.round(fraction * 100)}%`,
                  height: 6,
                  borderRadius: nativeMetrics.radiusPill,
                  backgroundColor: nativeColor(hueColors.green.fill),
                }),
              ),
          ),
        h.view
          .style({ flexDirection: 'column', gap: sp * 4, padding: sp * 4 })
          .children(STAGES.map((_, i) => column(i))),
      );
  },
});

export function BlockProjectBoard<M>(h: ThemedH<M>, options: BlockProjectBoardOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
