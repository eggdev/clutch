import type * as Native from '@effect/ui-native/Native';
import type { GroupCaption } from '@repo/design-system/ui/choice-options';
import { field } from '@repo/design-system/ui/native/styles/field';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

/**
 * A choice group's visible title and note above it. The group reads the title as its
 * accessibility label and the note as its hint. A group without either draws as it is.
 */
export function groupCaption<M>(h: ThemedH<M>, key: string, caption: GroupCaption) {
  const s = field(h.reads.theme);
  const { label, description } = caption;
  return {
    wrap: <G extends Native.NoTextInput<M, unknown>>(group: G) =>
      label === undefined && description === undefined
        ? group
        : h.view
            .key(key)
            .style(s.item.view)
            .children(
              label === undefined
                ? null
                : h.text.prop('accessible', false).style(s.label.text).children(label),
              description === undefined
                ? null
                : h.text.prop('accessible', false).style(s.note.text).children(description),
              group,
            ),
  };
}
