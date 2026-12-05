import { navigateOnboardingKey } from '@repo/design-system/ui/ix-onboarding-navigation';
import type { OnboardingStepperOptions } from '@repo/design-system/ui/ix-onboarding-options';
import {
  onboardingBindings,
  onboardingBehavior,
  onboardingSpec,
  onboardingScene,
  OnboardingFlowMessage,
} from '@repo/design-system/ui/ix-onboarding-state';
import { Button } from '@repo/design-system/ui/web/button';
import { Card } from '@repo/design-system/ui/web/card';
import { renderOnboardingMarkers } from '@repo/design-system/ui/web/internal/onboarding-markers';
import { onboardingPanel as s } from '@repo/design-system/ui/web/internal/onboarding-panel.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect } from 'effect';
import { Component, Mount } from 'effect/ui';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';

type PanelStyle = (typeof s)[keyof typeof s];
const cx = (...styles: Array<PanelStyle | null | undefined>) => stylex.props(...styles).className;

const navigationKeys = Mount.make('OnboardingNavigationKeys', {}, (node: unknown) =>
  Effect.gen(function* () {
    if (!(node instanceof HTMLElement)) {
      return Component.noop;
    }
    const keydown = (event: KeyboardEvent) => {
      const buttons = [...node.querySelectorAll<HTMLButtonElement>('button')];
      const index = event.target instanceof HTMLButtonElement ? buttons.indexOf(event.target) : -1;
      if (index === -1) {
        return;
      }
      const { change } = navigateOnboardingKey(
        { index, furthest: buttons.length - 1, listSeq: 0, focusPending: false },
        event.key,
        buttons.length,
      );
      if (change) {
        event.preventDefault();
        const button = buttons[change.index];
        button?.focus();
        button?.click();
      }
    };
    node.addEventListener('keydown', keydown);
    yield* Effect.addFinalizer(() =>
      Effect.sync(() => node.removeEventListener('keydown', keydown)),
    );
    return yield* Effect.never;
  }).pipe(Effect.scoped),
);

const Control = Html.component(onboardingSpec).make({
  ...onboardingBehavior,
  parts: (p, model) => ({
    ...onboardingScene(p.props, model),
    previous: p.part('button', (button) => button.on('click', OnboardingFlowMessage.Previous())),
    next: p.part('button', (button) => button.on('click', OnboardingFlowMessage.Next())),
    skip: p.part('button', (button) => button.on('click', OnboardingFlowMessage.Skip())),
    reachedStep: p.part('button', (button, index: number) =>
      button.on('click', OnboardingFlowMessage.Move({ index, intent: 'list' })),
    ),
  }),
});

export function OnboardingStepper<M, R = never>(
  h: Html.H<M>,
  options: OnboardingStepperOptions<M, View.Input<M, R>>,
) {
  const { steps } = options;
  return Control(h, {
    ...onboardingBindings(options),
    view: (parts) => {
      const host = h;
      const { index, furthest, complete } = parts;
      const step = steps[index];
      if (!step) {
        return host.div;
      }
      const markerOptions = {
        steps,
        style: options.progressStyle ?? 'segments',
        labelMode: options.labelMode ?? ('all' as const),
        ...(options.progressLabel === undefined ? {} : { progressLabel: options.progressLabel }),
      };
      return Card(host)
        .class(cx(s.root), options.className)
        .attr('data-testid', 'onboarding-stepper')
        .children(
          host.p
            .class(cx(s.live))
            .attrs({ 'aria-live': 'polite', 'aria-atomic': 'true' })
            .children(
              complete
                ? 'Onboarding complete'
                : `Step ${index + 1} of ${steps.length}: ${step.title}`,
            ),
          complete
            ? host.div
                .attr('role', 'group')
                .attr('aria-label', 'Onboarding complete')
                .attr('tabindex', '-1')
                .class(cx(s.completion))
                .children(
                  options.completion ?? [
                    host.h2.class(cx(s.completionTitle)).children('Onboarding complete'),
                    host.p
                      .class(cx(s.completionDescription))
                      .children('Your choices are ready to use.'),
                  ],
                )
            : host.div.children(
                host.div.class(cx(s.header)).children(
                  host.nav
                    .class(cx(s.stepNav))
                    .onMount(navigationKeys({}))
                    .attrs({ 'aria-label': options.progressLabel ?? 'Onboarding steps' })
                    .children(
                      host.ol.class(cx(s.navigation)).children(
                        steps.map((item, stepIndex) => {
                          const reached = stepIndex <= furthest;
                          const current = stepIndex === index;
                          return host.li.key(item.id).children(
                            reached
                              ? parts.reachedStep(
                                  host.button
                                    .attrs({
                                      type: 'button',
                                      tabindex: current ? '0' : '-1',
                                      'aria-current': current ? 'step' : undefined,
                                      'aria-label': `Step ${stepIndex + 1} of ${steps.length}: ${item.label}`,
                                    })
                                    .class(cx(s.stepButton))
                                    .children(item.label),
                                  stepIndex,
                                )
                              : host.span.class(cx(s.stepLabel)).children(item.label),
                          );
                        }),
                      ),
                    ),
                  renderOnboardingMarkers(host, { index, furthest }, markerOptions),
                ),
                host.div.class(cx(s.content)).children(
                  host.div
                    .attr('data-step', step.id)
                    .attr('role', 'group')
                    .attr('aria-label', step.title)
                    .class(cx(s.panel))
                    .children(
                      host.h2.class(cx(s.title)).children(step.title),
                      step.description
                        ? host.p.class(cx(s.description)).children(step.description)
                        : null,
                      step.content
                        ? host.div.class(cx(s.stepContent)).children(step.content)
                        : null,
                    ),
                ),
                host.div.class(cx(s.footer)).children(
                  options.onSkip
                    ? parts.skip(
                        Button(host, {
                          label: options.skipLabel ?? 'Skip for now',
                          className: cx(s.skip),
                        }),
                      )
                    : null,
                  index > 0
                    ? parts.previous(
                        Button(host, {
                          label: options.backLabel ?? 'Previous step',
                          className: cx(s.back),
                        }),
                      )
                    : null,
                  parts.next(
                    Button(host, {
                      label:
                        index === steps.length - 1
                          ? (options.finishLabel ?? 'Finish')
                          : (options.nextLabel ?? 'Next step'),
                      disabled: step.complete === false,
                      className: cx(s.next, step.complete === false ? s.nextDisabled : null),
                    }),
                  ),
                ),
              ),
        );
    },
  });
}
