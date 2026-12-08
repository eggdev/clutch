import { menuItem, menuSeparator } from '@repo/design-system/ui/menu-nodes';
/**
 * The parts every direction of the notes-list proposal shares: the composer,
 * the note rows, and the loading, empty and error states.
 */
import { Alert } from '@repo/design-system/ui/web/alert';
import { Button } from '@repo/design-system/ui/web/button';
import { DropdownMenu } from '@repo/design-system/ui/web/dropdown-menu';
import { Empty } from '@repo/design-system/ui/web/empty';
import { Field } from '@repo/design-system/ui/web/field';
import { Icon } from '@repo/design-system/ui/web/icon';
import { Input } from '@repo/design-system/ui/web/input';
import { List, ListItem } from '@repo/design-system/ui/web/list';
import { Skeleton } from '@repo/design-system/ui/web/skeleton';
import { CircleAlert, Ellipsis, NotebookPen } from 'lucide';

import type { Content, Note, ProposalH } from '@/src/proposals/notes-list-parts';
import { current, notes, press, typed } from '@/src/proposals/notes-list-parts';

/** Each state a direction shows under its frames. */
export type State = 'list' | 'empty' | 'loading' | 'error';

/** The labelled composer: the screen's one primary action. */
export function composer(h: ProposalH, id: string) {
  return h.div.class('flex items-end gap-2').children(
    h.div.class('min-w-0 flex-1').children(
      Field(h, {
        label: 'New note',
        htmlFor: id,
        children: Input(h)
          .attr('type', 'text')
          .attr('maxlength', '200')
          .value('')
          .on('input', typed),
      }),
    ),
    Button(h, { label: 'Add note', variant: 'primary', onPress: press }),
  );
}

function noteMenu(h: ProposalH, note: Note) {
  return DropdownMenu(h, {
    key: `menu-${note.id}`,
    align: 'end',
    trigger: Button(h, {
      variant: 'ghost',
      size: 'icon-sm',
      icon: Ellipsis,
      accessibleName: `Actions for ${note.title}`,
    }),
    nodes: [
      menuItem({ value: 'rename', onSelect: () => press }, 'Rename'),
      menuItem({ value: 'move', onSelect: () => press }, 'Move to space'),
      menuSeparator(),
      menuItem({ value: 'delete', destructive: true, onSelect: () => press }, 'Delete note'),
    ],
  });
}

/** Read-only rows: a title that wraps, the time it was edited, and one menu of actions. */
export function noteRows(h: ProposalH, rows: ReadonlyArray<Note> = notes) {
  return List(h)
    .attr('aria-label', `Notes in ${current.name}`)
    .children(
      rows.map((note) =>
        ListItem(h)
          .key(note.id)
          .class('items-start gap-3 py-3')
          .children(
            h.div
              .class('flex min-w-0 flex-1 flex-col gap-1')
              .children(
                h.p.class('text-label text-fg').children(note.title),
                h.p.class('text-caption text-fg-muted tabular-nums').children(note.edited),
              ),
            noteMenu(h, note),
          ),
      ),
    );
}

/** Rows of the same shape as the list, so nothing moves when the notes arrive. */
function loadingRows(h: ProposalH) {
  return List(h)
    .attr('aria-busy', 'true')
    .attr('aria-label', 'Loading notes')
    .children(
      ['w-3/4', 'w-1/2', 'w-2/3', 'w-2/5'].map((width) =>
        ListItem(h)
          .key(width)
          .class('flex-col items-start gap-2 py-3')
          .children(
            Skeleton(h, { className: `h-4 ${width}` }),
            Skeleton(h, { className: 'h-3 w-16' }),
          ),
      ),
    );
}

function failure(h: ProposalH) {
  return h.div.class('flex flex-col items-start gap-3').children(
    Alert(h, {
      variant: 'destructive',
      size: 'sm',
      icon: CircleAlert,
      title: 'Could not load notes',
      description: 'Check your connection, then try again. Notes saved on this device are safe.',
    }),
    Button(h, { label: 'Try again', variant: 'secondary', size: 'sm', onPress: press }),
  );
}

function empty(h: ProposalH) {
  return Empty(h, {
    icon: Icon(h, { icon: NotebookPen, size: 24 }),
    title: `No notes in ${current.name} yet`,
    description: 'A note added here is shared with everyone in the space.',
  });
}

/** The area under the composer, in one state. */
export function notesBody(h: ProposalH, state: State): Content {
  switch (state) {
    case 'empty': {
      return empty(h);
    }
    case 'loading': {
      return loadingRows(h);
    }
    case 'error': {
      return failure(h);
    }
    case 'list': {
      return noteRows(h);
    }
  }
}
