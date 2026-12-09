import { Effect } from 'effect';
import { Play } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockMarketTerminal } from '@/src/gallery-block-market-terminal';
import { galleryRoot, labelled, runNative, wait } from '@/src/gallery-block-testing';

const Root = galleryRoot('NativeMarketTerminalTest', (h) =>
  galleryBlockMarketTerminal(h)['block-market-terminal'](),
);

test('native market terminal switches watchlist symbol and places order', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Fernhill Health, Northbridge exchange');
      expect(play.root.text()).toContain('Order FERN');

      yield* play.fire(labelled('MDBK, Meadowbrook Care'), 'press');
      expect(play.root.text()).toContain('Order MDBK');

      yield* play.fire(labelled('Place buy order'), 'press');
      yield* wait(700);
      expect(play.root.text()).toContain('Buy 10 MDBK');
    }),
  ));

test('native market terminal shows loading, an error that retries and an empty state', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.all(labelled('Loading')).length).toBe(1);
      expect(play.root.text()).toContain('Could not load the listings. Try again.');
      expect(play.root.text()).toContain('No listings yet');

      yield* play.fire(labelled('Retry'), 'press');
      yield* wait(700);
      expect(play.root.all(labelled('Place buy order')).length).toBe(2);
    }),
  ));
