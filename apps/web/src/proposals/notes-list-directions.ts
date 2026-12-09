/**
 * Directions A and B of the notes-list proposal, with C in notes-list-overview.ts.
 * Each differs in structure: where spaces live, and what the screen puts first.
 */
import {
  menuItem,
  menuRadioGroup,
  menuRadioItem,
  menuSeparator,
} from '@repo/design-system/ui/menu-nodes';
import { Button } from '@repo/design-system/ui/web/button';
import { DropdownMenu } from '@repo/design-system/ui/web/dropdown-menu';
import { EmptyState } from '@repo/design-system/ui/web/empty-state';
import { Field } from '@repo/design-system/ui/web/field';
import { Icon } from '@repo/design-system/ui/web/icon';
import { Item, ItemList } from '@repo/design-system/ui/web/item';
import { Label } from '@repo/design-system/ui/web/label';
import { Screen } from '@repo/design-system/ui/web/screen';
import { Select } from '@repo/design-system/ui/web/select';
import { Separator } from '@repo/design-system/ui/web/separator';
import { SidebarGroup, SidebarGroupLabel, SidebarItem } from '@repo/design-system/ui/web/sidebar';
import { TextArea } from '@repo/design-system/ui/web/text-area';
import { ChevronLeft, ChevronsUpDown, Hash, Plus } from 'lucide';

import { notJoined } from '@/src/proposals/notes-list-outside';
import type { ProposalH, Space, Width } from '@/src/proposals/notes-list-parts';
import { current, notes, outside, press, shell, spaces } from '@/src/proposals/notes-list-parts';
import type { State } from '@/src/proposals/notes-list-states';
import {
  canLeave,
  composer,
  editedLabel,
  join,
  notesBody,
  title,
  titleRow,
} from '@/src/proposals/notes-list-states';

const newSpace = (h: ProposalH, className?: string) =>
  Button(h, {
    label: 'Create space',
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
            wrap: true,
            href: `#space-${candidate.id}`,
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

/** Below 36rem of width, a grouped select and "Create space" take the rail's place. */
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
      ? notJoined(h, here)
      : [
          titleRow(
            h,
            title(h, here.name, state),
            canLeave(here) &&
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
/** The switcher for the space on screen. A space you are not in is not checked, and offers no Leave. */
function spaceSwitcher(h: ProposalH, here: Space = current) {
  return DropdownMenu<typeof press>(h, {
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
        { value: here.member ? here.id : '', onValueChange: () => press },
        ...members.map((candidate) => menuRadioItem({ value: candidate.id }, candidate.name)),
      ),
      menuSeparator(),
      menuItem({ value: 'browse', onSelect: () => press }, 'Browse other spaces'),
      menuItem({ value: 'new', onSelect: () => press }, 'Create space'),
      // Leave comes last and set apart, for any space but General.
      ...(here.member && canLeave(here)
        ? [
            menuSeparator<typeof press>(),
            menuItem<typeof press>(
              { value: 'leave', destructive: true, onSelect: () => press },
              `Leave ${here.name}`,
            ),
          ]
        : []),
    ],
  });
}

/** B's frames: the list states, browsing other spaces, and one note open. */
export type ComposerFrame = State | 'browse' | 'browse-none' | 'note' | 'rejected' | 'outside';

/** A route change, so a link: it opens in a new tab, and the back gesture agrees with it. */
const back = (h: ProposalH) =>
  h.a
    .attr('href', '#notes')
    .class(
      'inline-flex min-h-11 items-center gap-1 self-start rounded-control text-label text-accent-text focus-visible:shadow-ring-offset',
    )
    .children(Icon(h, { icon: ChevronLeft, size: 16 }), 'Back to notes');

/** `none` is a member of every space: nothing is left to join. */
function browse(h: ProposalH, none: boolean) {
  const body = none
    ? EmptyState(h, {
        icon: Icon(h, { icon: Hash, size: 24 }),
        title: 'You are in every space',
        description: 'A new space starts with no notes, and anyone in the workspace can join it.',
        action: Button(h, {
          label: 'Create space',
          variant: 'primary',
          size: 'sm',
          onPress: press,
        }),
      })
    : ItemList(h, { className: '-mx-4' }).children(
        others.map((candidate) =>
          Item(h, {
            title: candidate.name,
            wrap: true,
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
    title(h, 'Note'),
    h.div.class('flex flex-col gap-1').children(
      Field(h, {
        label: 'Title',
        htmlFor: id,
        // The description is read out with the field, so the user knows there is no Save button.
        description: `Edited ${editedLabel(note.edited)}. Changes save as you type.`,
        children: TextArea(h, {
          label: 'Title',
          placeholder: '',
          value: note.title,
          rows: 3,
          maxLength: 200,
          onUpdate: () => press,
        }),
      }),
    ),
    Separator(h),
    // It opens the AlertDialog that confirms, so the opener is ghost and the confirm is destructive.
    Button(h, {
      label: 'Delete note',
      variant: 'ghost',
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
  if (frame === 'outside') {
    return shell(
      h,
      width,
      'Notes',
      Screen(h).children(...notJoined(h, outside, spaceSwitcher(h, outside))),
    );
  }
  const state: State = frame === 'rejected' ? 'list' : frame;
  const screen = Screen(h).children(
    titleRow(h, title(h, current.name, state), spaceSwitcher(h)),
    composer(h, `b-${width}-${frame}`, frame === 'rejected'),
    notesBody(h, state, 'items'),
  );
  return shell(h, width, 'Notes', screen);
}
