import {
  menuItem,
  menuRadioGroup,
  menuRadioItem,
  menuSeparator,
} from '@repo/design-system/ui/menu-nodes';
/**
 * Directions A, B and C of the notes-list proposal. Each differs from the
 * others in structure: where spaces live, and what the screen puts first.
 */
import { Badge } from '@repo/design-system/ui/web/badge';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@repo/design-system/ui/web/breadcrumb';
import { Button } from '@repo/design-system/ui/web/button';
import { Card } from '@repo/design-system/ui/web/card';
import { DropdownMenu } from '@repo/design-system/ui/web/dropdown-menu';
import { Item, ItemList } from '@repo/design-system/ui/web/item';
import { Screen } from '@repo/design-system/ui/web/screen';
import { Select } from '@repo/design-system/ui/web/select';
import { SidebarGroup, SidebarGroupLabel, SidebarItem } from '@repo/design-system/ui/web/sidebar';
import { ChevronsUpDown, Hash, Plus } from 'lucide';

import type { ProposalH, Width } from '@/src/proposals/notes-list-parts';
import { countLabel, current, notes, press, shell, spaces } from '@/src/proposals/notes-list-parts';
import type { State } from '@/src/proposals/notes-list-states';
import { composer, notesBody } from '@/src/proposals/notes-list-states';

const shownCount = (state: State) => (state === 'list' ? notes.length : 0);

function title(h: ProposalH, text: string, count?: number) {
  return h.div
    .class('flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1')
    .children(
      h.h1
        .class('min-w-0 text-heading font-semibold tracking-heading break-words text-fg')
        .children(text),
      count !== undefined &&
        Badge(h, {
          label: countLabel(count),
          variant: 'outline',
          size: 'sm',
          className: 'shrink-0 tabular-nums',
        }),
    );
}

/** A: spaces are navigation, so they sit in a rail with the current one marked. */
function rail(h: ProposalH) {
  const group = (label: string, member: boolean) =>
    SidebarGroup(h, { spaced: !member }).children(
      SidebarGroupLabel(h).children(label),
      spaces
        .filter((space) => space.member === member)
        .map((space) =>
          SidebarItem(h, {
            key: space.id,
            icon: Hash,
            label: space.name,
            active: space.id === current.id,
            onPress: press,
          }),
        ),
    );
  return h.nav
    .attr('aria-label', 'Spaces')
    .class('hidden w-56 shrink-0 flex-col gap-2 @xl:flex')
    .children(
      group('Your spaces', true),
      group('Other spaces', false),
      Button(h, {
        label: 'New space',
        variant: 'ghost',
        size: 'sm',
        icon: Plus,
        className: 'self-start',
        onPress: press,
      }),
    );
}

export function railDirection(h: ProposalH, width: Width, state: State = 'list') {
  const screen = Screen(h)
    .class('@container')
    .children(
      h.div.class('flex gap-8').children(
        rail(h),
        h.section.class('flex min-w-0 flex-1 flex-col gap-4').children(
          h.div.class('@xl:hidden').children(
            Select(h, {
              key: 'space-select',
              label: 'Space',
              open: false,
              value: current.id,
              options: spaces.map((space) => ({ value: space.id, label: space.name })),
              onOpenChange: () => press,
              onSelect: () => press,
            }),
          ),
          h.div
            .class('flex flex-wrap items-center justify-between gap-3')
            .children(
              title(h, current.name, shownCount(state)),
              Button(h, { label: 'Leave space', variant: 'ghost', size: 'sm', onPress: press }),
            ),
          composer(h, `a-${width}-${state}`),
          notesBody(h, state),
        ),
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
        ...spaces
          .filter((space) => space.member)
          .map((space) => menuRadioItem({ value: space.id }, space.name)),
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

export function composerDirection(h: ProposalH, width: Width, state: State = 'list') {
  const screen = Screen(h).children(
    h.div
      .class('flex flex-wrap items-center justify-between gap-3')
      .children(title(h, current.name, shownCount(state)), spaceSwitcher(h)),
    composer(h, `b-${width}-${state}`),
    state === 'list'
      ? ItemList(h, { divided: true }).children(
          notes.map((note) =>
            Item(h, {
              title: note.title,
              subtitle: `Edited ${note.edited}`,
              onPress: press,
            }).key(note.id),
          ),
        )
      : notesBody(h, state),
  );
  return shell(h, width, 'Notes', screen);
}

/** C: spaces are the unit of sharing, so the screen starts from them. */
function spaceCard(h: ProposalH, space: (typeof spaces)[number]) {
  const latest = space.id === current.id ? notes[0]?.title : undefined;
  const count = Badge(h, {
    label: countLabel(space.notes),
    variant: 'outline',
    size: 'sm',
    className: 'tabular-nums',
  });
  return Card(h, { size: 'sm' })
    .key(space.id)
    .children(
      space.member
        ? Item(h, {
            title: space.name,
            subtitle: latest ?? 'Joined',
            trailing: count,
            onPress: press,
          })
        : Item(h, {
            title: space.name,
            subtitle: 'You are not in this space',
            interactive: false,
            trailing: Button(h, {
              label: 'Join',
              variant: 'secondary',
              size: 'sm',
              onPress: press,
            }),
          }),
    );
}

export function overviewDirection(h: ProposalH, width: Width) {
  const screen = Screen(h)
    .class('@container')
    .children(
      h.div
        .class('flex items-center justify-between gap-3')
        .children(
          title(h, 'Spaces'),
          Button(h, {
            label: 'New space',
            variant: 'primary',
            size: 'sm',
            icon: Plus,
            onPress: press,
          }),
        ),
      h.div
        .class('grid grid-cols-1 gap-4 @md:grid-cols-2')
        .children(spaces.map((space) => spaceCard(h, space))),
    );
  return shell(h, width, 'Notes', screen);
}

/** C's second level: one space's notes, under a breadcrumb back to the overview. */
export function overviewSpace(h: ProposalH, width: Width, state: State) {
  const screen = Screen(h).children(
    Breadcrumb(h).children(
      BreadcrumbList(h).children(
        BreadcrumbItem(h).children(BreadcrumbLink(h, { onPress: press }).children('Spaces')),
        BreadcrumbSeparator(h),
        BreadcrumbItem(h).children(BreadcrumbPage(h).children(current.name)),
      ),
    ),
    title(h, current.name, shownCount(state)),
    composer(h, `c-${width}-${state}`),
    notesBody(h, state),
  );
  return shell(h, width, 'Notes', screen);
}
