import { stepState, stepStateLabel, stepsLabels } from '@repo/design-system/ui/steps-options';
import type { Step, StepsOptions } from '@repo/design-system/ui/steps-options';
import { steps } from '@repo/design-system/ui/styles/steps';
import { Icon } from '@repo/design-system/ui/web/icon';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const checkIcon = [['path', { d: 'M20 6 9 17l-5-5' }]] as const;

export function Steps<M>(h: Html.H<M>, options: StepsOptions) {
  const horizontal = (options.orientation ?? 'horizontal') === 'horizontal';
  const labels = { ...stepsLabels, ...options.labels };
  return h.div
    .class(
      stylex.props(steps.root, horizontal ? null : steps.verticalRoot).className,
      options.className,
    )
    .attrs({
      role: 'list',
      'aria-label': labels.list,
      'data-orientation': horizontal ? 'horizontal' : 'vertical',
    })
    .children(
      options.steps.map((step: Step, index) => {
        const state = stepState(index, options.currentStep);
        const completed = state === 'completed';
        const current = state === 'current';
        const last = index === options.steps.length - 1;
        const markerState = steps[state];
        return h.div
          .key(String(index))
          .class(stylex.props(steps.item, horizontal ? null : steps.verticalItem).className)
          .attrs({
            role: 'listitem',
            'aria-current': current ? 'step' : undefined,
            'data-state': state,
          })
          .children(
            h.div
              .class(
                stylex.props(
                  steps.markerRow,
                  horizontal ? null : steps.verticalMarkerRow,
                  horizontal && !last ? steps.markerRowWithConnector : null,
                ).className,
              )
              .children(
                h.div
                  .class(stylex.props(steps.marker, markerState).className)
                  .attrs({ 'aria-hidden': 'true' })
                  .children(completed ? Icon(h, { icon: checkIcon, size: 16 }) : String(index + 1)),
                horizontal && !last
                  ? h.div
                      .class(
                        stylex.props(steps.connector, completed ? steps.completedConnector : null)
                          .className,
                      )
                      .attrs({ 'aria-hidden': 'true' })
                  : null,
              ),
            h.div
              .class(
                stylex.props(steps.content, horizontal ? null : steps.verticalContent).className,
              )
              .children(
                h.p
                  .class(stylex.props(steps.title, current ? steps.currentTitle : null).className)
                  .children(
                    step.title,
                    h.span
                      .class(stylex.props(a11y.hidden).className)
                      .children(`, ${stepStateLabel(labels, state)}`),
                  ),
                step.description === undefined
                  ? null
                  : h.p.class(stylex.props(steps.description).className).children(step.description),
              ),
            !horizontal && !last
              ? h.div
                  .class(
                    stylex.props(
                      steps.verticalConnector,
                      completed ? steps.completedConnector : null,
                    ).className,
                  )
                  .attrs({ 'aria-hidden': 'true' })
              : null,
          );
      }),
    );
}
