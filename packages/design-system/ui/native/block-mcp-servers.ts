import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import {
  MCP_BUDGET,
  MCP_TONE_HEX,
  fmtMcpInt,
  mcpUsedTokens,
} from '@repo/design-system/ui/block-mcp-servers-data';
import type { BlockMcpServersOptions } from '@repo/design-system/ui/block-mcp-servers-options';
import {
  BlockMcpServersMessage as Message,
  blockMcpServersSpec,
  blockMcpServersState,
} from '@repo/design-system/ui/block-mcp-servers-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import {
  renderNativeMcpAddForm,
  renderNativeMcpServerRow,
} from '@repo/design-system/ui/native/internal/block-mcp-servers-parts';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Plus } from 'lucide';

const Control = Native.component({ ...blockMcpServersSpec, reads: nativeThemeReads }).make({
  ...blockMcpServersState,
  view: (h: ThemedH<typeof Message.Type>, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { servers } = model;
    const total = mcpUsedTokens(servers);
    const left = MCP_BUDGET - total;
    const toolsOn = servers
      .filter((s) => s.status === 'connected')
      .reduce((n, s) => n + s.tools.filter((t) => t.on).length, 0);
    const busy = servers.some((s) => s.status === 'connecting');

    const mutedText = {
      fontFamily: nativeMetrics.fontFamily,
      fontSize: 14,
      lineHeight: 20,
      color: theme.fgMuted,
    };

    return h.view.style(chrome.card.view).children(
      h.view
        .style({
          paddingBottom: 16,
          borderBottomWidth: 1,
          borderColor: theme.line,
        })
        .children(
          h.view.style({ ...chrome.header.view, borderBottomWidth: 0, paddingBottom: 0 }).children(
            h.view
              .style(chrome.headerLead.view)
              .children(
                h.text.style(chrome.title.text).children('Tool servers'),
                h.text.style(chrome.subtitle.text).children('What the front desk agent can reach'),
              ),
            Pressable(h, {
              onPress: model.adding ? Message.AddClose() : Message.AddOpen(),
              props: { pressedStyle: { opacity: 0.8 } },
            })
              .key('add')
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', 'Add server')
              .prop('accessibilityState', { expanded: model.adding })
              .style({ ...chrome.button.view, ...chrome.h8.view, ...chrome.ghost.view })
              .children(
                Icon(h, { icon: Plus, size: 16, color: theme.fgMuted }),
                h.text
                  .style({ ...chrome.button.text, ...chrome.ghost.text })
                  .children('Add server'),
              ),
          ),
          h.view
            .style({
              marginTop: 14,
              paddingHorizontal: 20,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
            })
            .children(
              h.text
                .style(mutedText)
                .children(
                  h.text
                    .style({ ...mutedText, color: theme.fg, fontWeight: '600' })
                    .children(RollingNumber(h, { key: 'tools-on', text: String(toolsOn) })),
                  ` ${toolsOn === 1 ? 'tool' : 'tools'} in use, `,
                  h.text
                    .style({ ...mutedText, color: theme.fg, fontWeight: '600' })
                    .children(RollingNumber(h, { key: 'tokens-used', text: fmtMcpInt(total) })),
                  ' tokens of context',
                ),
              h.text
                .style({ ...mutedText, fontSize: 13, fontVariant: ['tabular-nums'] })
                .children(`${fmtMcpInt(left)} left of ${fmtMcpInt(MCP_BUDGET)}`),
            ),
          h.view
            .style({
              marginHorizontal: 20,
              marginTop: 10,
              height: 10,
              flexDirection: 'row',
              gap: 2,
              opacity: busy ? 0.4 : 1,
            })
            .children(
              servers
                .filter((s) => s.status === 'connected')
                .map((s) => ({
                  s,
                  t: s.tools.filter((x) => x.on).reduce((n, x) => n + x.tokens, 0),
                }))
                .filter((x) => x.t > 0)
                .map(({ s, t }) =>
                  h.view.key(`seg-${s.id}`).style({
                    flexGrow: t,
                    height: '100%',
                    borderRadius: 2,
                    backgroundColor: nativeColor(MCP_TONE_HEX[s.tone]),
                    opacity: 0.8,
                  }),
                ),
            ),
          model.adding ? renderNativeMcpAddForm(h, model.draft, model.draftHost) : undefined,
        ),
      h.view
        .style({ paddingHorizontal: 20, paddingTop: 6, paddingBottom: 10 })
        .children(
          servers.map((s) => renderNativeMcpServerRow(h, s, model.open.includes(s.id), left)),
        ),
    );
  },
});

export function BlockMcpServers<M>(h: ThemedH<M>, options: BlockMcpServersOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
