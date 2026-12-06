import { expect, test } from 'bun:test';

import { Effect, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockIssueTracker } from '@/src/gallery-block-issue-tracker';

const Demo = Html.component({
  name: 'BlockIssueTrackerTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockIssueTracker(h)['block-issue-tracker'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(TestHost.layer())));

test('web issue tracker renders issue rows and statuses', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('ENG-142');
      expect(play.root.text()).toContain('Implement OAuth2 flow');
      expect(play.root.text()).toContain('In Progress');
      expect(play.root.text()).toContain('Update Figma tokens export script');
      expect(play.root.text()).toContain('Done');
      expect(play.root.text()).toContain('M');
    }),
  ));
