import type { FieldOptions } from '@repo/design-system/ui/field-options';
import { Icon } from '@repo/design-system/ui/native/icon';
import { Label } from '@repo/design-system/ui/native/label';
import { field } from '@repo/design-system/ui/native/styles/field';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { CircleAlert } from 'lucide';

type Control<M> = ReturnType<ThemedH<M>['input']['attr']>;
export function Field<M>(h: ThemedH<M>, options: FieldOptions<Control<M>>) {
  const { label, htmlFor, description, error, required, optional, disabled, children } = options;
  const id = htmlFor ?? h.id('field', label);
  const style = field(h.reads.theme);
  const hint = [required && 'Required', !required && optional && 'Optional', error ?? description]
    .filter(Boolean)
    .join('. ');
  return h.view.style(style.item.view).children(
    Boolean(label) &&
      h.view.style(style.caption.view).children(
        Label(h, { htmlFor: id, disabled })
          .style(error ? style.error.text : {})
          .children(label),
        required
          ? h.text
              .prop('accessibilityElementsHidden', true)
              .style({ ...style.label.text, ...style.error.text })
              .children('*')
          : optional && h.text.style(style.optional.text).children('(optional)'),
      ),
    children
      .prop('nativeID', id)
      .prop('accessibilityLabel', label)
      .prop('accessibilityLabelledBy', label ? `${id}-label` : undefined)
      .prop('accessibilityHint', hint || undefined)
      .style(error ? style.invalid.view : {}),
    error
      ? h.view.style(style.errorRow.view).children(
          Icon(h, { icon: CircleAlert, size: 12, color: h.reads.theme.errorFg }),
          h.text
            .prop('accessibilityLiveRegion', 'polite')
            .style({ ...style.note.text, ...style.error.text })
            .children(error),
        )
      : Boolean(description) && h.text.style(style.note.text).children(description),
  );
}
