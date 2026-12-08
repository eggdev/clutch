/**
 * Directions A, B and C of the notes-list proposal. Each differs from the
 * others in structure: where spaces live, and what the screen puts first.
 */
import {
  menuItem,
  menuRadioGroup,
  menuRadioItem,
  menuSeparator,
} from '@repo/design-system/ui/menu-nodes';
import { Alert } from '@repo/design-system/ui/web/alert';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@repo/design-system/ui/web/breadcrumb';
import { Button } from '@repo/design-system/ui/web/button';
import { DropdownMenu } from '@repo/design-system/ui/web/dropdown-menu';
import { Empty } from '@repo/design-system/ui/web/empty';
import { Field } from '@repo/design-system/ui/web/field';
import { Icon } from '@repo/design-system/ui/web/icon';
import { Item, ItemList } from '@repo/design-system/ui/web/item';
import { Label } from '@repo/design-system/ui/web/label';
import { Screen } from '@repo/design-system/ui/web/screen';
import { Select } from '@repo/design-system/ui/web/select';
import { Separator } from '@repo/design-system/ui/web/separator';
import { SidebarGroup, SidebarGroupLabel, SidebarItem } from '@repo/design-system/ui/web/sidebar';
import { Skeleton } from '@repo/design-system/ui/web/skeleton';
import { Textarea } from '@repo/design-system/ui/web/textarea';
import { ChevronLeft, ChevronRight, ChevronsUpDown, Hash, Plus } from 'lucide';

import type { Content, ProposalH, Space, Width } from '@/src/proposals/notes-list-parts';
import {
  countLabel,
  current,
  notes,
  outside,
  press,
  shell,
  spaces,
} from '@/src/proposals/notes-list-parts';
import type { State } from '@/src/proposals/notes-list-states';
import {
  composer,
  failure,
  loadingRows,
  notesBody,
  shownCount,
} from '@/src/proposals/notes-list-states';

/**
 * The screen title, with the count badge when a state is given. While the count
 * is unknown, a slot of the badge's size holds its place, so nothing moves.
 */
