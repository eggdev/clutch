import { webSearch } from '@repo/design-system/ui/styles/web-search';
import type { WebSearchOptions, WebSearchStatus } from '@repo/design-system/ui/web-search-options';
import {
  statusLabel,
  WebSearchMessage,
  webSearchProps,
  webSearchSpec,
  webSearchState,
  webSearchView,
} from '@repo/design-system/ui/web-search-state';
import { Icon } from '@repo/design-system/ui/web/icon';
import { webSearchWeb } from '@repo/design-system/ui/web/internal/web-search.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ArrowUpRight, ChevronUp, CircleCheck, CircleDashed, Globe, Search } from 'lucide';

const classes = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className ?? '';

const BULLETS = {
  pending: { icon: CircleDashed, style: webSearch.statusPending },
  loading: { icon: Globe, style: webSearch.statusLoading },
  done: { icon: CircleCheck, style: webSearch.statusDone },
} as const;

const Control = Html.component(webSearchSpec).make({
  ...webSearchState,
  view: (h, model) => {
    const view = webSearchView(model, h.props);
    const bullet = (status: WebSearchStatus) =>
      Icon(h, {
        icon: BULLETS[status].icon,
        size: 14,
        className: classes(BULLETS[status].style, status === 'loading' && webSearchWeb.spinning),
      });
    return h.div
      .class(classes(webSearch.root, webSearchWeb.root), h.props.className)
      .attr('data-state', view.done ? 'done' : 'loading')
      .children(
        h.div.class(classes(webSearch.header)).children(
          Icon(h, { icon: Search, size: 14, className: classes(webSearch.headerIcon) }),
          h.span
            .attrs({ role: 'status' })
            .class(classes(webSearch.label, webSearchWeb.ellipsis))
            .children(
              h.span
                .key(view.done ? 'done' : 'working')
                .class(classes(!view.done && webSearchWeb.shimmer))
                .children(`${view.label} `),
              h.span.class(classes(webSearch.quote)).children(`“${h.props.query}”`),
            ),
          h.button
            .attrs({
              type: 'button',
              'aria-label': 'Toggle results',
              'aria-expanded': view.open ? 'true' : 'false',
            })
            .on('click', WebSearchMessage.Toggled())
            .class(classes(webSearch.toggle, webSearchWeb.toggle))
            .children(
              Icon(h, {
                icon: ChevronUp,
                size: 12,
                className: classes(webSearchWeb.chevron, !view.open && webSearchWeb.chevronClosed),
              }),
            ),
        ),
        view.open
          ? h.div
              .key('results')
              .class(classes(webSearch.results))
              .children(
                h.span.class(classes(webSearch.rail, webSearchWeb.rail)),
                h.ul.class(classes(webSearch.list)).children(
                  view.sites.map(({ site, status }) =>
                    h.li.key(site.url).children(
                      h.a
                        .attrs({
                          href: `https://${site.url}`,
                          target: '_blank',
                          rel: 'noreferrer',
                          'aria-label': `${site.title}, ${site.url}, ${statusLabel(status)}`,
                        })
                        .attr('data-state', status)
                        .class(classes(webSearch.site, webSearchWeb.site))
                        .children(
                          h.span.class(classes(webSearch.bullet)).children(bullet(status)),
                          h.span
                            .class(
                              classes(
                                webSearch.title,
                                status === 'pending' && webSearch.titlePending,
                                status === 'loading' && webSearchWeb.shimmer,
                              ),
                            )
                            .children(site.title),
                          h.span.class(classes(webSearch.sep)).children('·'),
                          h.span
                            .class(classes(webSearch.url, webSearchWeb.ellipsis))
                            .children(site.url),
                          status === 'done'
                            ? Icon(h, {
                                icon: ArrowUpRight,
                                size: 12,
                                className: classes(webSearch.headerIcon),
                              })
                            : null,
                        ),
                    ),
                  ),
                ),
              )
          : null,
      );
  },
});

/**
 * A search that reports the pages it reads: each result goes from a dotted ring to a
 * spinning globe to a check. Toggle the chevron to fold the list of sources.
 */
export function WebSearch<M>(h: Html.H<M>, options: WebSearchOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: webSearchProps(options),
  });
}
