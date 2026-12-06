import { textEffects } from '@repo/design-system/ui/styles/text-effects';
import type { TextFlipOptions } from '@repo/design-system/ui/text-flip-options';
import {
  FLIP_DEFAULT_INTERVAL_MS,
  FlipMessage,
  FlipModel,
  flipAdvance,
  flipInitial,
  flipProps,
  flipSentence,
  flipSubscriptions,
  flipWord,
} from '@repo/design-system/ui/text-flip-state';
import { textEffectsWeb } from '@repo/design-system/ui/web/internal/text-effects.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const prefersReducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const phaseStyle = (phase: 'resting' | 'leaving' | 'staged') => {
  if (phase === 'leaving') {
    return textEffectsWeb.flipLeaving;
  }
  return phase === 'staged' ? textEffectsWeb.flipStaged : textEffectsWeb.flipResting;
};

const Control = Html.component({
  name: 'TextFlip',
  props: flipProps,
  model: FlipModel,
  message: FlipMessage,
}).make({
  init: () => flipInitial(),
  update: {
    Elapsed: ($, message) => $.evolve(flipAdvance($.model, $.props.words.length, message)),
  },
  subscriptions: ({ model, props }) => flipSubscriptions(model, props),
  view: (h, model) => {
    const { prefix, words, className, wordClassName } = h.props;
    return h.div.class(stylex.props(textEffects.flip).className, className).children(
      h.span
        .key('sentence')
        .class(stylex.props(textEffectsWeb.srOnly).className)
        .children(flipSentence(prefix, words)),
      h.span.key('prefix').attr('aria-hidden', 'true').children(prefix),
      h.span
        .key('word')
        .attr('aria-hidden', 'true')
        .attr('data-flip-phase', model.phase)
        .class(
          stylex.props(textEffects.flipWord, textEffectsWeb.flipWord, phaseStyle(model.phase))
            .className,
          wordClassName,
        )
        .children(flipWord(words, model.index)),
    );
  },
});

/** A fixed phrase followed by a word that flips through a list. */
export const TextFlip = <M>(h: Html.H<M>, options: TextFlipOptions) =>
  Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      prefix: options.prefix,
      words: options.words,
      interval: options.interval ?? FLIP_DEFAULT_INTERVAL_MS,
      reducedMotion: options.reducedMotion ?? prefersReducedMotion(),
      ...(options.className === undefined ? {} : { className: options.className }),
      ...(options.wordClassName === undefined ? {} : { wordClassName: options.wordClassName }),
    },
  });
