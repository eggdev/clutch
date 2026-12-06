import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Play, TestHost } from 'effect/ui/testing';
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

test('native issue tracker renders issue rows and statuses', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('ENG-142');
      expect(play.root.text()).toContain('Implement OAuth2 flow');
      expect(play.root.text()).toContain('In Progress');
      expect(play.root.text()).toContain('Update Figma tokens export script');
      expect(play.root.text()).toContain('Done');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
