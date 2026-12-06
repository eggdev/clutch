import { Pressable } from '@effect/ui-native/kit';
import { revealed, toneColors } from '@repo/design-system/ui/agent-kit';
import { CATEGORIES, LEAD, categoryOf } from '@repo/design-system/ui/block-agent-memory-data';
import type { Note } from '@repo/design-system/ui/block-agent-memory-data';
import {
  MemoryMessage as Message,
  suggestionWords,
} from '@repo/design-system/ui/block-agent-memory-state';
import type { MemoryModel } from '@repo/design-system/ui/block-agent-memory-state';
import { Button } from '@repo/design-system/ui/native/button';
import { Icon } from '@repo/design-system/ui/native/icon';
import { Caret } from '@repo/design-system/ui/native/internal/agent-kit';
import { agentKit } from '@repo/design-system/ui/native/styles/agent-kit';
import { blockAgentMemory } from '@repo/design-system/ui/native/styles/block-agent-memory';
import { textField } from '@repo/design-system/ui/native/styles/text-field';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Pencil, Trash2 } from 'lucide';

type H = ThemedH<typeof Message.Type>;
type Style = Parameters<H['input']['style']>[0];

/** A text field on the design system's field style, with the block's size. */
export const field = (h: H, extra: Style) => {
  const tf = textField(h.reads.theme);
  return h.input
    .prop('placeholderTextColor', tf.field.placeholderTextColor)
    .style({ ...tf.field.view, ...tf.field.text, ...tf.regular.view, ...extra });
};

const dot = (h: H, tone: (typeof CATEGORIES)[number]['tone'], lift: boolean) => {
  const kit = agentKit(h.reads.theme);
  const s = blockAgentMemory(h.reads.theme);
  return h.view
    .prop('accessibilityElementsHidden', true)
    .prop('importantForAccessibility', 'no-hide-descendants')
    .style({
      ...kit.dot.view,
      ...kit.dot2.view,
      ...(lift && s.rowDot.view),
      backgroundColor: toneColors[tone].solid,
    });
};

const iconButton = (h: H, label: string, on: typeof Message.Type, glyph: typeof Pencil) => {
  const s = blockAgentMemory(h.reads.theme);
  return Pressable(h, { onPress: on, props: { hitSlop: 8, pressedStyle: { opacity: 0.6 } } })
    .prop('accessible', true)
    .prop('accessibilityRole', 'button')
    .prop('accessibilityLabel', label)
    .style(s.iconButton.view)
    .children(Icon(h, { icon: glyph, size: 14, color: h.reads.theme.fgMuted }));
};

const editRow = (h: H, model: MemoryModel, n: Note) => {
  const s = blockAgentMemory(h.reads.theme);
  return h.view
    .key(`note-${n.id}`)
    .style({ ...s.row.view, ...s.rowEdit.view })
    .children(
      dot(h, categoryOf(n.cat).tone, false),
      field(h, s.editField.view)
        .prop('accessibilityLabel', 'Edit note')
        .prop('autoFocus', true)
        .prop('returnKeyType', 'done')
        .prop('submitBehavior', 'submit')
        .value(model.editText)
        .on('input', ({ value }: { readonly value: string }) => Message.EditTyped({ value }))
        .on('submit', () => Message.EditSaved()),
      Button(h, { variant: 'primary', size: 'sm', onPress: Message.EditSaved(), label: 'Save' }),
      Button(h, {
        variant: 'ghost',
        size: 'sm',
        onPress: Message.EditCancelled(),
        label: 'Cancel',
      }),
    );
};

const noteRow = (h: H, model: MemoryModel, n: Note) => {
  if (model.editing === n.id) {
    return editRow(h, model, n);
  }
  const s = blockAgentMemory(h.reads.theme);
  return h.view
    .key(`note-${n.id}`)
    .style(s.row.view)
    .children(
      dot(h, categoryOf(n.cat).tone, true),
      h.view
        .style(s.rowBody.view)
        .children(
          h.text.style(s.note.text).children(n.text),
          h.text.style(s.source.text).children(n.source),
        ),
      h.view
        .style(s.actions.view)
        .children(
          iconButton(h, `Edit note: ${n.text}`, Message.EditStarted({ id: n.id }), Pencil),
          iconButton(h, `Forget note: ${n.text}`, Message.Forgot({ id: n.id }), Trash2),
        ),
    );
};

/** The note being written from today's chat, one word at a time. */
const writingRow = (h: H, model: MemoryModel, tone: (typeof CATEGORIES)[number]['tone']) => {
  const s = blockAgentMemory(h.reads.theme);
  return h.view
    .key('writing')
    .style(s.row.view)
    .children(
      dot(h, tone, true),
      h.text
        .style({ ...s.note.text, ...s.noteWriting.text })
        .children(revealed(suggestionWords, model.tick - LEAD), Caret(h)),
    );
};

/** One section per category: its title, its notes and, while it is written, the new note. */
export const groups = (
  h: H,
  model: MemoryModel,
  visible: ReadonlyArray<Note>,
  writingCat: string,
) => {
  const s = blockAgentMemory(h.reads.theme);
  return CATEGORIES.map((c) => {
    const rows = visible.filter((n) => n.cat === c.id);
    const writing =
      model.saving === 'live' &&
      writingCat === c.id &&
      model.tick > LEAD &&
      (model.filter === 'All' || model.filter === c.id);
    if (rows.length === 0 && !writing) {
      return null;
    }
    return h.view
      .key(`group-${c.id}`)
      .prop('accessibilityLabel', c.id)
      .style(s.group.view)
      .children(
        h.view
          .style(s.groupTitle.view)
          .children(
            h.view.style({ ...s.groupBar.view, backgroundColor: toneColors[c.tone].solid }),
            h.text.prop('accessibilityRole', 'header').style(s.groupTitle.text).children(c.id),
          ),
        h.view.style(s.rows.view).children(
          rows.map((n) => noteRow(h, model, n)),
          writing ? writingRow(h, model, c.tone) : null,
        ),
      );
  });
};
