import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockIssueTracker } from '@/src/gallery-block-issue-tracker';

const Inner = Native.component({
  name: 'NativeIssueTrackerInner',
  reads: nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockIssueTracker(h)['block-issue-tracker'](),
});

const Root = Native.component({
  name: 'NativeIssueTrackerTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => String(n.props?.['accessibilityLabel']).startsWith(label)),
  );

const run = (body: Effect.Effect<void, unknown, never>) => Effect.runPromise(body);
const layers = Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'));

test('native issue tracker reads each row as one sentence and opens it on press', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.get(labelled('Cycle 24 issues'))?.props?.['accessibilityRole']).toBe('list');
      expect(
        play.root.get(
          labelled(
            'ENG-142, Implement OAuth2 flow, Urgent priority, In progress, Assigned to Maya Chen',
          ),
        ),
      ).toBeDefined();
      expect(
        play.root.get(
          labelled('ENG-137, Refactor auth middleware, Low priority, Todo, Unassigned'),
        ),
      ).toBeDefined();

      yield* play.fire(labelled('ENG-141'), 'press');
      expect(play.root.text()).toContain('Opened ENG-141');
    }).pipe(Effect.scoped, Effect.provide(layers)),
  ));

test('native issue tracker shows loading, an error that retries, and empty', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(
        play.root.get(labelled('Loading issues'))?.props?.['accessibilityState'],
      ).toMatchObject({
        busy: true,
      });
      expect(play.root.text()).toContain('No issues in this cycle yet.');
      expect(play.root.text()).toContain('Could not load the issues.');

      yield* play.fire(labelled('Try again'), 'press');
      yield* TestClock.adjust('700 millis');
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('Could not load the issues.');
      expect(Locator.all(play.root.container, labelled('Cycle 24 issues')).length).toBe(2);
    }).pipe(Effect.scoped, Effect.provide(layers)),
  ));
