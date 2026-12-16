import { expect, test } from 'bun:test';

import { Effect, Layer } from 'effect';
import type { Scope } from 'effect';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { NotesListProposal } from '@/src/proposals/notes-list';

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

test('the adopted comparison keeps both widths and no undecided options', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(NotesListProposal, {});
      for (const name of ['Today', 'C. Relay Study 06']) {
        expect(play.root.all(HtmlLocator.role('heading', { name }))).toHaveLength(1);
        for (const width of ['a phone', 'desktop']) {
          expect(play.root.all(Locator.attr('alt', `${name} on ${width}`))).toHaveLength(1);
        }
      }
    }),
  ));
