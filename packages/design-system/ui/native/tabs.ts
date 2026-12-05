import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { tabs } from '@repo/design-system/ui/native/styles/tabs';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { TabsOptions } from '@repo/design-system/ui/options';
import type { TabParts } from '@repo/design-system/ui/tabs-options';
import {
  tabBindings,
  tabMessage,
  tabSpec,
  tabState,
  tabValue,
} from '@repo/design-system/ui/tabs-state';
import type { View } from 'effect/ui';

const Control = Native.component(tabSpec).make({
  ...tabState,
  parts: (p, m) => ({
    value: tabValue(p.props.value, m.value),
    trigger: p.part('view', (b, value: string, disabled: boolean) =>
      Pressable({ view: b }, { props: { disabled }, onPress: tabMessage.Pick({ value }) }),
    ),
  }),
});
type Parts<M> = TabParts<
  ReturnType<ThemedH<M>['view']['attr']>,
  ReturnType<ThemedH<M>['text']['attr']>
>;
export function Tabs<M, R = never>(
  h: ThemedH<M>,
  options: TabsOptions<M, Native.NoTextInput<M, R>, Parts<M>, View.Content<M, R>>,
) {
  const styles = tabs(h.reads.theme);
  const change = 'view' in options ? options.onValueChange : options.onSelect;
  const labels = new Map(
    options.tabs.flatMap((t) =>
      typeof t !== 'string' && 'label' in t ? [[t.value, t.label] as const] : [],
    ),
  );
  const disabled = new Set(
    options.tabs.flatMap((t) => (typeof t !== 'string' && t.disabled ? [t.value] : [])),
  );
  return Control(h, {
    ...tabBindings(options, change),
    view: (p) => {
      const groupId = h.id('tabs', options.key);
      const parts: Parts<M> = {
        value: p.value,
        root: () => h.view.style(styles.root.view),
        list: () => h.view.prop('accessibilityRole', 'tablist').style(styles.list.view),
        trigger: (value) => {
          const active = p.value === value;
          const selection = active ? styles.selected : styles.idle;
          return h.text.style({ ...styles.tab.text, ...selection.text }).forward((label) =>
            p
              .trigger(h.view.key(value), value, disabled.has(value))
              .prop('nativeID', `${groupId}-${value}`)
              .prop('accessibilityRole', 'tab')
              .prop('accessibilityLabel', labels.get(value))
              .prop('accessible', true)
              .prop('accessibilityState', { selected: active, disabled: disabled.has(value) })
              .style({
                ...styles.tab.view,
                ...selection.view,
                ...(disabled.has(value) && styles.disabled.view),
              })
              .children(label),
          );
        },
        content: (value) =>
          p.value === value
            ? h.view
                .key(`panel-${value}`)
                .prop('accessibilityLabelledBy', `${groupId}-${value}`)
                .style(styles.panel.view)
            : undefined,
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
