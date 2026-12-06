import * as Native from '@effect/ui-native/Native';
import {
  HUE_COLORS,
  RANGES,
  RANKS,
  TOOLS,
  UPDATES,
  initials,
  tokenize,
} from '@repo/design-system/ui/block-catch-up-data';
import type { CatchUpUpdate } from '@repo/design-system/ui/block-catch-up-data';
import type { BlockCatchUpOptions } from '@repo/design-system/ui/block-catch-up-options';
import {
  BlockCatchUpMessage as Message,
  blockCatchUpSpec,
  blockCatchUpState,
  blockCatchUpView,
} from '@repo/design-system/ui/block-catch-up-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Button } from '@repo/design-system/ui/native/button';
import { Icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ArrowUpRight, Check, RotateCcw, Sparkles } from 'lucide';

const Control = Native.component({ ...blockCatchUpSpec, reads: nativeThemeReads }).make({
  ...blockCatchUpState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { running, idle, items, shown, listed, range, readCount, toolsRead, title, footerText } =
      blockCatchUpView(model);

    const bodyText = {
      fontFamily: nativeMetrics.fontFamily,
      fontSize: 14,
      lineHeight: 20,
      color: theme.fg,
    };
    const mutedText = { ...bodyText, color: theme.fgMuted };
    const smallMuted = {
      fontFamily: nativeMetrics.fontFamily,
      fontSize: 12,
      lineHeight: 16,
      color: theme.fgMuted,
    };

    const rangeTabs = h.view
      .style({ flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap' })
      .children(
        RANGES.map((r, i) =>
          Button(h, {
            variant: model.range === i ? 'secondary' : 'ghost',
            size: 'sm',
            label: r.label,
            onPress: Message.Range({ index: i }),
          }).key(`range-${i}`),
        ),
      );

    const toolCard = (t: (typeof TOOLS)[number], i: number) => {
      const count =
        items.length === 0
          ? 0
          : UPDATES.filter((u) => u.tool === t.id && u.age <= range.days).length;
      const reading = running && i === toolsRead && !listed;
      const waiting = running && i > toolsRead && !listed;
      let toolStatus = `${count} updates`;
      if (reading) {
        toolStatus = 'Reading...';
      } else if (waiting) {
        toolStatus = 'Waiting';
      }
      return h.view
        .key(`tool-${t.id}`)
        .style({
          width: '48%',
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          borderRadius: 8,
          borderWidth: 1,
          borderStyle: 'solid',
          borderColor: theme.line,
          backgroundColor: theme.bg,
          paddingHorizontal: 12,
          paddingVertical: 10,
        })
        .children(
          h.view
            .style({
              width: 28,
              height: 28,
              borderRadius: 6,
              backgroundColor: nativeColor(t.bg),
              alignItems: 'center',
              justifyContent: 'center',
            })
            .children(
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: 12,
                  fontWeight: '500',
                  color: nativeColor(t.fg),
                })
                .children(t.letter),
            ),
          h.view
            .style({ flex: 1, minWidth: 0 })
            .children(
              h.text.style(bodyText).children(t.id),
              h.text.style(smallMuted).children(toolStatus),
            ),
        );
    };

    const intro = h.view.style({ padding: 20, gap: 16 }).children(
      h.text
        .style(mutedText)
        .children(
          idle
            ? `The assistant reads your connected tools for the last ${range.phrase} and ranks what needs you first.`
            : `Reading your connected tools for the last ${range.phrase}.`,
        ),
      h.view
        .style({ flexDirection: 'row', flexWrap: 'wrap', gap: 10 })
        .children(TOOLS.map(toolCard)),
      idle
        ? Button(h, {
            variant: 'default',
            label: 'Catch me up',
            onPress: Message.Started(),
          }).children(Icon(h, { icon: Sparkles, size: 16, color: theme.onAccent }))
        : null,
    );

    const row = (u: CatchUpUpdate, i: number) => {
      const words = shown[i] ?? 0;
      const tokens = tokenize(u.text);
      const finished = words === tokens.length;
      const tool = TOOLS.find((t) => t.id === u.tool) ?? TOOLS[0];
      const isRead = model.read.includes(u.id);
      return h.view
        .key(`update-${u.id}`)
        .style({ flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 8 })
        .children(
          h.view
            .style({
              width: 28,
              height: 28,
              borderRadius: 6,
              backgroundColor: nativeColor(tool.bg),
              alignItems: 'center',
              justifyContent: 'center',
              marginTop: 2,
            })
            .children(
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: 12,
                  fontWeight: '500',
                  color: nativeColor(tool.fg),
                })
                .children(tool.letter),
            ),
          h.view.style({ flex: 1, minWidth: 0, gap: 6 }).children(
            h.text
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: 15,
                lineHeight: 20,
                color: isRead ? theme.fgMuted : theme.fg,
              })
              .children(tokens.slice(0, words).join('')),
            finished
              ? h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
                  h.view.style({ flexDirection: 'row', alignItems: 'center' }).children(
                    u.people.map((p, j) => {
                      const hue = HUE_COLORS[p.hue];
                      return h.view
                        .key(p.name)
                        .style({
                          width: 24,
                          height: 24,
                          borderRadius: 9999,
                          backgroundColor: nativeColor(hue.bg),
                          alignItems: 'center',
                          justifyContent: 'center',
                          marginLeft: j > 0 ? -6 : 0,
                        })
                        .children(
                          h.text
                            .style({
                              fontFamily: nativeMetrics.fontFamily,
                              fontSize: 10,
                              fontWeight: '600',
                              color: nativeColor(hue.fg),
                            })
                            .children(initials(p.name)),
                        );
                    }),
                  ),
                  h.text.style(smallMuted).children(u.meta),
                )
              : null,
          ),
          finished
            ? h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 4 }).children(
                Button(h, {
                  variant: 'ghost',
                  size: 'icon-sm',
                  label: `Open ${u.meta}`,
                  onPress: Message.Opened({ id: u.id }),
                }).children(Icon(h, { icon: ArrowUpRight, size: 14, color: theme.fg })),
                Button(h, {
                  variant: 'ghost',
                  size: 'icon-sm',
                  label: isRead ? `Mark ${u.meta} unread` : `Mark ${u.meta} read`,
                  onPress: Message.Read({ id: u.id }),
                }).children(
                  Icon(h, {
                    icon: Check,
                    size: 14,
                    color: isRead ? theme.successFg : theme.fgMuted,
                  }),
                ),
              )
            : null,
        );
    };

    const sections = RANKS.map((r) => ({
      r,
      rows: items.map((u, i) => ({ u, i })).filter(({ u }) => u.rank === r.id),
    })).filter((s) => s.rows.length > 0 && s.rows.some(({ i }) => (shown[i] ?? 0) > 0));

    const list = h.view.style({ paddingHorizontal: 20, paddingVertical: 12, gap: 12 }).children(
      sections.map(({ r, rows }) =>
        h.view
          .key(`rank-${r.id}`)
          .style({ gap: 4 })
          .children(
            h.view
              .style({ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 })
              .children(
                h.view.style({
                  width: 8,
                  height: 8,
                  borderRadius: 9999,
                  backgroundColor: nativeColor(r.color),
                }),
                h.text
                  .style({ ...smallMuted, fontWeight: '500' })
                  .children(`${r.label} ${rows.filter(({ i }) => (shown[i] ?? 0) > 0).length}`),
              ),
            rows.filter(({ i }) => (shown[i] ?? 0) > 0).map(({ u, i }) => row(u, i)),
          ),
      ),
    );

    let footerActions = null;
    if (!idle) {
      footerActions = running
        ? Button(h, {
            variant: 'outline',
            size: 'sm',
            label: 'Stop reading',
            onPress: Message.Stopped(),
          })
        : h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
            Button(h, {
              variant: 'ghost',
              size: 'sm',
              label: 'Read again',
              onPress: Message.Started(),
            }).children(Icon(h, { icon: RotateCcw, size: 14, color: theme.fg })),
            Button(h, {
              variant: 'outline',
              size: 'sm',
              label: 'Mark all as read',
              disabled: readCount === items.length,
              onPress: Message.AllRead(),
            }),
          );
    }

    return h.view.style(chrome.card.view).children(
      h.view
        .style({ ...chrome.header.view, flexWrap: 'wrap', gap: 12 })
        .children(
          h.view
            .style(chrome.headerLead.view)
            .children(
              h.text.style(chrome.title.text).children(title),
              h.text.style(chrome.subtitle.text).children('Fernhill, Harbour Street clinic'),
            ),
          rangeTabs,
        ),
      listed ? list : intro,
      h.view
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          borderTopWidth: 1,
          borderStyle: 'solid',
          borderColor: theme.line,
          paddingHorizontal: 20,
          paddingVertical: 10,
        })
        .children(
          h.text.prop('role', 'status').style(mutedText).children(footerText),
          footerActions,
        ),
    );
  },
});

/** Ranked catch-up digest that reads connected tools and streams updates. */
export function BlockCatchUp<M>(h: ThemedH<M>, options: BlockCatchUpOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
