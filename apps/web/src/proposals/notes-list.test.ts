import { expect, test } from 'bun:test';

import { Effect, Layer } from 'effect';
import type { Scope } from 'effect';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { NotesListProposal } from '@/src/proposals/notes-list';

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

test('the notes-list proposal shows today and three directions, each at both widths with its states', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(NotesListProposal, {});
      for (const heading of [
        'Today',
        'A. Spaces rail',
        'B. Composer first',
        'C. Spaces overview',
      ]) {
        expect(play.root.all(HtmlLocator.role('heading', { name: heading }))).toHaveLength(1);
      }
      for (const caption of ['Phone, 390 px', 'Desktop, 1024 px', 'Empty', 'Loading', 'Error']) {
        const frames = play.root.all(
          Locator.and(Locator.tag('figcaption'), Locator.text(caption, { exact: true })),
        );
        expect(frames).toHaveLength(4);
      }
      expect(play.root.text()).toContain('Recommended');
      expect(
        play.root.all(HtmlLocator.role('heading', { name: 'Which direction: A, B or C?' })),
      ).toHaveLength(1);
    }),
  ));

test('A and B show the labelled composer in every frame, and C inside a space', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(NotesListProposal, {});
      const primaries = play.root.all(HtmlLocator.role('button', { name: 'Add note' }));
      // A and B show the composer in 5 frames each. C's overview frames show "New space" instead.
      expect(primaries).toHaveLength(13);
    }),
  ));