function title(h: ProposalH, text: string, state?: State) {
  const count = state === undefined ? undefined : shownCount(state);
  const slot = () => {
    if (count !== undefined) {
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
      h.h1
        .class('min-w-0 text-heading font-semibold tracking-heading break-words text-fg')
        .children(text),
      state !== undefined && slot(),
    );
}

function titleRow(h: ProposalH, heading: Content, action: Content) {
  return h.div
    .class('flex items-start justify-between gap-3')
    .children(heading, h.div.class('shrink-0').children(action));
}

const newSpace = (h: ProposalH, className?: string) =>
  Button(h, {
    label: 'New space',
    variant: 'ghost',
    size: 'sm',
    icon: Plus,
    className,
    onPress: press,
  });

const members = spaces.filter((candidate) => candidate.member);
const others = spaces.filter((candidate) => !candidate.member);

/** A: spaces are navigation, so they sit in a rail with the current one marked. */
function rail(h: ProposalH, here: Space) {
  const group = (label: string, member: boolean) =>
    SidebarGroup(h, { spaced: !member }).children(
      SidebarGroupLabel(h).children(label),
      spaces
        .filter((candidate) => candidate.member === member)
        .map((candidate) =>
          SidebarItem(h, {
            key: candidate.id,
            icon: Hash,
            label: candidate.name,
            active: candidate.id === here.id,
            onPress: press,
          }),
        ),
    );
  return h.nav
    .attr('aria-label', 'Spaces')
    .class('hidden w-56 shrink-0 flex-col gap-2 @xl:flex')
    .children(
      group('Your spaces', true),
      others.length > 0 && group('Other spaces', false),
      newSpace(h, 'self-start'),
    );
}

/** Below 36rem of width, a grouped select and "New space" take the rail's place. */
function phoneSpaces(h: ProposalH, here: Space, id: string) {
  return h.div.class('flex items-end gap-2 @xl:hidden').children(
    h.div.class('flex min-w-0 flex-1 flex-col gap-1.5').children(
      Label(h, { htmlFor: id }).children('Space'),
      Select(h, {
        key: 'space-select',
        id,
        items: spaces.map((candidate) => ({ value: candidate.id, label: candidate.name })),
        value: here.id,
        onValueChange: () => press,
        view: (p) => [
          p.trigger({ attrs: { id } }, p.value()),
          p.content(
            {},
            p.group(
              'yours',
              p.label('yours', {}, 'Your spaces'),
              ...members.map((candidate) => p.item({ value: candidate.id }, candidate.name)),
            ),
            others.length > 0 &&
              p.group(
                'others',
                p.label('others', {}, 'Other spaces'),
                ...others.map((candidate) => p.item({ value: candidate.id }, candidate.name)),
              ),
          ),
        ],
      }),
    ),
    newSpace(h),
  );
}

/** A's frames: the list states, and `outside` for a space the member has not joined. */
export type RailFrame = State | 'outside' | 'rejected';

export function railDirection(h: ProposalH, width: Width, frame: RailFrame = 'list') {
  const here = frame === 'outside' ? outside : current;
  const state: State = frame === 'outside' || frame === 'rejected' ? 'list' : frame;
  const main =
    frame === 'outside'
      ? [
          titleRow(
            h,
            title(h, here.name),
            Button(h, { label: 'Join space', variant: 'primary', size: 'sm', onPress: press }),
          ),
          Alert(h, {
            size: 'sm',
            description: 'You are not in this space. Join it to see and add notes.',
          }),
        ]
      : [
          titleRow(
            h,
            title(h, here.name, state),
            Button(h, { label: 'Leave space', variant: 'ghost', size: 'sm', onPress: press }),
          ),
          composer(h, `a-${width}-${frame}`, frame === 'rejected'),
          notesBody(h, state),
        ];
  const screen = Screen(h)
    .class('@container')
    .children(
      h.div
        .class('flex gap-8')
        .children(
          rail(h, here),
          h.section
            .class('flex min-w-0 flex-1 flex-col gap-4')
            .children(phoneSpaces(h, here, `a-space-${width}-${frame}`), ...main),
        ),
    );
  return shell(h, width, 'Notes', screen);
}

/** B: capture is the job, so the composer leads and spaces step back into a menu. */
function spaceSwitcher(h: ProposalH) {
  return DropdownMenu(h, {
    key: 'space-switcher',
    align: 'end',
    trigger: Button(h, {
      label: 'Switch space',
      variant: 'ghost',
      size: 'sm',
      icon: ChevronsUpDown,
    }),
    nodes: [
      menuRadioGroup(
        { value: current.id, onValueChange: () => press },
        ...members.map((candidate) => menuRadioItem({ value: candidate.id }, candidate.name)),
      ),
      menuSeparator(),
      menuItem({ value: 'browse', onSelect: () => press }, 'Browse other spaces'),
      menuItem({ value: 'new', onSelect: () => press }, 'New space'),
      menuSeparator(),
      menuItem(
        { value: 'leave', destructive: true, onSelect: () => press },
        `Leave ${current.name}`,
      ),
    ],
  });
}

/** B's frames: the list states, browsing other spaces, and one note open. */
export type ComposerFrame = State | 'browse' | 'browse-none' | 'note' | 'rejected';

/** Mid-phrase, "Yesterday" is lower case. A weekday keeps its capital. */
const editedLabel = (edited: string) => (edited === 'Yesterday' ? 'yesterday' : edited);

const back = (h: ProposalH) =>
  Button(h, {
    label: `Back to ${current.name}`,
    variant: 'ghost',
    size: 'sm',
    icon: ChevronLeft,
    className: '-ms-3 self-start',
    onPress: press,
  });

const join = (h: ProposalH, candidate: Space) =>
  Button(h, {
    label: 'Join',
    variant: 'secondary',
    size: 'sm',
    accessibleName: `Join ${candidate.name}`,
    onPress: press,
  });

/** `none` is a member of every space: nothing is left to join. */
function browse(h: ProposalH, none: boolean) {
  const body = none
    ? Empty(h, {
        icon: Icon(h, { icon: Hash, size: 24 }),
        title: 'You are in every space',
        description: 'A new space starts with no notes, and anyone in the workspace can join it.',
        action: Button(h, { label: 'New space', variant: 'primary', size: 'sm', onPress: press }),
      })
    : ItemList(h, { className: '-mx-4' }).children(
        others.map((candidate) =>
          Item(h, {
            title: candidate.name,
            subtitle: countLabel(candidate.notes),
            interactive: false,
            trailing: join(h, candidate),
          }).key(candidate.id),
        ),
      );
  return Screen(h).children(back(h), title(h, 'Other spaces'), body);
}

function openNote(h: ProposalH, width: Width) {
  const note = notes[2] ?? { id: 'n3', title: '', edited: '' };
  const id = `b-note-${width}`;
  return Screen(h).children(
    back(h),
    h.div.class('flex flex-col gap-1').children(
      Field(h, {
        label: 'Title',
        htmlFor: id,
        children: Textarea(h).attr('rows', '3').attr('maxlength', '200').value(note.title),
      }),
      h.p
        .class('text-caption text-fg-muted tabular-nums')
        .children(`Edited ${editedLabel(note.edited)}. Changes save as you type.`),
    ),
    Separator(h),
    Button(h, {
      label: 'Delete note',
      variant: 'destructive',
      size: 'sm',
      className: 'self-start',
      onPress: press,
    }),
  );
}

export function composerDirection(h: ProposalH, width: Width, frame: ComposerFrame = 'list') {
  if (frame === 'browse' || frame === 'browse-none') {
    return shell(h, width, 'Notes', browse(h, frame === 'browse-none'));
  }
  if (frame === 'note') {
    return shell(h, width, 'Notes', openNote(h, width));
  }
  const state: State = frame === 'rejected' ? 'list' : frame;
  const screen = Screen(h).children(
    titleRow(h, title(h, current.name, state), spaceSwitcher(h)),
    composer(h, `b-${width}-${frame}`, frame === 'rejected'),
    state === 'list'
      ? ItemList(h, { className: '-mx-4' }).children(
          notes.map((note) =>
            Item(h, {
              title: note.title,
              wrap: true,
              subtitle: `Edited ${editedLabel(note.edited)}`,
              onPress: press,
            }).key(note.id),
          ),
        )
      : notesBody(h, state, 'items'),
  );
  return shell(h, width, 'Notes', screen);
}

/** C: spaces are the unit of sharing, so the screen starts from them. */
function spaceItem(h: ProposalH, candidate: Space) {
  return candidate.member
    ? Item(h, {
        title: candidate.name,
        subtitle: candidate.latest,
        trailing: h.span
          .class('flex items-center gap-2 text-caption text-fg-muted tabular-nums')
          .children(countLabel(candidate.notes), Icon(h, { icon: ChevronRight, size: 16 })),
        onPress: press,
      }).key(candidate.id)
    : Item(h, {
        title: candidate.name,
        subtitle: 'You are not in this space',
        interactive: false,
        trailing: join(h, candidate),
      }).key(candidate.id);
}

/** C's frames: the overview in each state, then one space's notes. */
export type OverviewFrame =
  | 'list'
  | 'loading'
  | 'error'
  | 'space'
  | 'space-empty'
  | 'space-rejected';

function overview(h: ProposalH, frame: 'list' | 'loading' | 'error') {
  const body = {
    list: () =>
      ItemList(h, { className: '-mx-4' }).children(
        spaces.map((candidate) => spaceItem(h, candidate)),
      ),
    loading: () => loadingRows(h, 'items', 'Loading spaces'),
    error: () => failure(h, 'spaces', 'primary'),
  }[frame]();
  return Screen(h).children(
    titleRow(
      h,
      title(h, 'Spaces'),
      Button(h, {
        label: 'New space',
        variant: frame === 'error' ? 'secondary' : 'primary',
        size: 'sm',
        icon: Plus,
        onPress: press,
      }),
    ),
    body,
  );
}

function spaceScreen(h: ProposalH, width: Width, state: State, rejected = false) {
  return Screen(h).children(
    Breadcrumb(h).children(
      BreadcrumbList(h).children(
        BreadcrumbItem(h).children(
          BreadcrumbLink(h, { href: '#spaces', onPress: press }).children('Spaces'),
        ),
        BreadcrumbSeparator(h),
        BreadcrumbItem(h).children(BreadcrumbPage(h).children(current.name)),
      ),
    ),
    titleRow(
      h,
      title(h, current.name, state),
      Button(h, { label: 'Leave space', variant: 'ghost', size: 'sm', onPress: press }),
    ),
    composer(h, `c-${width}-${state}-${String(rejected)}`, rejected),
    notesBody(h, state),
  );
}

export function overviewDirection(h: ProposalH, width: Width, frame: OverviewFrame = 'list') {
  if (frame === 'space' || frame === 'space-empty' || frame === 'space-rejected') {
    const state: State = frame === 'space-empty' ? 'empty' : 'list';
    return shell(h, width, 'Notes', spaceScreen(h, width, state, frame === 'space-rejected'));
  }
  return shell(h, width, 'Notes', overview(h, frame));
}
