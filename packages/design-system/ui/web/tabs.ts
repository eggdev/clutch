import type { TabsOptions } from '@repo/design-system/ui/options';
import { tabs } from '@repo/design-system/ui/styles/tabs';
import type { TabParts } from '@repo/design-system/ui/tabs-options';
import {
  tabBindings,
  tabMessage,
  tabSpec,
  tabState,
  tabValue,
} from '@repo/design-system/ui/tabs-state';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Tabs as Kit } from 'effect/ui/kit';

const Control = Html.component(tabSpec).make({
  ...tabState,
  parts: (p, m) =>
    p.child(Kit, {
      props: {
        value: tabValue(p.props.value, m.value),
        tabs: p.props.tabs,
        orientation: p.props.orientation,
        activateOnFocus: p.props.automatic,
      },
      onEmit: { Selected: ({ value }) => tabMessage.Pick({ value }) },
      parts: (kit) => kit,
    }),
});
type Parts<M> = TabParts<
  ReturnType<Html.H<M>['div']['attr']>,
  ReturnType<Html.H<M>['button']['attr']>
>;
export function Tabs<M, R = never>(
  h: Html.H<M>,
  options: TabsOptions<M, View.Content<M, R>, Parts<M>, View.Content<M, R>>,
) {
  const change = 'view' in options ? options.onValueChange : options.onSelect;
  const disabled = new Set(
    options.tabs.flatMap((t) => (typeof t !== 'string' && t.disabled ? [t.value] : [])),
  );
  return Control(h, {
    ...tabBindings(options, change),
    view: (p) => {
      const parts: Parts<M> = {
        value: p.value,
        root: (o = {}) =>
          p.root(h.div.class(stylex.props(tabs.root).className, o.className)).attr('dir', 'ltr'),
        list: (o = {}) =>
          p
            .list(h.div.class(stylex.props(tabs.list).className, o.className))
            .attr('aria-orientation', p.orientation),
        trigger: (value, o = {}) =>
          p
            .tab({
              value,
              element: h.button
                .key(value)
                .class(
                  stylex.props(
                    tabs.tab,
                    p.value === value ? tabs.selected : tabs.idle,
                    disabled.has(value) && tabs.disabled,
                  ).className,
                  o.className,
                ),
            })
            .disabled(disabled.has(value))
            .attr('data-state', p.value === value ? 'active' : 'inactive'),
        content: (value, o = {}) =>
          p.panel({
            value,
            element: h.div
              .key(`panel-${value}`)
              .class(stylex.props(tabs.panel).className, o.className),
          }),
      };
      return 'view' in options
        ? options.view(parts)
        : parts.root().children(
            parts
              .list()
              .children(options.tabs.map((t) => parts.trigger(t.value).children(t.label))),
            options.tabs.map((t) => parts.content(t.value)?.children(t.content)),
          );
    },
  });
}
