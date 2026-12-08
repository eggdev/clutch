/**
 * The choosing view of the notes-list design proposal: today next to three
 * directions, each at phone and desktop width, with its states, a
 * recommendation and one question. Development only, at
 * /gallery/proposal-notes-list. The record is docs/design/proposals/notes-list.md.
 */
import { Badge } from '@repo/design-system/ui/web/badge';
import { Schema } from 'effect';
import { Html } from 'effect/ui/html';

import {
  composerDirection,
  overviewDirection,
  overviewSpace,
  railDirection,
} from '@/src/proposals/notes-list-directions';
import type { Content, ProposalH, Width } from '@/src/proposals/notes-list-parts';
import { ProposalMessage } from '@/src/proposals/notes-list-parts';
import type { State } from '@/src/proposals/notes-list-states';
import { today } from '@/src/proposals/notes-list-today';

type Direction = {
  readonly id: string;
  readonly heading: string;
  readonly lines: ReadonlyArray<readonly [label: string, text: string]>;
  readonly screen: (h: ProposalH, width: Width) => Content;
  readonly state: (h: ProposalH, state: State) => Content;
};

const widths = ['phone', 'desktop'] as const;
const stateIds = ['list', 'empty', 'loading', 'error'] as const;

const recommended = 'a';
const reason =
  'Switching spaces is the screen’s second job, and A makes it one press while capture stays one step.';

const directions: ReadonlyArray<Direction> = [
  {
    id: 'today',
    heading: 'Today',
    lines: [
      [
        'What is wrong',
        'Spaces are rows of Open buttons, every note is an open text field, and loading or failure replaces the screen with one line of text.',
      ],
    ],
    screen: (h, width) => today(h, width),
    state: (h, state) => today(h, 'phone', state),
  },
  {
    id: 'a',
    heading: 'A. Spaces rail',
    lines: [
      ['Thesis', 'Spaces are navigation, so they live in a rail with the current one marked.'],
      ['Optimizes', 'Switching spaces in one press, with the current space always in view.'],
      [
        'Gives up',
        'The rail takes 224 px of desktop width, and on a phone spaces sit behind a select.',
      ],
    ],
    screen: (h, width) => railDirection(h, width),
    state: (h, state) => railDirection(h, 'phone', state),
  },
  {
    id: 'b',
    heading: 'B. Composer first',
    lines: [
      ['Thesis', 'Capture is the job, so the composer leads and spaces step back into a menu.'],
      ['Optimizes', 'Adding a note in one step, above a calm list that only edits when opened.'],
      [
        'Gives up',
        'Switching or joining a space takes two presses, and renaming a note opens it first.',
      ],
    ],
    screen: (h, width) => composerDirection(h, width),
    state: (h, state) => composerDirection(h, 'phone', state),
  },
  {
    id: 'c',
    heading: 'C. Spaces overview',
    lines: [
      ['Thesis', 'Spaces are the unit of sharing, so the screen starts from them.'],
      [
        'Optimizes',
        'Every space, its size and your membership at a glance, and joining in one press.',
      ],
      [
        'Gives up',
        'Every note sits one level deeper, so capture takes an extra press from the overview.',
      ],
    ],
    screen: (h, width) => overviewDirection(h, width),
    state: (h, state) => overviewSpace(h, 'phone', state),
  },
];

const states: ReadonlyArray<readonly [State, string]> = [
  ['empty', 'Empty'],
  ['loading', 'Loading'],
  ['error', 'Error'],
];

/**
 * One frame is its own component, so the stateful parts in it, such as a
 * select or a menu, keep their keys apart from the same parts in other frames.
 */
const Frame = Html.component({
  name: 'NotesListFrame',
  props: Schema.Struct({
    direction: Schema.String,
    width: Schema.Literals(widths),
    state: Schema.Literals(stateIds),
  }),
  model: Schema.Null,
  message: ProposalMessage,
}).make({
  init: () => null,
  update: { Pressed: ($) => $.model },
  view: (h) => {
    const { direction, width, state } = h.props;
    const found = directions.find((candidate) => candidate.id === direction);
    if (!found) {
      return h.p.children(`Unknown direction ${direction}`);
    }
    return h.div.children(state === 'list' ? found.screen(h, width) : found.state(h, state));
  },
});

function frame(h: ProposalH, label: string, direction: string, width: Width, state: State) {
  return h.figure
    .key(`${direction}-${width}-${state}`)
    .class(
      width === 'phone'
        ? 'flex w-97.5 shrink-0 flex-col gap-2'
        : 'flex w-256 shrink-0 flex-col gap-2',
    )
    .children(
      h.figcaption.class('text-caption text-fg-muted').children(label),
      h.div
        .class('overflow-hidden rounded-surface border border-line')
        .children(
          Frame(h, { key: `${direction}-${width}-${state}`, props: { direction, width, state } }),
        ),
    );
}

function section(h: ProposalH, direction: Direction) {
  const isPick = direction.id === recommended;
  return h.section
    .key(direction.id)
    .attr('aria-labelledby', `proposal-${direction.id}`)
    .class('flex flex-col gap-4')
    .children(
      h.header
        .class('flex max-w-xl flex-col gap-2')
        .children(
          h.div
            .class('flex items-center gap-3')
            .children(
              h.h2
                .id(`proposal-${direction.id}`)
                .class('text-title font-semibold tracking-tight text-fg')
                .children(direction.heading),
              isPick && Badge(h, { label: 'Recommended', variant: 'secondary', size: 'sm' }),
            ),
          h.dl
            .class('flex flex-col gap-1 text-label')
            .children(
              direction.lines.map(([label, text]) =>
                h.div
                  .key(label)
                  .class('flex gap-2')
                  .children(
                    h.dt.class('w-20 shrink-0 text-fg-muted').children(label),
                    h.dd.class('min-w-0 text-fg').children(text),
                  ),
              ),
            ),
          isPick && h.p.class('text-label text-accent-text').children(`Why A: ${reason}`),
        ),
      h.div
        .class('flex flex-wrap items-start gap-6')
        .children(
          frame(h, 'Phone, 390 px', direction.id, 'phone', 'list'),
          frame(h, 'Desktop, 1024 px', direction.id, 'desktop', 'list'),
        ),
      h.div
        .class('flex flex-wrap items-start gap-6')
        .children(states.map(([state, label]) => frame(h, label, direction.id, 'phone', state))),
    );
}

export const NotesListProposal = Html.component({
  name: 'NotesListProposal',
  model: Schema.Null,
  message: ProposalMessage,
}).make({
  init: () => null,
  update: { Pressed: ($) => $.model },
  view: (h) =>
    h.main.class('flex min-h-dvh flex-col gap-12 bg-bg p-6 text-fg').children(
      h.header
        .class('flex max-w-xl flex-col gap-2')
        .children(
          h.h1
            .class('text-heading font-semibold tracking-heading text-fg')
            .children('Notes screen: choose a direction'),
          h.p
            .class('text-label text-fg-muted')
            .children(
              'The job: capture a note in a space in one step, and find it again. Today first, then three directions.',
            ),
        ),
      directions.map((direction) => section(h, direction)),
      h.section
        .attr('aria-labelledby', 'proposal-question')
        .class('flex max-w-xl flex-col gap-2 border-t border-line pt-6')
        .children(
          h.h2
            .id('proposal-question')
            .class('text-title font-semibold tracking-tight text-fg')
            .children('Which direction: A, B or C?'),
          h.p.class('text-label text-fg-muted').children('“B, but …” works too.'),
        ),
    ),
});
