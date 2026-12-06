import type { BlockActivityFeedOptions } from '@repo/design-system/ui/block-activity-feed-options';
import {
  BlockActivityFeedMessage as Message,
  blockActivityFeedSpec,
  blockActivityFeedState,
  blockActivityFeedView,
  dayHeading,
  FILTERS,
  hhmm,
  initialsOf,
  KIND_ICONS,
  kindBadge,
  personTint,
  plural,
  UNREAD_DOT,
} from '@repo/design-system/ui/block-activity-feed-state';
import type { FeedEvent } from '@repo/design-system/ui/block-activity-feed-state';
import type { Hue } from '@repo/design-system/ui/block-colors';
import { blockActivityFeed } from '@repo/design-system/ui/styles/block-activity-feed';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { Icon } from '@repo/design-system/ui/web/icon';
import { blockActivityFeedWeb as web } from '@repo/design-system/ui/web/internal/block-activity-feed.stylex';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockPillTabs } from '@repo/design-system/ui/web/internal/block-pill-tabs';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ArrowUp, Check, ChevronDown } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(blockActivityFeedSpec).make({
  ...blockActivityFeedState,
  view: (h, model) => {
    const { events: _events, pending, unread, count, shown, days } = blockActivityFeedView(model);

    const avatar = (name: string, hue: Hue, extra?: stylex.StyleXStyles) => {
      const tint = personTint(hue);
      return h.span
        .attr('aria-hidden', 'true')
        .class(css(blockActivityFeed.avatar, extra))
        .style({ backgroundColor: tint.background, color: tint.ink })
        .children(initialsOf(name));
    };

    const row = (e: FeedEvent) => {
      const badge = kindBadge(e.kind);
      const open = model.open === e.id;
      const bodyId = `activity-feed-body-${e.id}`;
      return h.li
        .key(e.id)
        .class(css(blockActivityFeed.item))
        .children(
          h.button
            .attrs({
              type: 'button',
              'aria-expanded': open ? 'true' : 'false',
              'aria-controls': bodyId,
            })
            .class(css(blockActivityFeed.row, web.row))
            .on('click', Message.Toggled({ id: e.id }))
            .children(
              h.span.class(css(blockActivityFeed.avatarWrap)).children(
                avatar(e.who, e.hue),
                h.span
                  .attr('aria-hidden', 'true')
                  .class(css(blockActivityFeed.badge, web.badgeRing))
                  .style({ backgroundColor: badge.background, color: badge.ink })
                  .children(Icon(h, { icon: KIND_ICONS[e.kind], size: 10 })),
              ),
              h.span
                .class(css(blockActivityFeed.copy))
                .children(
                  h.span
                    .class(css(blockActivityFeed.line))
                    .children(
                      h.span.class(css(blockActivityFeed.strong)).children(e.who),
                      ` ${e.verb} `,
                      h.span.class(css(blockActivityFeed.strong)).children(e.target),
                    ),
                  h.span.class(css(blockActivityFeed.detail, web.truncate)).children(e.detail),
                ),
              h.span.class(css(blockActivityFeed.meta)).children(
                h.span
                  .class(css(blockActivityFeed.time, blockChromeWeb.tabular))
                  .children(hhmm(e.at)),
                h.span
                  .attr('aria-hidden', 'true')
                  .class(
                    css(blockActivityFeed.dot, web.dot, e.unread ? web.dotShown : web.dotHidden),
                  )
                  .style({ backgroundColor: UNREAD_DOT }),
                e.unread ? h.span.class(css(blockChromeWeb.srOnly)).children('Unread') : '',
                h.span
                  .attr('aria-hidden', 'true')
                  .class(css(web.chevron, open && web.chevronOpen))
                  .children(Icon(h, { icon: ChevronDown, size: 14 })),
              ),
            ),
          open
            ? h.div
                .key('body')
                .attr('id', bodyId)
                .class(css(blockActivityFeed.expanded))
                .children(h.p.class(css(blockActivityFeed.quote)).children(e.body))
            : '',
        );
    };

    return h.section
      .attr('aria-labelledby', 'activity-feed-title')
      .class(css(blockChrome.card), h.props.className)
      .children(
        h.div.class(css(blockActivityFeed.body)).children(
          h.header.class(css(blockActivityFeed.header)).children(
            h.div.class(css(blockActivityFeed.heading)).children(
              h.h2
                .attr('id', 'activity-feed-title')
                .class(css(blockChrome.title))
                .children('Activity'),
              h.p
                .attr('role', 'status')
                .class(css(blockActivityFeed.status))
                .children(
                  ...(unread === 0
                    ? ['All read']
                    : [
                        RollingNumber(h, { key: 'activity-unread', text: String(unread) }),
                        ' unread',
                      ]),
                ),
            ),
            h.button
              .attr('type', 'button')
              .disabled(unread === 0)
              .class(
                css(
                  blockChrome.button,
                  blockChrome.outline,
                  blockChrome.h9,
                  blockChrome.semibold,
                  blockActivityFeed.markAll,
                  blockChromeWeb.interactive,
                  blockChromeWeb.nowrap,
                  unread === 0 && blockChrome.disabled,
                  unread === 0 && blockChromeWeb.disabled,
                ),
              )
              .on('click', Message.MarkedAllRead())
              .children(Icon(h, { icon: Check, size: 16 }), 'Mark all read'),
          ),
          blockPillTabs(h, {
            key: 'activity-feed-tabs',
            label: 'Filter by kind',
            value: model.filter,
            onChange: (value) => Message.Filtered({ value }),
            tabs: FILTERS.map((f) => ({
              value: f.id,
              label: f.label,
              count: h.span
                .class(css(blockActivityFeed.count, blockChromeWeb.tabular))
                .children(
                  RollingNumber(h, { key: `activity-count-${f.id}`, text: String(count(f.id)) }),
                ),
            })),
          }),
          pending.length > 0
            ? h.div
                .key('new-pill')
                .class(css(blockActivityFeed.pillRow))
                .children(
                  h.button
                    .attr('type', 'button')
                    .class(
                      css(
                        blockChrome.button,
                        blockChrome.outline,
                        blockChrome.h8,
                        blockChrome.pill,
                        blockChrome.semibold,
                        blockActivityFeed.pill,
                        blockChromeWeb.interactive,
                        blockChromeWeb.nowrap,
                      ),
                    )
                    .on('click', Message.ShowedNew())
                    .children(
                      h.span.class(css(blockActivityFeed.pillAvatars)).children(
                        pending.slice(0, 3).map((e, index) =>
                          h.span
                            .key(`pill-${e.id}`)
                            .class(
                              css(
                                blockActivityFeed.pillAvatarRing,
                                index > 0 && blockActivityFeed.pillAvatarOverlap,
                                web.pillRing,
                              ),
                            )
                            .children(avatar(e.who, e.hue, blockActivityFeed.pillAvatar)),
                        ),
                      ),
                      plural(pending.length, 'new update'),
                      Icon(h, { icon: ArrowUp, size: 16 }),
                    ),
                )
            : '',
          h.p
            .attr('aria-live', 'polite')
            .class(css(blockChromeWeb.srOnly))
            .children(pending.length > 0 ? `${plural(pending.length, 'new update')} waiting.` : ''),
          shown.length === 0
            ? h.p.class(css(blockActivityFeed.empty)).children('Nothing here yet.')
            : h.div.class(css(blockActivityFeed.list, web.list)).children(
                days.map((day) => {
                  const [name, date] = dayHeading(day);
                  return h.div
                    .key(`day-${day}`)
                    .class(css(blockActivityFeed.day))
                    .children(
                      h.h3
                        .class(css(blockActivityFeed.dayHeading))
                        .children(
                          h.span.children(name),
                          h.span.class(css(blockActivityFeed.dayDate)).children(date),
                        ),
                      h.ul
                        .class(css(blockActivityFeed.items))
                        .children(shown.filter((e) => e.day === day).map(row)),
                    );
                }),
              ),
        ),
      );
  },
});

/**
 * Follow what the team did today: filter by kind, open an event and mark
 * everything read. New updates queue behind a pill ("3 new updates") that you
 * press to bring them in, so the list never shifts under the pointer.
 */
export function BlockActivityFeed<M>(h: Html.H<M>, options: BlockActivityFeedOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
