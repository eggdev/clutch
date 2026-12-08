/**
 * The parts every direction of the notes-list proposal shares: the composer,
 * the note rows, and the loading, empty and error states.
 */
import { menuItem, menuSeparator } from '@repo/design-system/ui/menu-nodes';
import { Alert } from '@repo/design-system/ui/web/alert';
import { Button } from '@repo/design-system/ui/web/button';
import { DropdownMenu } from '@repo/design-system/ui/web/dropdown-menu';
import { EmptyState } from '@repo/design-system/ui/web/empty-state';
import { Field } from '@repo/design-system/ui/web/field';
import { Icon } from '@repo/design-system/ui/web/icon';
import { IconButton } from '@repo/design-system/ui/web/icon-button';
import { Input } from '@repo/design-system/ui/web/input';
import { Item, ItemList } from '@repo/design-system/ui/web/item';
import { List, ListItem } from '@repo/design-system/ui/web/list';
import { Skeleton } from '@repo/design-system/ui/web/skeleton';
import { H1 } from '@repo/design-system/ui/web/typography';
import { CircleAlert, Ellipsis, NotebookPen } from 'lucide';

import type { Content, Note, ProposalH, Space } from '@/src/proposals/notes-list-parts';
import { countLabel, current, notes, press, typed } from '@/src/proposals/notes-list-parts';

/** The states of a list of notes. */
/** `cold` is a first load that failed: the device holds none of the space's notes. */
export type State = 'list' | 'empty' | 'loading' | 'error' | 'cold';

/**
 * The count is the notes this device holds for the space, the rows the list
 * shows, so it moves at once on every add and delete. Only a first load, with
 * nothing on the device yet, leaves it unknown.
 */
const shownCount = (state: State) => {
  if (state === 'loading' || state === 'cold') {
    return null;
  }
  return state === 'empty' ? 0 : notes.length;
};

/** Mid-phrase, "Yesterday" is lower case. A weekday keeps its capital. */
export const editedLabel = (edited: string) => (edited === 'Yesterday' ? 'yesterday' : edited);

/** B's rows: one item per note, opened on press, its title wrapping. */
function noteItems(h: ProposalH) {
  return ItemList(h, { className: '-mx-4' }).children(
    notes.map((note) =>
      // Each note is its own route, so its row is a link.
      Item(h, {
        title: note.title,
        wrap: true,
        subtitle: `Edited ${editedLabel(note.edited)}`,
        element: h.a.attr('href', `#note-${note.id}`),
      }).key(note.id),
    ),
  );
}

/**
 * The labelled composer: the screen's one primary action. `rejected` shows a
 * refused add: the typed title stays, and the alert above says what to do.
 */
export function composer(h: ProposalH, id: string, rejected = false) {
  const row = h.div.class('flex items-end gap-2').children(
    h.div.class('min-w-0 flex-1').children(
      Field(h, {
        label: 'New note',
        htmlFor: id,
        children: Input(h)
          .attr('type', 'text')
          .attr('maxlength', '200')
          .value(rejected ? 'Book the venue walkthrough' : '')
          .on('input', typed),
      }),
    ),
    Button(h, { label: 'Add note', variant: 'primary', onPress: press }),
  );
  if (!rejected) {
    return row;
  }
  // The alert sits under the row, so the field and its button stay under the thumb.
  return h.div.class('flex flex-col gap-3').children(
    row,
    Alert(h, {
      variant: 'destructive',
      size: 'sm',
      icon: CircleAlert,
      title: 'Could not add the note',
      description: 'Your text is back in the field. Press Add note to try again.',
    }),
  );
}

/** One 44px target holds rename and delete, with delete last after a separator. */
function noteMenu(h: ProposalH, note: Note) {
  return DropdownMenu(h, {
    key: `menu-${note.id}`,
    align: 'end',
    trigger: IconButton(h, {
      variant: 'ghost',
      size: 'xl',
      ariaLabel: `Actions for ${note.title}`,
    }).children(Icon(h, { icon: Ellipsis, size: 16 })),
    nodes: [
      menuItem({ value: 'rename', onSelect: () => press }, 'Rename'),
      menuSeparator(),
      menuItem({ value: 'delete', destructive: true, onSelect: () => press }, 'Delete note'),
    ],
  });
}

