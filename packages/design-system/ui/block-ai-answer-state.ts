import { beatSubscription } from '@repo/design-system/ui/agent-kit';
import { LEAD, MAIN, topicFor, unitsOfAnswer } from '@repo/design-system/ui/block-ai-answer-data';
import { defaultAnswerWordMs } from '@repo/design-system/ui/block-ai-answer-options';
import { COPIED_MS, makeReplyCopy } from '@repo/design-system/ui/block-reply-copy';
import { ClipboardWriter } from '@repo/design-system/ui/copy-state';
import { Effect, Schema, Stream } from 'effect';
import { Subscription, UiSchema } from 'effect/ui';
import type { Component } from 'effect/ui';

export const AnswerMessage = UiSchema.TaggedEnum({
  Typed: { value: Schema.String },
  Asked: { topic: Schema.Number, question: Schema.String },
  Submitted: {},
  Regenerated: { variant: Schema.String },
  Stopped: {},
  Tick: {},
  ToggledThought: {},
  ToggledSources: {},
  Cited: { n: Schema.Number },
  Rated: { rating: Schema.Literals(['up', 'down']) },
  NewThread: {},
  Copy: { id: Schema.String, value: Schema.String },
  Copied: { id: Schema.String },
  CopyReset: { generation: Schema.Number },
});

const Rating = Schema.Literals(['', 'up', 'down']);

export const answerSpec = {
  name: 'DesignSystemBlockAiAnswer',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    wordMs: Schema.optional(Schema.Number),
    writeText: Schema.optional(ClipboardWriter),
  }),
  model: Schema.Struct({
    /** -1: no thread yet. 0: the main answer. 1 to 3: a related question. 4: a typed follow-up. */
    topic: Schema.Number,
    question: Schema.String,
    variant: Schema.String,
    draft: Schema.String,
    live: Schema.Boolean,
    tick: Schema.Number,
    run: Schema.Number,
    /** Units on screen once the answer stopped early; -1 when all of them are. */
    shown: Schema.Number,
    stopped: Schema.Boolean,
    thought: Schema.Boolean,
    sources: Schema.Boolean,
    lit: Schema.Number,
    rating: Rating,
    /** The id of the button that has just copied, or "". */
    copied: Schema.String,
    copyGeneration: Schema.Number,
  }),
  message: AnswerMessage,
} as const;

export type AnswerModel = typeof answerSpec.model.Type;
type Update = Component.Update<
  AnswerModel,
  typeof AnswerMessage.Type,
  never,
  typeof answerSpec.props.Type
>;

const copyAnswer = makeReplyCopy('BlockAiAnswerCopy', (id) => AnswerMessage.Copied({ id }));

/** What a fresh answer starts from: nothing shown, nothing opened or rated. */
const fresh = {
  live: true,
  tick: 0,
  shown: 0,
  stopped: false,
  thought: false,
  sources: false,
  lit: 0,
  rating: '' as const,
};

const ask = ($: Update, topic: number, question: string) => {
  const m = $.model;
  if (m.live) {
    return m;
  }
  return $.evolve({ topic, question, variant: 'full', draft: '', run: m.run + 1, ...fresh });
};

type Msg = typeof AnswerMessage.Type;

