import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { OnboardingStepperOptions } from '@repo/design-system/ui/ix-onboarding-options';
import {
  onboardingBindings,
  onboardingBehavior,
  onboardingSpec,
  onboardingScene,
  OnboardingFlowMessage,
} from '@repo/design-system/ui/ix-onboarding-state';
import { Card, CardContent, CardFooter, CardHeader } from '@repo/design-system/ui/native/card';
import { renderOnboardingMarkers } from '@repo/design-system/ui/native/internal/onboarding-markers';
import { button } from '@repo/design-system/ui/native/styles/button';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const Control = Native.component(onboardingSpec).make({
  ...onboardingBehavior,
  parts: (p, model) => ({
    ...onboardingScene(p.props, model),
    previous: p.part('view', (view) =>
      Pressable({ view }, { onPress: OnboardingFlowMessage.Previous() }),
    ),
    next: p.part('view', (view) => Pressable({ view }, { onPress: OnboardingFlowMessage.Next() })),
    marker: p.part('view', (view, index: number) =>
      Pressable(
        { view },
        {
          onPress: OnboardingFlowMessage.Move({ index, intent: 'list' }),
          props: { disabled: index > onboardingScene(p.props, model).furthest },
        },
      ),
    ),
    navigate: p.part('view', (view) =>
      view.on('accessibilityAction', ({ actionName }) =>
        OnboardingFlowMessage.Move({
          index: onboardingScene(p.props, model).index + (actionName === 'decrement' ? -1 : 1),
          intent: 'list',
        }),
      ),
    ),
    skip: p.part('view', (view) => Pressable({ view }, { onPress: OnboardingFlowMessage.Skip() })),
  }),
});
export function OnboardingStepper<M, R = never>(
  h: ThemedH<M>,
  options: OnboardingStepperOptions<M, Native.NoTextInput<M, R>>,
) {
  const { steps } = options;
  return Control(h, {
    ...onboardingBindings(options),
    view: (parts) => {
      const host = h;
      const { index, furthest, complete } = parts;
      const step = steps[index];
      if (!step) {
        return host.view;
      }
      const markerOptions = {
        steps,
        style: options.progressStyle ?? 'segments',
        labelMode: options.labelMode ?? ('all' as const),
        ...(options.progressLabel === undefined ? {} : { progressLabel: options.progressLabel }),
      };
      const { theme } = host.reads;
      const styles = button(theme);
      const buttonContent = (
        label: string,
        variant: 'ghost' | 'outline' | 'primary',
        disabled = false,
      ) =>
        host.view
          .prop('accessibilityRole', 'button')
          .prop('accessible', true)
          .prop('accessibilityLabel', label)
          .prop('accessibilityState', { disabled })
          .style({
            ...styles.base.view,
            ...styles.regular.view,
            ...styles[variant].view,
            minHeight: 44,
            ...(variant === 'primary' && ({ marginLeft: 'auto' } as const)),
            ...(disabled && styles.disabled.view),
          })
          .children(
            host.text.style({ ...styles.base.text, ...styles[variant].text }).children(label),
          );
      const nextLabel =
        index === steps.length - 1
          ? (options.finishLabel ?? 'Finish')
          : (options.nextLabel ?? 'Next step');
      return Card(host)
        .style({ width: '100%', overflow: 'hidden', borderRadius: 16 })
        .children(
          complete
            ? host.view
                .prop('accessibilityRole', 'summary')
                .prop('accessibilityLabel', 'Onboarding complete')
                .style({ padding: 32, alignItems: 'center', gap: 12 })
                .children(
                  options.completion ?? [
                    host.text
                      .style({ fontSize: 18, fontWeight: '600', color: theme.fg })
                      .children('Onboarding complete'),
                    host.text
                      .style({ fontSize: 14, color: theme.fgMuted })
                      .children('Your choices are ready to use.'),
                  ],
                )
            : host.view.children(
                parts
                  .navigate(
                    CardHeader(host)
                      .prop('accessibilityRole', 'adjustable')
                      .prop('accessible', true)
                      .prop('accessibilityLabel', options.progressLabel ?? 'Onboarding progress')
                      .prop('accessibilityValue', {
                        min: 1,
                        max: steps.length,
                        now: index + 1,
                        text: step.label,
                      })
                      .prop('accessibilityActions', [{ name: 'increment' }, { name: 'decrement' }])
                      .style({ padding: 20, borderBottomWidth: 1, borderBottomColor: theme.line }),
                  )
                  .children(
                    renderOnboardingMarkers(host, { index, furthest }, markerOptions, {
                      decorate: parts.marker,
                    }),
                  ),
                CardContent(host)
                  .style({ padding: 20 })
                  .children(
                    host.view
                      .prop('accessibilityRole', 'summary')
                      .prop('accessibilityLabel', step.title)
                      .children(
                        host.text
                          .style({ fontSize: 18, fontWeight: '600', color: theme.fg })
                          .children(step.title),
                        step.description
                          ? host.text
                              .style({
                                marginTop: 8,
                                fontSize: 14,
                                lineHeight: 22,
                                color: theme.fgMuted,
                              })
                              .children(step.description)
                          : null,
                        step.content && host.view.style({ marginTop: 20 }).children(step.content),
                      ),
                  ),
                CardFooter(host)
                  .style({
                    flexDirection: 'row',
                    gap: 12,
                    borderTopWidth: 1,
                    borderTopColor: h.reads.theme.line,
                    padding: 16,
                    justifyContent: 'flex-end',
                  })
                  .children(
                    options.onSkip &&
                      parts.skip(buttonContent(options.skipLabel ?? 'Skip for now', 'ghost')),
                    index > 0 &&
                      parts.previous(
                        buttonContent(options.backLabel ?? 'Previous step', 'outline'),
                      ),
                    step.complete === false
                      ? buttonContent(nextLabel, 'primary', true)
                      : parts.next(buttonContent(nextLabel, 'primary')),
                  ),
              ),
        );
    },
  });
}
