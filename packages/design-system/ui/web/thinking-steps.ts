import { thinkingSteps } from '@repo/design-system/ui/styles/thinking-steps';
import type {
  ThinkingStepOptions,
  ThinkingStepSourcesOptions,
  ThinkingStepsOptions,
} from '@repo/design-system/ui/thinking-steps-options';
import { showsDescription, statusLabel } from '@repo/design-system/ui/thinking-steps-state';
import { Icon } from '@repo/design-system/ui/web/icon';
import {
  chipDelays,
  thinkingStepsMotion,
} from '@repo/design-system/ui/web/internal/thinking-steps.stylex';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';
import { Check } from 'lucide';

function dot<M>(h: Html.H<M>, status: 'complete' | 'active' | 'pending') {
  const base = h.span.attr('aria-hidden', 'true');
  if (status === 'complete') {
    return base
      .class(stylex.props(thinkingSteps.dot, thinkingSteps.dotComplete).className)
      .children(Icon(h, { icon: Check, size: 10, strokeWidth: 2 }));
  }
  if (status === 'active') {
    return base
      .class(stylex.props(thinkingSteps.dot, thinkingSteps.dotActive).className)
      .children(
        h.span.class(stylex.props(thinkingSteps.halo, thinkingStepsMotion.halo).className),
        h.span.class(stylex.props(thinkingSteps.core).className),
      );
  }
  return base
    .class(stylex.props(thinkingSteps.dot).className)
    .children(h.span.class(stylex.props(thinkingSteps.hollow).className));
}

/** The list of steps. The caller adds the steps with `.children(...)`. */
export function ThinkingSteps<M>(h: Html.H<M>, options: ThinkingStepsOptions = {}) {
  const root = options.key === undefined ? h.div : h.div.key(options.key);
  return root
    .attr('role', 'list')
    .class(stylex.props(thinkingSteps.list).className, options.className);
}

/** One step: a status dot on a rail, a title and, once started, a description. */
export function ThinkingStep<M, R = never>(
  h: Html.H<M>,
  options: ThinkingStepOptions<View.Input<M, R>>,
) {
  const status = options.status ?? 'pending';
  const connector = options.showConnector ?? true;
  return h.div
    .key(options.key ?? options.title)
    .class(stylex.props(thinkingSteps.step, thinkingStepsMotion.step).className, options.className)
    .attrs({
      role: 'listitem',
      'data-status': status,
      'aria-current': status === 'active' ? 'step' : undefined,
      'aria-label': `${options.title}, ${statusLabel(status)}`,
    })
    .children(
      h.div
        .class(stylex.props(thinkingSteps.rail).className)
        .children(
          dot(h, status),
          connector
            ? h.span
                .attr('aria-hidden', 'true')
                .class(
                  stylex.props(
                    thinkingSteps.connector,
                    status === 'complete' && thinkingSteps.connectorDone,
                  ).className,
                )
            : null,
        ),
      h.div
        .class(stylex.props(thinkingSteps.body).className)
        .children(
          h.span
            .class(
              stylex.props(thinkingSteps.title, status === 'pending' && thinkingSteps.titlePending)
                .className,
            )
            .children(options.title),
          options.description === undefined || !showsDescription(status, options.description)
            ? null
            : h.div
                .class(stylex.props(thinkingSteps.description).className)
                .children(options.description),
        ),
    );
}

/** A row of source chips. Each pops in 40 ms after the one before. */
export function ThinkingStepSources<M, R = never>(
  h: Html.H<M>,
  options: ThinkingStepSourcesOptions<View.Input<M, R>>,
) {
  return h.div.class(stylex.props(thinkingSteps.sources).className, options.className).children(
    options.children.map((child, index) =>
      h.span
        .key(String(index))
        .class(
          stylex.props(
            thinkingSteps.chip,
            thinkingStepsMotion.chip,
            chipDelays[Math.min(index, chipDelays.length - 1)],
          ).className,
        )
        .children(child),
    ),
  );
}
