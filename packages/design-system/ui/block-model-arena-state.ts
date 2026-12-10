import { beatSubscription } from '@repo/design-system/ui/agent-kit';
import {
  ARENA_PRESETS,
  ARENA_START,
  ARENA_SWING,
  ARENA_WORD_MS,
  finishAt,
  slotsOf,
} from '@repo/design-system/ui/block-model-arena-data';
import type { ArenaSlot } from '@repo/design-system/ui/block-model-arena-data';
import { modelOf, words } from '@repo/design-system/ui/block-reply-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

const StandingSchema = Schema.Struct({
  id: Schema.String,
  rating: Schema.Number,
  votes: Schema.Number,
});

const SideSchema = Schema.Literals(['a', 'b', 'tie']);

export const BlockModelArenaMessage = UiSchema.TaggedEnum({
  Typed: { value: Schema.String },
  Preset: { index: Schema.Number },
  HideChanged: { hide: Schema.Boolean },
  Ran: {},
  Stopped: {},
  Tick: {},
  Voted: { side: SideSchema },
  NextRound: {},
});

export const blockModelArenaSpec = {
  name: 'DesignSystemBlockModelArena',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    wordMs: Schema.optional(Schema.Number),
  }),
  model: Schema.Struct({
    prompt: Schema.String,
    asked: Schema.String,
    hide: Schema.Boolean,
    phase: Schema.Literals(['idle', 'live', 'done', 'stopped']),
    tick: Schema.Number,
    run: Schema.Number,
    round: Schema.Number,
    vote: Schema.Literals(['', 'a', 'b', 'tie']),
    standings: Schema.Array(StandingSchema),
  }),
  message: BlockModelArenaMessage,
} as const;

const definition = Component.define(blockModelArenaSpec);
const Message = BlockModelArenaMessage;

const state = {
  init: definition.init(() => ({
    prompt: ARENA_PRESETS[0]?.prompt ?? '',
    asked: '',
    hide: true,
    phase: 'idle' as const,
    tick: 0,
    run: 0,
    round: 0,
    vote: '' as const,
    standings: ARENA_START,
  })),
  update: definition.update({
    Typed: ($, { value }) => $.evolve({ prompt: value }),
    Preset: ($, { index }) => $.evolve({ prompt: ARENA_PRESETS[index]?.prompt ?? $.model.prompt }),
    HideChanged: ($, { hide }) => $.evolve({ hide }),
    Ran: ($) => {
      const m = $.model;
      const asked = m.prompt.trim();
      if (asked === '' || m.phase === 'live') {
        return m;
      }
      return $.evolve({
        asked,
        phase: 'live' as const,
        tick: 0,
        run: m.run + 1,
        round: m.phase === 'idle' ? m.round : m.round + 1,
        vote: '' as const,
      });
    },
    Stopped: ($) => ($.model.phase === 'live' ? $.evolve({ phase: 'stopped' as const }) : $.model),
    Tick: ($) => {
      const m = $.model;
      if (m.phase !== 'live') {
        return m;
      }
      const next = m.tick + 1;
      const total = finishAt(slotsOf(m.asked, m.round));
      return next >= total
        ? $.evolve({ phase: 'done' as const, tick: total })
        : $.evolve({ tick: next });
    },
    Voted: ($, { side }) => {
      const m = $.model;
      if (m.phase !== 'done' || m.vote !== '') {
        return m;
      }
      const [a, b] = slotsOf(m.asked, m.round);
      const rating = (id: string) => m.standings.find((s) => s.id === id)?.rating ?? 1200;
      const delta = (id: string, other: string) => {
        if (side === 'tie') {
          return Math.round((rating(other) - rating(id)) / 8);
        }
        return (side === 'a') === (id === a.id) ? ARENA_SWING : -ARENA_SWING;
      };
      return $.evolve({
        vote: side,
        standings: m.standings.map((s) => {
          if (s.id === a.id) {
            return { ...s, rating: s.rating + delta(a.id, b.id), votes: s.votes + 1 };
          }
          if (s.id === b.id) {
            return { ...s, rating: s.rating + delta(b.id, a.id), votes: s.votes + 1 };
          }
          return s;
        }),
      });
    },
    NextRound: ($) =>
      $.evolve({
        phase: 'idle' as const,
        tick: 0,
        vote: '' as const,
        asked: '',
        round: $.model.round + 1,
      }),
  }),
  subscriptions: definition.subscriptions(({ model, props }) => [
    beatSubscription(
      'block-model-arena-word',
      model.phase === 'live',
      [model.run, model.tick],
      props.wordMs ?? ARENA_WORD_MS,
      Message.Tick(),
    ),
  ]),
};

type Model = typeof blockModelArenaSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockModelArenaSpec.props.Type
>;

const blockModelArenaStateRaw = {
  init: state.init,
  subscriptions: state.subscriptions,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

/** Derived view model for `BlockModelArena`, shared by web and native. */
export function blockModelArenaView(model: Model) {
  const live = model.phase === 'live';
  const started = model.phase !== 'idle';
  const slots = slotsOf(model.asked, model.round);
  const revealed = model.vote !== '' || !model.hide;
  const ranked = model.standings.toSorted((x, y) => y.rating - x.rating);
  const top = ranked[0]?.rating ?? 1284;
  const bottom = ranked.at(-1)?.rating ?? 1172;
  const barWidth = (rating: number) =>
    6 + Math.round(((rating - bottom) / Math.max(1, top - bottom)) * 26);

  const statusText = (slot: ArenaSlot): string => {
    if (!started) {
      return '';
    }
    if (model.phase === 'stopped') {
      return 'Stopped';
    }
    if (model.phase === 'done') {
      return 'Done';
    }
    return model.tick <= slot.lead ? 'Thinking' : 'Writing';
  };

  const shownCount = (slot: ArenaSlot): number => {
    if (!started) {
      return 0;
    }
    if (model.phase === 'done') {
      return slot.units;
    }
    return Math.max(0, Math.min(slot.units, model.tick - slot.lead));
  };

  const bodyText = (slot: ArenaSlot): string =>
    started
      ? words(slot.text).slice(0, shownCount(slot)).join('')
      : 'Run a prompt to see this answer.';

  let verdict = '';
  if (model.vote === 'tie') {
    verdict = 'You called it a tie.';
  } else if (model.vote === 'a') {
    verdict = `You picked ${modelOf(slots[0].id).name}.`;
  } else if (model.vote === 'b') {
    verdict = `You picked ${modelOf(slots[1].id).name}.`;
  }

  let liveAnnouncement = '';
  if (live) {
    liveAnnouncement =
      model.tick <= Math.min(slots[0].lead, slots[1].lead)
        ? 'Both models are thinking'
        : 'Both models are writing';
  } else if (model.phase === 'done') {
    liveAnnouncement =
      model.vote === '' ? 'Both answers are ready. Vote for the better one.' : verdict;
  } else if (model.phase === 'stopped') {
    liveAnnouncement = 'Stopped';
  }

  return {
    live,
    started,
    slots,
    revealed,
    ranked,
    barWidth,
    statusText,
    shownCount,
    bodyText,
    verdict,
    liveAnnouncement,
  };
}

type BlockModelArenaStateUpdate = Component.Update<
  typeof blockModelArenaSpec.model.Type,
  typeof blockModelArenaSpec.message.Type,
  never,
  typeof blockModelArenaSpec.props.Type
>;

export const blockModelArenaState = {
  ...blockModelArenaStateRaw,
  update: ($: BlockModelArenaStateUpdate, message: typeof blockModelArenaSpec.message.Type) =>
    blockModelArenaStateRaw.update($, message),
};
