import type { AccordionOptions } from '@repo/design-system/ui/disclosure-options';
import { disclosureChevron, valueArray } from '@repo/design-system/ui/disclosure-state';
import { Icon } from '@repo/design-system/ui/native/icon';
import type { Box } from '@repo/design-system/ui/native/internal/disclosure-control';
import {
  DisclosureControl,
  panel,
} from '@repo/design-system/ui/native/internal/disclosure-control';
import { disclosure } from '@repo/design-system/ui/native/styles/disclosure';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { View } from 'effect/ui';

export function Accordion<M, R = never>(
  h: ThemedH<M>,
  options: AccordionOptions<M, Box<M>, Box<M>, Exclude<View.Content<M, R>, View.Text>>,
) {
  const { key, disabled = false, type } = options;
  const multiple = type === 'multiple';
  const collapsible = multiple || options.collapsible === true;
  const styles = disclosure(h.reads.theme);
  return DisclosureControl(h, {
    key,
    props: {
      multiple,
      collapsible,
      disabled,
      value: valueArray(options.value),
      defaultValue: valueArray(options.defaultValue),
    },
    onEmit: { Change: ({ value }) => options.onValueChange?.(multiple ? value : (value[0] ?? '')) },
    view: (p) =>
      options.view({
        value: p.value,
        root: (element = h.view) => element.style({ direction: options.dir ?? 'inherit' }),
        item: (item) => {
          const open = p.value.includes(item.value);
          const blocked = disabled || item.disabled === true;
          const id = p.triggerId(item.value);
          const panelId = p.panelId(item.value);
          return h.view.style(styles.item.view).children(
            item.view({
              open,
              disabled: blocked,
              trigger: (opt = {}) =>
                p
                  .press(opt.element ?? h.view, item.value, blocked, open, open && !collapsible)
                  .prop('nativeID', id)
                  .prop('aria-controls', panelId)
                  .style(styles.trigger.view)
                  .forward((node) =>
                    node.children(
                      h.view
                        .style({ transform: [{ rotate: open ? '180deg' : '0deg' }] })
                        .children(Icon(h, { icon: disclosureChevron, size: 16, strokeWidth: 1.5 })),
                    ),
                  ),
              content: () =>
                panel(
                  h.view.style(styles.body.view).prop('accessibilityLabelledBy', id),
                  open,
                  panelId,
                ),
            }),
          );
        },
      }),
  });
}