/** The messages that change the thread itself: a question, a new run, Stop and the beats. */
const thread = ($: Update, message: Msg) => {
  const m = $.model;
  switch (message._tag) {
    case 'Typed': {
      return $.evolve({ draft: message.value });
    }
    case 'Asked': {
      return ask($, message.topic, message.question);
    }
    case 'Submitted': {
      const text = m.draft.trim();
      return text === '' || m.live ? m : ask($, topicFor(text), text);
    }
    case 'Regenerated': {
      if (m.live || m.topic < 0) {
        return m;
      }
      return $.evolve({ variant: message.variant, run: m.run + 1, ...fresh });
    }
    case 'Stopped': {
      return m.live
        ? $.evolve({ live: false, stopped: true, shown: Math.max(0, m.tick - LEAD) })
        : m;
    }
    case 'Tick': {
      if (!m.live) {
        return m;
      }
      const total = LEAD + unitsOfAnswer(m.topic, m.question, m.variant);
      const tick = m.tick + 1;
      return tick >= total ? $.evolve({ live: false, shown: -1, tick: total }) : $.evolve({ tick });
    }
    case 'NewThread': {
      return $.evolve({
        topic: -1,
        question: '',
        live: false,
        tick: 0,
        shown: -1,
        stopped: false,
        thought: false,
        sources: false,
        lit: 0,
        rating: '',
        draft: '',
        run: m.run + 1,
      });
    }
    default: {
      return m;
    }
  }
};

/** The messages that change what is open or marked on the answer, and Copy. */
const parts = ($: Update, message: Msg) => {
  const m = $.model;
  switch (message._tag) {
    case 'ToggledThought': {
      return $.evolve({ thought: !m.thought });
    }
    case 'ToggledSources': {
      return $.evolve({ sources: !m.sources, lit: m.sources ? 0 : m.lit });
    }
    case 'Cited': {
      return $.evolve({ sources: true, lit: message.n });
    }
    case 'Rated': {
      return $.evolve({ rating: m.rating === message.rating ? '' : message.rating });
    }
    case 'Copy': {
      return $.run(
        copyAnswer.make({ id: message.id, value: message.value, writeText: $.props.writeText }),
      );
    }
    case 'Copied': {
      return message.id === ''
        ? m
        : $.evolve({ copied: message.id, copyGeneration: m.copyGeneration + 1 });
    }
    case 'CopyReset': {
      return message.generation === m.copyGeneration ? $.evolve({ copied: '' }) : m;
    }
    default: {
      return m;
    }
  }
};

export const answerState = {
  init: (): AnswerModel => ({
    topic: 0,
    question: MAIN.question,
    variant: 'full',
    draft: '',
    live: false,
    tick: 0,
    run: 0,
    shown: -1,
    stopped: false,
    thought: false,
    sources: false,
    lit: 0,
    rating: '',
    copied: '',
    copyGeneration: 0,
  }),
  update: ($: Update, message: Msg) => {
    const next = thread($, message);
    return next === $.model ? parts($, message) : next;
  },
  /** One word at a time while an answer streams: Stop or Escape ends the beats at once. */
  subscriptions: ({
    model,
    props,
  }: {
    readonly model: AnswerModel;
    readonly props: { readonly wordMs?: number | undefined };
  }) => [
    beatSubscription(
      'block-ai-answer-word',
      model.live,
      [model.run, model.tick],
      props.wordMs ?? defaultAnswerWordMs,
      AnswerMessage.Tick(),
    ),
    model.copied !== '' &&
      Subscription.make('block-ai-answer-copied', model.copyGeneration, (generation) =>
        Stream.fromEffect(Effect.sleep(COPIED_MS)).pipe(
          Stream.as(AnswerMessage.CopyReset({ generation })),
        ),
      ),
  ],
};

/** What a view draws from the model. */
export const answerView = (model: AnswerModel) => {
  const has = model.topic >= 0;
  const units = has ? unitsOfAnswer(model.topic, model.question, model.variant) : 0;
  const thinking = model.live && model.tick <= LEAD;
  let count = units;
  if (model.live) {
    count = Math.max(0, model.tick - LEAD);
  } else if (model.shown >= 0) {
    count = model.shown;
  }
  const complete =
    has && !model.live && !model.stopped && (model.shown < 0 || model.shown >= units);
  let status = '';
  if (thinking) {
    status = 'Reading sources';
  } else if (model.live) {
    status = 'Writing the answer';
  } else if (complete) {
    status = 'Answer ready';
  } else if (model.stopped) {
    status = 'Stopped';
  }
  return { has, units, thinking, count, complete, status };
};
