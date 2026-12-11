import * as Native from '@effect/ui-native/Native';
import {
  ArenaIntent as Intent,
  arenaData as data,
  arenaInitial,
  arenaSample as sample,
} from '@repo/application/ui/gallery-block-model-arena';
import { retryInitial, retrySample, retryState } from '@repo/application/ui/gallery-block-retry';
import { blockModelArena } from '@repo/design-system/ui/native/block-model-arena';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

import { blockStates } from '@/src/gallery-block-states';

const Live = Native.component({ ...sample.spec, reads: nativeThemeReads }).make({
  ...sample.state,
  view: (h, model) =>
    blockModelArena(h, {
      key: 'model-arena',
      ...data,
      standings: model.data.standings,
      ...(model.data.round === null ? {} : { round: model.data.round }),
      ...(model.data.vote === null ? {} : { vote: model.data.vote }),
      votePending: sample.pending(model, (intent) => intent._tag === 'Vote'),
      onRun: (prompt) => sample.ask(Intent.Run({ prompt })),
      onStop: () => sample.ask(Intent.Stop()),
      onVote: (vote) => sample.ask(Intent.Vote({ vote })),
      onNextRound: () => sample.ask(Intent.NextRound()),
    }),
});

const failing = retrySample('NativeGalleryBlockModelArenaRetry');

/** The leaderboard fails to load; Try again loads it. */
const Failing = Native.component({ ...failing.spec, reads: nativeThemeReads }).make({
  ...failing.state,
  view: (h, model) =>
    blockModelArena(h, {
      ...data,
      ...retryState(
        failing,
        model,
        'The leaderboard did not load. Check your connection and try again.',
      ),
    }),
});

export function galleryBlockModelArena<M>(h: ThemedH<M>) {
  return {
    'block-model-arena': () =>
      blockStates(
        h,
        Live(h, { key: 'model-arena-live', props: arenaInitial }),
        blockModelArena(h, { key: 'model-arena-loading', ...data, status: 'loading' }),
        Failing(h, { key: 'model-arena-error', props: retryInitial }),
        blockModelArena(h, { key: 'model-arena-empty', ...data, standings: [] }),
      ),
  };
}
