import type { CollapsibleOptions } from '@repo/design-system/ui/disclosure-options';
import { collapsibleValue } from '@repo/design-system/ui/disclosure-state';
import type { Box } from '@repo/design-system/ui/native/internal/disclosure-control';
import {
  DisclosureControl,
  panel,
} from '@repo/design-system/ui/native/internal/disclosure-control';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { View } from 'effect/ui';

export function Collapsible<M, R = never>(
  h: ThemedH<M>,
  options: CollapsibleOptions<M, Box<M>, Box<M>, View.Content<M, R>>,
) {
  const { key, disabled = false } = options;
  return DisclosureControl(h, {
    key,
    props: {
      multiple: false,
      collapsible: true,
      disabled,
      value: collapsibleValue(options.open),
      defaultValue: collapsibleValue(options.defaultOpen),
    },
    onEmit: { Change: ({ value }) => options.onOpenChange?.(value.length > 0) },
    view: (p) => {
      const open = p.value.length > 0;
      return options.view({
        open,
        disabled,
        root: (element = h.view) => element,
        trigger: (element = h.view) =>
          p
            .press(element, 'panel', disabled, open)
            .prop('nativeID', p.triggerId('panel'))
            .prop('aria-controls', p.panelId('panel')),
        content: (element = h.view) => panel(element, open, p.panelId('panel')),
      });
    },
  });
}