/** Read-only rows: a title that wraps, the time it was edited, and one menu of actions. */
function noteRows(h: ProposalH) {
  return List(h)
    .attr('aria-label', `Notes in ${current.name}`)
    .children(
      notes.map((note) =>
        ListItem(h)
          .key(note.id)
          .class('items-center gap-3 py-2')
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

const widths = ['w-3/4', 'w-1/2', 'w-2/3', 'w-2/5'] as const;

/**
 * Rows of the same shape as the content, so nothing moves when it arrives:
 * `list` for the bordered note list, `items` for a borderless list of items.
 */
export function loadingRows(h: ProposalH, shape: 'list' | 'items', label: string) {
  if (shape === 'items') {
    return h.div
      .attr('role', 'status')
      .class('-mx-4 flex flex-col')
      .children(
        h.span.class('sr-only').children(label),
        widths.map((width) =>
          h.div
            .key(width)
            .class('flex flex-col gap-0.5 px-4 py-3')
            .children(
              Skeleton(h, { className: `h-5 ${width}` }),
              Skeleton(h, { className: 'h-4 w-24' }),
            ),
        ),
      );
  }
  return List(h)
    .attr('aria-busy', 'true')
    .attr('aria-label', label)
    .children(
      widths.map((width) =>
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

/** A failed read: what failed, that the list below is this device's copy, the fix and a retry. */
/** `retry` is `primary` when the failed read leaves the view with no other main action. */
export function failure(h: ProposalH, what: string, retry: 'primary' | 'secondary' = 'secondary') {
  return h.div.class('flex flex-col items-start gap-3').children(
    Alert(h, {
      variant: 'destructive',
      size: 'sm',
      icon: CircleAlert,
      title: `Could not get the latest ${what}`,
      description: `These are the ${what} on this device. Check your connection, then try again.`,
    }),
    Button(h, { label: 'Try again', variant: retry, size: 'sm', onPress: press }),
  );
}

function empty(h: ProposalH) {
  return EmptyState(h, {
    icon: Icon(h, { icon: NotebookPen, size: 24 }),
    title: `No notes in ${current.name} yet`,
    description: 'A note added here is shared with everyone in the space.',
  });
}

/** The area under the composer, in one state. `shape` picks the loading rows. */
export function notesBody(h: ProposalH, state: State, shape: 'list' | 'items' = 'list'): Content {
  switch (state) {
    case 'empty': {
      return empty(h);
    }
    case 'loading': {
      return loadingRows(h, shape, 'Loading notes');
    }
    case 'cold': {
      // Nothing is on the device yet, so no count, no list and never an empty state.
      return h.div.class('flex flex-col items-start gap-3').children(
        Alert(h, {
          variant: 'destructive',
          size: 'sm',
          icon: CircleAlert,
          title: `Could not get the notes in ${current.name}`,
          description: 'Check your connection, then try again.',
        }),
        Button(h, { label: 'Try again', variant: 'secondary', size: 'sm', onPress: press }),
      );
    }
    case 'error': {
      // A failed read keeps the notes this device holds, so a note added now still shows.
      return h.div
        .class('flex flex-col gap-4')
        .children(failure(h, 'notes'), shape === 'items' ? noteItems(h) : noteRows(h));
    }
    case 'list': {
      return shape === 'items' ? noteItems(h) : noteRows(h);
    }
  }
}

/**
 * The screen title, with the count badge when a state is given. While the count
 * is unknown, a slot of the badge's size holds its place, so nothing moves.
 */
export function title(h: ProposalH, text: string, state?: State) {
  const count = state === undefined ? undefined : shownCount(state);
  const slot = () => {
    if (typeof count === 'number') {
      return h.span
        .class('shrink-0 text-caption text-fg-muted tabular-nums')
        .children(countLabel(count));
    }
    return state === 'loading'
      ? Skeleton(h, { className: 'h-4.5 w-12' })
      : h.span.attr('aria-hidden', 'true').class('inline-block h-4.5 w-12');
  };
  return h.div
    .class('flex min-w-0 flex-1 flex-col gap-1')
    .children(
      H1(h, { className: 'min-w-0 break-words' }).children(text),
      state !== undefined && slot(),
    );
}

export function titleRow(h: ProposalH, heading: Content, action: Content) {
  return h.div
    .class('flex items-start justify-between gap-3')
    .children(heading, h.div.class('shrink-0').children(action));
}

/** A "Join" for a space you are not in, named for its space. */
export const join = (h: ProposalH, candidate: Space) =>
  Button(h, {
    label: 'Join',
    variant: 'secondary',
    size: 'sm',
    accessibleName: `Join ${candidate.name}`,
    onPress: press,
  });

/** Everyone is in General, and no one can leave it, so it offers no "Leave". */
export const canLeave = (space: Space) => space.id !== 'general';

/**
 * A space the member has not joined: "Join space" leads, and a note stands in
 * for the notes. With `titleAction`, such as B's switcher, the title row keeps
 * that way out, and "Join space" sits under the note.
 */
export function notJoined(h: ProposalH, space: Space, titleAction?: Content) {
  const joinSpace = Button(h, {
    label: 'Join space',
    variant: 'primary',
    size: 'sm',
    onPress: press,
  });
  const note = Alert(h, {
    size: 'sm',
    description: 'You are not in this space. Join it to see and add notes.',
  });
  return titleAction === undefined
    ? [titleRow(h, title(h, space.name), joinSpace), note]
    : [
        titleRow(h, title(h, space.name), titleAction),
        note,
        h.div.class('flex').children(joinSpace),
      ];
}
