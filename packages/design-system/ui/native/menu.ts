import { Button } from '@repo/design-system/ui/native/button';
import { optionSheet } from '@repo/design-system/ui/native/option-sheet';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { MenuOptions } from '@repo/design-system/ui/options';

export function Menu<M>(h: ThemedH<M>, options: MenuOptions<M>) {
  return h.view.children(
    Button(h, {
      label: options.label,
      onPress: options.onOpenChange(!options.open),
      ...(options.disabled === undefined ? {} : { disabled: options.disabled }),
    }),
    options.open
      ? optionSheet(h, {
          onClose: options.onOpenChange(false),
          role: 'menuitem',
          items: options.items,
          onSelect: options.onSelect,
        })
      : false,
  );
}
