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
import { Button } from '@repo/design-system/ui/web/button';
import { Icon } from '@repo/design-system/ui/web/icon';
import { blockCatchUpWeb as web } from '@repo/design-system/ui/web/internal/block-catch-up.stylex';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ArrowUpRight, Check, RotateCcw, Sparkles } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(blockCatchUpSpec).make({
  ...blockCatchUpState,
  view: (h, model) => {
    const { running, idle, items, shown, listed, range, readCount, toolsRead, title, footerText } =
      blockCatchUpView(model);

    const rangeTabs = h.div
      .attr('role', 'group')
      .attr('aria-label', 'Range')
      .class(css(web.rangeGroup))
      .children(
        RANGES.map((r, i) =>
          h.button
            .key(`range-${i}`)
            .attr('type', 'button')
            .attr('aria-pressed', model.range === i ? 'true' : 'false')
            .class(
              css(
                blockChromeWeb.interactive,
                web.rangeBtn,
                model.range === i && web.rangeBtnActive,
              ),
            )
            .on('click', Message.Range({ index: i }))
            .children(r.label),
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
      return h.li
        .key(`tool-${t.id}`)
        .class(css(web.toolCard))
        .children(
          h.span
            .attr('aria-hidden', 'true')
            .class(css(web.toolBadge))
            .style({ backgroundColor: t.bg, color: t.fg })
            .children(t.letter),
          h.span
            .class(css(web.toolMeta))
            .children(
              h.span.class(css(web.toolName)).children(t.id),
              h.span.class(css(web.toolState)).children(toolStatus),
            ),
        );
    };

    const intro = h.div
      .key('intro')
      .class(css(web.intro))
      .children(
        h.p
          .class(css(web.introLead))
          .children(
            idle
              ? `The assistant reads your connected tools for the last ${range.phrase} and ranks what needs you first.`
              : `Reading your connected tools for the last ${range.phrase}.`,
          ),
        h.ul
          .attr('aria-label', 'Connected tools')
          .class(css(web.toolsGrid))
          .children(TOOLS.map(toolCard)),
        h.div.class(css(web.goWrap)).children(
          idle
            ? Button(h, { variant: 'default', className: css(web.goBtn) })
                .key('go')
                .attr('type', 'button')
                .on('click', Message.Started())
                .children(Icon(h, { icon: Sparkles, size: 16 }), 'Catch me up')
            : null,
        ),
      );

    const row = (u: CatchUpUpdate, i: number) => {
      const words = shown[i] ?? 0;
      const tokens = tokenize(u.text);
      const finished = words === tokens.length;
      const tool = TOOLS.find((t) => t.id === u.tool) ?? TOOLS[0];
      const isRead = model.read.includes(u.id);
      return h.li
        .key(`update-${u.id}`)
        .class(css(web.row))
        .children(
          h.span
            .attr('aria-hidden', 'true')
            .class(css(web.toolBadge, web.rowBadge))
            .style({ backgroundColor: tool.bg, color: tool.fg })
            .children(tool.letter),
          h.div.class(css(web.rowMain)).children(
            h.p
              .class(css(web.rowText, isRead && web.rowTextRead))
              .children(
                tokens.slice(0, words).join(''),
                running && !finished
                  ? h.span.key('caret').attr('aria-hidden', 'true').class(css(web.caret))
                  : null,
              ),
            h.div.class(css(web.rowMeta, !finished && web.rowMetaHidden)).children(
              h.span.class(css(web.avatars)).children(
                u.people.map((p, j) => {
                  const hue = HUE_COLORS[p.hue];
                  return h.span
                    .key(p.name)
                    .attr('aria-hidden', 'true')
                    .class(css(web.avatar, j > 0 && web.avatarOverlap))
                    .style({ backgroundColor: hue.bg, color: hue.fg })
                    .children(initials(p.name));
                }),
              ),
              h.span.class(css(web.metaText)).children(u.meta),
            ),
          ),
          h.div.class(css(web.rowActions, !finished && web.rowActionsHidden)).children(
            Button(h, { variant: 'ghost', size: 'icon-sm' })
              .attr('type', 'button')
              .attr('aria-label', `Open ${u.meta}`)
              .attr('tabindex', finished ? undefined : '-1')
              .on('click', Message.Opened({ id: u.id }))
              .children(
                Icon(h, {
                  icon: ArrowUpRight,
                  size: 14,
                  className: css(web.iconOpen) ?? '',
                }),
              ),
            Button(h, { variant: 'ghost', size: 'icon-sm' })
              .attr('type', 'button')
              .attr('aria-label', isRead ? `Mark ${u.meta} unread` : `Mark ${u.meta} read`)
              .attr('aria-pressed', isRead ? 'true' : 'false')
              .attr('tabindex', finished ? undefined : '-1')
              .on('click', Message.Read({ id: u.id }))
              .children(
                Icon(h, {
                  icon: Check,
                  size: 14,
                  className: css(isRead ? web.iconRead : web.iconUnread) ?? '',
                }),
              ),
          ),
        );
    };

    const sections = RANKS.map((r) => ({
      r,
      rows: items.map((u, i) => ({ u, i })).filter(({ u }) => u.rank === r.id),
    })).filter((s) => s.rows.length > 0 && s.rows.some(({ i }) => (shown[i] ?? 0) > 0));

    const list = h.div
      .key('list')
      .class(css(web.list))
      .attr('tabindex', '0')
      .attr('aria-label', 'Updates')
      .children(
        sections.map(({ r, rows }) =>
          h.section
            .key(`rank-${r.id}`)
            .class(css(web.section))
            .attr('aria-label', r.label)
            .children(
              h.h3
                .class(css(web.sectionHead))
                .children(
                  h.span
                    .attr('aria-hidden', 'true')
                    .class(css(web.sectionDot))
                    .style({ backgroundColor: r.color }),
                  r.label,
                  h.span
                    .class(css(web.sectionCount))
                    .children(String(rows.filter(({ i }) => (shown[i] ?? 0) > 0).length)),
                ),
              h.ul
                .class(css(web.rowsList))
                .children(rows.filter(({ i }) => (shown[i] ?? 0) > 0).map(({ u, i }) => row(u, i))),
            ),
        ),
      );

    let footerActions = null;
    if (!idle) {
      footerActions = running
        ? Button(h, { variant: 'outline', className: css(web.footerBtn) })
            .key('stop')
            .attr('type', 'button')
            .attr('aria-label', 'Stop reading')
            .on('click', Message.Stopped())
            .children(h.span.attr('aria-hidden', 'true').class(css(web.stopGlyph)), 'Stop')
        : h.div
            .key('after')
            .class(css(web.footerActions))
            .children(
              Button(h, { variant: 'ghost', className: css(web.footerBtn) })
                .attr('type', 'button')
                .on('click', Message.Started())
                .children(Icon(h, { icon: RotateCcw, size: 14 }), 'Read again'),
              Button(h, { variant: 'outline', className: css(web.footerBtn) })
                .attr('type', 'button')
                .attr('aria-disabled', readCount === items.length ? 'true' : undefined)
                .on('click', Message.AllRead())
                .children('Mark all as read'),
            );
    }

    return h.section
      .class(css(web.root), h.props.className)
      .attr('aria-label', 'Catch up digest')
      .on('keydown', ({ key }) => {
        let msg: typeof Message.Type | undefined;
        if (key === 'Escape' && running) {
          msg = Message.Stopped();
        }
        return msg;
      })
      .children(
        h.div
          .class(css(web.header))
          .children(
            h.div.children(
              h.h2.class(css(web.title)).children(title),
              h.p.class(css(web.subtitle)).children('Fernhill, Harbour Street clinic'),
            ),
            rangeTabs,
          ),
        h.div.class(css(web.body)).children(listed ? list : intro),
        h.div
          .class(css(web.footer))
          .children(
            h.p.attr('role', 'status').class(css(web.footerStatus)).children(footerText),
            footerActions,
          ),
      );
  },
});

/** Ranked catch-up digest that reads connected tools and streams updates. */
export function BlockCatchUp<M>(h: Html.H<M>, options: BlockCatchUpOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
