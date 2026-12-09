import type { GroupCaption } from '@repo/design-system/ui/choice-options';
import { field } from '@repo/design-system/ui/styles/field';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';

/**
 * A choice group's visible title and note, and the attributes that tie them to the group. A
 * group without either draws as it is.
 */
export function groupCaption<M>(h: Html.H<M>, key: string, caption: GroupCaption) {
  const labelId = h.id(`${key}-group-label`);
  const descriptionId = h.id(`${key}-group-description`);
  const { label, description } = caption;
  return {
    attrs: {
      'aria-labelledby': label === undefined ? undefined : labelId,
      'aria-describedby': description === undefined ? undefined : descriptionId,
    },
    wrap: <G extends View.Content<M, unknown>>(group: G) =>
      label === undefined && description === undefined
        ? group
        : h.div
            .key(key)
            .class(stylex.props(field.item).className)
            .children(
              label === undefined
                ? null
                : h.span.id(labelId).class(stylex.props(field.label).className).children(label),
              description === undefined
                ? null
                : h.span
                    .id(descriptionId)
                    .class(stylex.props(field.note).className)
                    .children(description),
              group,
            ),
  };
}
