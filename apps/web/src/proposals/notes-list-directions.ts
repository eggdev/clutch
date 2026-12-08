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
import { DropdownMenu } from '@repo/design-system/ui/web/dropdown-menu';
import { Item, ItemList } from '@repo/design-system/ui/web/item';
import { Label } from '@repo/design-system/ui/web/label';
import { Screen } from '@repo/design-system/ui/web/screen';
import { Select } from '@repo/design-system/ui/web/select';
import { SidebarGroup, SidebarGroupLabel, SidebarItem } from '@repo/design-system/ui/web/sidebar';
import { ChevronsUpDown, Hash, Plus } from 'lucide';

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

function title(h: ProposalH, text: string, count?: number) {
  return h.div.class('flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1').children(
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

function titleRow(h: ProposalH, heading: Content, action: Content) {
  return h.div.class('flex flex-wrap items-center justify-between gap-3').children(heading, action);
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
    .children(group('Your spaces', true), group('Other spaces', false), newSpace(h, 'self-start'));
}

const members = spaces.filter((candidate) => candidate.member);
const others = spaces.filter((candidate) => !candidate.member);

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
export type RailFrame = State | 'outside';

export function railDirection(h: ProposalH, width: Width, frame: RailFrame = 'list') {
  const here = frame === 'outside' ? outside : current;
  const state: State = frame === 'outside' ? 'list' : frame;
  const main =
    frame === 'outside'
      ? [
          titleRow(
            h,
            title(h, here.name),
            Button(h, { label: 'Join space', variant: 'secondary', size: 'sm', onPress: press }),
          ),
          Alert(h, {
            size: 'sm',
            description: 'You are not in this space. Join it to see and add notes.',
          }),
        ]
      : [
          titleRow(
            h,
            title(h, here.name, shownCount(state)),
            Button(h, { label: 'Leave space', variant: 'ghost', size: 'sm', onPress: press }),
          ),
          composer(h, `a-${width}-${frame}`),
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

export function composerDirection(h: ProposalH, width: Width, state: State = 'list') {
  const screen = Screen(h).children(
    titleRow(h, title(h, current.name, shownCount(state)), spaceSwitcher(h)),
    composer(h, `b-${width}-${state}`),
    state === 'list'
      ? ItemList(h).children(
          notes.map((note) =>
            Item(h, { title: note.title, subtitle: `Edited ${note.edited}`, onPress: press }).key(
              note.id,
            ),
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
        trailing: Badge(h, {
          label: countLabel(candidate.notes),
          variant: 'outline',
          size: 'sm',
          className: 'tabular-nums',
        }),
        onPress: press,
      }).key(candidate.id)
    : Item(h, {
        title: candidate.name,
        subtitle: 'You are not in this space',
        interactive: false,
        trailing: Button(h, { label: 'Join', variant: 'secondary', size: 'sm', onPress: press }),
      }).key(candidate.id);
}

/** C's frames: the overview in each state, then one space's notes. */
export type OverviewFrame = 'list' | 'loading' | 'error' | 'space' | 'space-empty';

function overview(h: ProposalH, frame: 'list' | 'loading' | 'error') {
  const body = {
    list: () => ItemList(h).children(spaces.map((candidate) => spaceItem(h, candidate))),
    loading: () => loadingRows(h, 'items', 'Loading spaces'),
    error: () => failure(h, 'spaces'),
  }[frame]();
  return Screen(h).children(
    titleRow(
      h,
      title(h, 'Spaces'),
      Button(h, { label: 'New space', variant: 'primary', size: 'sm', icon: Plus, onPress: press }),
    ),
    body,
  );
}

function spaceScreen(h: ProposalH, width: Width, state: State) {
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
      title(h, current.name, shownCount(state)),
      Button(h, { label: 'Leave space', variant: 'ghost', size: 'sm', onPress: press }),
    ),
    composer(h, `c-${width}-${state}`),
    notesBody(h, state),
  );
}

export function overviewDirection(h: ProposalH, width: Width, frame: OverviewFrame = 'list') {
  if (frame === 'space' || frame === 'space-empty') {
    return shell(h, width, 'Notes', spaceScreen(h, width, frame === 'space' ? 'list' : 'empty'));
  }
  return shell(h, width, 'Notes', overview(h, frame));
}
