import {
  onboardingDemoSteps,
  onboardingGalleryInitial,
  onboardingGalleryMessage,
  onboardingGallerySpec,
  onboardingIndicatorRoutes,
  onboardingMainSteps,
  onboardingProgressStyles,
  onboardingTypeLines,
} from '@repo/application/ui/gallery-onboarding';
import { Button } from '@repo/design-system/ui/web/button';
import { renderOnboardingMarkers } from '@repo/design-system/ui/web/internal/onboarding-markers';
import { OnboardingStepper } from '@repo/design-system/ui/web/onboarding-stepper';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const message = onboardingGalleryMessage;
const gallerySpec = onboardingGallerySpec;
type Model = typeof gallerySpec.model.Type;
const names = [
  'ix-onboarding-stepper',
  'ix-onboarding-stepper-circle',
  'ix-onboarding-stepper-dots',
  'ix-onboarding-stepper-fraction',
  'ix-onboarding-stepper-labels',
  'ix-onboarding-stepper-navigation',
  'ix-onboarding-stepper-numbers',
  'ix-onboarding-stepper-path',
  'ix-onboarding-stepper-progress',
  'ix-onboarding-stepper-rail',
  'ix-onboarding-stepper-segments',
  'ix-onboarding-stepper-types',
  'ix-onboarding-stepper-underline',
  'ix-onboarding-stepper-vertical',
] as const;
type Route = (typeof names)[number];
type IndicatorRoute = keyof typeof onboardingIndicatorRoutes;

function isIndicatorRoute(route: Route): route is IndicatorRoute {
  return Object.hasOwn(onboardingIndicatorRoutes, route);
}

