import { Link, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { Icon } from '@repo/design-system/ui/native/icon';
import { webSearch } from '@repo/design-system/ui/native/styles/web-search';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { WebSearchOptions } from '@repo/design-system/ui/web-search-options';
import {
  statusLabel,
  WebSearchMessage,
  webSearchProps,
  webSearchSpec,
  webSearchState,
  webSearchView,
} from '@repo/design-system/ui/web-search-state';
import { ArrowUpRight, ChevronUp, CircleCheck, CircleDashed, Globe, Search } from 'lucide';

const Control = Native.component({ ...webSearchSpec, reads: nativeThemeReads }).make({
  ...webSearchState,
  view: (h, model) => {
    const { theme } = h.reads;
    const s = webSearch(theme);
    const view = webSearchView(model, h.props);
    const bullets = {
      pending: { icon: CircleDashed, color: theme.fgMuted },
      loading: { icon: Globe, color: theme.infoFg },
      done: { icon: CircleCheck, color: theme.successFg },
    };
    const root =
      h.props.className === undefined ? h.view : h.view.prop('className', h.props.className);
    return root.style(s.root.view).children(
      h.view.style(s.header.view).children(
        Icon(h, { icon: Search, size: 14, color: theme.fgMuted }),
        h.text
          .style(s.label.text)
          .prop('numberOfLines', 1)
          .prop('accessibilityRole', 'text')
          .prop('accessibilityLiveRegion', 'polite')
          .children(`${view.label} `, h.text.style(s.quote.text).children(`“${h.props.query}”`)),
        Pressable(h, { onPress: WebSearchMessage.Toggled() })
          .style(s.toggle.view)
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', 'Toggle results')
          .prop('accessibilityState', { expanded: view.open })
          .children(
            Icon(h, { icon: ChevronUp, size: 12, color: theme.fgMuted }).style({
              transform: [{ rotate: view.open ? '0deg' : '180deg' }],
            }),
          ),
      ),
      view.open
        ? h.view
            .key('results')
            .style(s.results.view)
            .children(
              h.view.style(s.rail.view),
              h.view
                .style(s.list.view)
                .prop('accessibilityRole', 'list')
                .children(
                  view.sites.map(({ site, status }) => {
                    const bullet = bullets[status];
                    return Link(h, { href: `https://${site.url}` })
                      .key(site.url)
                      .style(s.site.view)
                      .prop('accessible', true)
                      .prop(
                        'accessibilityLabel',
                        `${site.title}, ${site.url}, ${statusLabel(status)}`,
                      )
                      .children(
                        h.view
                          .style(s.bullet.view)
                          .children(Icon(h, { icon: bullet.icon, size: 14, color: bullet.color })),
                        h.text
                          .style({
                            ...s.title.text,
                            ...(status === 'pending' && s.titlePending.text),
                          })
                          .children(site.title),
                        h.text.style(s.sep.text).children('·'),
                        h.text.style(s.url.text).prop('numberOfLines', 1).children(site.url),
                        status === 'done'
                          ? Icon(h, { icon: ArrowUpRight, size: 12, color: theme.fgMuted })
                          : null,
                      );
                  }),
                ),
            )
        : null,
    );
  },
});

/** A search that reports the pages it reads, with a list of sources that folds away. */
export function WebSearch<M>(h: ThemedH<M>, options: WebSearchOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: webSearchProps(options),
  });
}
