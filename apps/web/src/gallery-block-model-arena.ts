import {
  ArenaIntent as Intent,
  arenaData as data,
  arenaInitial,
  arenaSample as sample,
} from '@repo/application/ui/gallery-block-model-arena';
import { retryInitial, retrySample, retryState } from '@repo/application/ui/gallery-block-retry';
import { BlockModelArena } from '@repo/design-system/ui/web/block-model-arena';
import { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

const Live = Html.component(sample.spec).make({
  ...sample.state,
  view: (h, model) =>
    BlockModelArena(h, {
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

const failing = retrySample('GalleryBlockModelArenaRetry');

/** The leaderboard fails to load; Try again loads it. */
const Failing = Html.component(failing.spec).make({
  ...failing.state,
  view: (h, model) =>
    BlockModelArena(h, {
      ...data,
      ...retryState(
        failing,
        model,
        'The leaderboard did not load. Check your connection and try again.',
      ),
    }),
});

export function galleryBlockModelArena<M>(h: Html.H<M>) {
  return {
    'block-model-arena': () =>
      blockStates(
        h,
        Live(h, { key: 'model-arena-live', props: arenaInitial }),
        BlockModelArena(h, { key: 'model-arena-loading', ...data, status: 'loading' }),
        Failing(h, { key: 'model-arena-error', props: retryInitial }),
        BlockModelArena(h, { key: 'model-arena-empty', ...data, standings: [] }),
      ),
  };
}