const styles = stylex.create({
  card: { width: 420, borderRadius: 16, borderWidth: 1, borderStyle: 'solid', padding: 20 },
  labels: { display: 'flex', flexDirection: 'column', gap: 8 },
  controls: { display: 'flex', flexDirection: 'row', gap: 8, marginTop: 16 },
  choices: { display: 'flex', flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  typeDetails: {
    width: 600,
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    fontFamily: 'monospace',
    fontSize: 12,
  },
  content: { fontSize: 14 },
});

function controls(h: Html.H<typeof message.Type>, model: Model, last: boolean) {
  return h.div.class(stylex.props(styles.controls).className).children(
    Button(h, {
      label: 'Back',
      variant: 'outline',
      small: true,
      onPress: message.Went({ index: Math.max(0, model.index - 1) }),
    }),
    Button(h, {
      label: 'Next',
      variant: 'outline',
      small: true,
      onPress: message.Went({ index: Math.min(onboardingDemoSteps.length - 1, model.index + 1) }),
    }),
    last
      ? Button(h, {
          label: 'Last',
          variant: 'outline',
          small: true,
          onPress: message.Went({ index: onboardingDemoSteps.length - 1 }),
        })
      : null,
  );
}

function indicatorRoute<M>(h: Html.H<M>, route: Route) {
  const config = isIndicatorRoute(route) ? onboardingIndicatorRoutes[route] : undefined;
  const Demo = Html.component(gallerySpec).make({
    init: () => onboardingGalleryInitial,
    update: {
      Went: ($, { index }) => $.evolve({ index, furthest: Math.max($.model.furthest, index) }),
      PickedStyle: ($, { style }) => $.evolve({ style }),
    },
    view: (host, model) => {
      if (route === 'ix-onboarding-stepper-labels') {
        return host.div.class(stylex.props(styles.card).className).children(
          ...(['none', 'current', 'all'] as const).map((labelMode) =>
            host.div
              .key(labelMode)
              .class(stylex.props(styles.labels).className)
              .children(
                renderOnboardingMarkers(
                  host,
                  { index: model.index, furthest: model.furthest },
                  {
                    steps: onboardingDemoSteps,
                    style: 'segments',
                    labelMode,
                  },
                ),
              ),
          ),
          controls(host, model, true),
        );
      }
      if (route === 'ix-onboarding-stepper-navigation') {
        return host.div.class(stylex.props(styles.card).className).children(
          renderOnboardingMarkers(
            host,
            { index: model.index, furthest: 2 },
            {
              steps: onboardingDemoSteps,
              style: 'segments',
              labelMode: 'all',
              progressLabel: 'Onboarding progress',
            },
            { onSelect: (index) => message.Went({ index }) },
          ),
          host.p.children(`Current: ${onboardingDemoSteps[model.index]?.label}`),
          controls(host, model, false),
        );
      }
      if (route === 'ix-onboarding-stepper-progress') {
        const { style } = model;
        return host.div.class(stylex.props(styles.card).className).children(
          renderOnboardingMarkers(
            host,
            { index: model.index, furthest: model.furthest },
            { steps: onboardingDemoSteps, style, labelMode: 'all' },
          ),
          controls(host, model, false),
          host.div.class(stylex.props(styles.choices).className).children(
            onboardingProgressStyles.map((item) =>
              Button(host, {
                label: item,
                variant: style === item ? 'default' : 'outline',
                small: true,
                onPress: message.PickedStyle({ style: item }),
              }),
            ),
          ),
        );
      }
      if (route === 'ix-onboarding-stepper-types') {
        return host.div
          .class(stylex.props(styles.typeDetails).className)
          .children(...onboardingTypeLines().map((line) => host.p.key(line).children(line)));
      }
      const style = config?.style ?? 'segments';
      return host.div.class(stylex.props(styles.card).className).children(
        renderOnboardingMarkers(
          host,
          { index: model.index, furthest: model.furthest },
          {
            steps: onboardingDemoSteps,
            style,
            ...(config ? { labelMode: config.labelMode } : {}),
          },
        ),
        controls(host, model, true),
      );
    },
  });
  return Demo(h, {});
}

function main<M>(h: Html.H<M>) {
  return OnboardingStepper<M, never>(h, {
    key: 'main',
    progressStyle: 'segments',
    labelMode: 'all',
    steps: onboardingMainSteps.map((step) => ({
      ...step,
      content:
        'content' in step
          ? h.p.class(stylex.props(styles.content).className).children(step.content)
          : undefined,
    })),
  });
}

export function galleryOnboarding<M>(h: Html.H<M>) {
  return {
    'ix-onboarding-stepper': () => main(h),
    'ix-onboarding-stepper-circle': () => indicatorRoute(h, 'ix-onboarding-stepper-circle'),
    'ix-onboarding-stepper-dots': () => indicatorRoute(h, 'ix-onboarding-stepper-dots'),
    'ix-onboarding-stepper-fraction': () => indicatorRoute(h, 'ix-onboarding-stepper-fraction'),
    'ix-onboarding-stepper-labels': () => indicatorRoute(h, 'ix-onboarding-stepper-labels'),
    'ix-onboarding-stepper-navigation': () => indicatorRoute(h, 'ix-onboarding-stepper-navigation'),
    'ix-onboarding-stepper-numbers': () => indicatorRoute(h, 'ix-onboarding-stepper-numbers'),
    'ix-onboarding-stepper-path': () => indicatorRoute(h, 'ix-onboarding-stepper-path'),
    'ix-onboarding-stepper-progress': () => indicatorRoute(h, 'ix-onboarding-stepper-progress'),
    'ix-onboarding-stepper-rail': () => indicatorRoute(h, 'ix-onboarding-stepper-rail'),
    'ix-onboarding-stepper-segments': () => indicatorRoute(h, 'ix-onboarding-stepper-segments'),
    'ix-onboarding-stepper-types': () => indicatorRoute(h, 'ix-onboarding-stepper-types'),
    'ix-onboarding-stepper-underline': () => indicatorRoute(h, 'ix-onboarding-stepper-underline'),
    'ix-onboarding-stepper-vertical': () => indicatorRoute(h, 'ix-onboarding-stepper-vertical'),
  };
}
