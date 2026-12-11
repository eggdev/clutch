import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@repo/design-system/ui/web/breadcrumb';
/**
 * Direction C of the notes-list proposal: spaces are the unit of sharing, so
 * the screen starts from an overview of them, and a space holds its notes.
 */
import { Button } from '@repo/design-system/ui/web/button';
import { Icon } from '@repo/design-system/ui/web/icon';
import { Item, ItemList } from '@repo/design-system/ui/web/item';
import { Screen } from '@repo/design-system/ui/web/screen';
import { ChevronRight, Plus } from 'lucide';

import { notJoined } from '@/src/proposals/notes-list-outside';
import type { ProposalH, Space, Width } from '@/src/proposals/notes-list-parts';
import {
  countLabel,
  current,
  outside,
  press,
  shell,
  spaces,
} from '@/src/proposals/notes-list-parts';
import type { State } from '@/src/proposals/notes-list-states';
import {
  canLeave,
  composer,
  failure,
  join,
  loadingRows,
  notesBody,
  title,
  titleRow,
} from '@/src/proposals/notes-list-states';

function spaceItem(h: ProposalH, candidate: Space) {
  if (candidate.member && candidate.opened === false) {
    // The device holds none of this space's notes, so it shows no size it cannot prove.
    return Item(h, {
      title: candidate.name,
      wrap: true,
      subtitle: 'Open it to see its notes',
      trailing: Icon(h, { icon: ChevronRight, size: 16 }),
      element: h.a.attr('href', `#space-${candidate.id}`),
    }).key(candidate.id);
  }
  return candidate.member
    ? Item(h, {
        title: candidate.name,
        wrap: true,
        subtitle: candidate.notes === 0 ? 'No notes yet' : candidate.latest,
        trailing: h.span
          .class('flex items-center gap-2 text-caption text-fg-muted tabular-nums')
          .children(countLabel(candidate.notes), Icon(h, { icon: ChevronRight, size: 16 })),
        // The space level is its own route, so the row is a link a member can share.
        element: h.a.attr('href', `#space-${candidate.id}`),
      }).key(candidate.id)
    : Item(h, {
        title: candidate.name,
        wrap: true,
        subtitle: 'You are not in this space',
        interactive: false,
        trailing: join(h, candidate),
      }).key(candidate.id);
}

/** C's frames: the overview in each state, then one space's notes. */
export type OverviewFrame =
  | 'space-cold'
  | 'space-outside'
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
    // A failed read keeps the spaces this device holds, so every space stays reachable.
    error: () =>
      h.div
        .class('flex flex-col gap-4')
        .children(
          failure(h, 'spaces'),
          ItemList(h, { className: '-mx-4' }).children(
            spaces.map((candidate) => spaceItem(h, candidate)),
          ),
        ),
  }[frame]();
  return Screen(h).children(
    titleRow(
      h,
      title(h, 'Spaces'),
      Button(h, {
        label: 'Create space',
        variant: 'primary',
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
      canLeave(current) &&
        Button(h, { label: 'Leave space', variant: 'ghost', size: 'sm', onPress: press }),
    ),
    composer(h, `c-${width}-${state}-${String(rejected)}`, rejected),
    notesBody(h, state),
  );
}

/** C's space level for a space the member has not joined, under the same breadcrumb. */
function outsideScreen(h: ProposalH) {
  return Screen(h).children(
    Breadcrumb(h).children(
      BreadcrumbList(h).children(
        BreadcrumbItem(h).children(
          BreadcrumbLink(h, { href: '#spaces', onPress: press }).children('Spaces'),
        ),
        BreadcrumbSeparator(h),
        BreadcrumbItem(h).children(BreadcrumbPage(h).children(outside.name)),
      ),
    ),
    ...notJoined(h, outside),
  );
}

export function overviewDirection(h: ProposalH, width: Width, frame: OverviewFrame = 'list') {
  if (frame === 'space-outside') {
    return shell(h, width, 'Notes', outsideScreen(h));
  }
  if (
    frame === 'space' ||
    frame === 'space-empty' ||
    frame === 'space-rejected' ||
    frame === 'space-cold'
  ) {
    const states: globalThis.Record<typeof frame, State> = {
      space: 'list',
      'space-empty': 'empty',
      'space-rejected': 'list',
      'space-cold': 'cold',
    };
    const state = states[frame];
    return shell(h, width, 'Notes', spaceScreen(h, width, state, frame === 'space-rejected'));
  }
  return shell(h, width, 'Notes', overview(h, frame));
}
