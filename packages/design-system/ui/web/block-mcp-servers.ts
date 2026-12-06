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
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { Button } from '@repo/design-system/ui/web/button';
import { Icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import {
  renderMcpAddForm,
  renderMcpServerRow,
} from '@repo/design-system/ui/web/internal/block-mcp-servers-parts';
import { blockMcpServersWeb as web } from '@repo/design-system/ui/web/internal/block-mcp-servers.stylex';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Plus } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(blockMcpServersSpec).make({
  ...blockMcpServersState,
  view: (h, model) => {
    const { servers } = model;
    const total = mcpUsedTokens(servers);
    const left = MCP_BUDGET - total;
    const toolsOn = servers
      .filter((s) => s.status === 'connected')
      .reduce((n, s) => n + s.tools.filter((t) => t.on).length, 0);
    const busy = servers.some((s) => s.status === 'connecting');

    const onEscape = ({ key }: { readonly key: string }) => {
      let msg: typeof Message.Type | undefined;
      if (key === 'Escape' && (busy || model.adding)) {
        msg = Message.CancelAll();
      }
      return msg;
    };

    return h.section
      .class(css(blockChrome.card))
      .attr('aria-label', 'Tool servers')
      .on('keydown', onEscape, { preventDefault: false })
      .children(
        h.div.class(css(web.topBand)).children(
          h.div.class(css(blockChrome.header, web.headerNoBorder)).children(
            h.div
              .class(css(blockChrome.headerLead))
              .children(
                h.h2.class(css(blockChrome.title)).children('Tool servers'),
                h.p
                  .class(css(blockChrome.subtitle))
                  .children('What the front desk agent can reach'),
              ),
            Button(h, {
              variant: 'ghost',
              onPress: model.adding ? Message.AddClose() : Message.AddOpen(),
              className: css(blockChrome.h8),
            })
              .key('add')
              .attr('aria-expanded', model.adding ? 'true' : 'false')
              .on('keydown', onEscape, { preventDefault: false })
              .children(Icon(h, { icon: Plus, size: 16 }), 'Add server'),
          ),
          h.div
            .class(css(web.meterRow))
            .children(
              h.p
                .class(css(web.bodyText))
                .children(
                  h.span
                    .class(css(web.meterStrong))
                    .children(RollingNumber(h, { key: 'tools-on', text: String(toolsOn) })),
                  ` ${toolsOn === 1 ? 'tool' : 'tools'} in use, `,
                  h.span
                    .class(css(web.meterStrong))
                    .children(RollingNumber(h, { key: 'tokens-used', text: fmtMcpInt(total) })),
                  ' tokens of context',
                ),
              h.p
                .class(css(web.meterLeft))
                .children(`${fmtMcpInt(left)} left of ${fmtMcpInt(MCP_BUDGET)}`),
            ),
          h.div
            .attr('role', 'img')
            .attr('aria-label', `${fmtMcpInt(total)} of ${fmtMcpInt(MCP_BUDGET)} tokens used`)
            .class(css(web.meterBar, busy && web.meterBarBusy))
            .children(
              servers
                .filter((s) => s.status === 'connected')
                .map((s) => ({
                  s,
                  t: s.tools.filter((x) => x.on).reduce((n, x) => n + x.tokens, 0),
                }))
                .filter((x) => x.t > 0)
                .map(({ s, t }) =>
                  h.span
                    .key(`seg-${s.id}`)
                    .class(css(web.meterSeg))
                    .style({
                      width: `${(t / MCP_BUDGET) * 100}%`,
                      background: MCP_TONE_HEX[s.tone],
                    }),
                ),
            ),
          model.adding
            ? h.div
                .class(css(web.addWrap))
                .children(renderMcpAddForm(h, model.draft, model.draftHost, onEscape))
            : '',
        ),
        h.ul
          .attr('aria-label', 'Servers')
          .class(css(web.list))
          .children(
            servers.map((s) => renderMcpServerRow(h, s, model.open.includes(s.id), left, onEscape)),
          ),
        h.p.attr('role', 'status').class(css(blockChromeWeb.srOnly)).children(model.note),
      );
  },
});

export function BlockMcpServers<M>(h: Html.H<M>, options: BlockMcpServersOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
