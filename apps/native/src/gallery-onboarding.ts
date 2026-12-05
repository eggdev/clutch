import * as Native from '@effect/ui-native/Native';
import {
  onboardingDemoSteps,
  onboardingGalleryInitial,
  onboardingGalleryMessage as message,
  onboardingGallerySpec,
  onboardingIndicatorRoutes,
  onboardingMainSteps,
  onboardingProgressStyles,
  onboardingTypeLines,
} from '@repo/application/ui/gallery-onboarding';
import { Button } from '@repo/design-system/ui/native/button';
import { renderOnboardingMarkers } from '@repo/design-system/ui/native/internal/onboarding-markers';
import { OnboardingStepper } from '@repo/design-system/ui/native/onboarding-stepper';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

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
const gallerySpec = onboardingGallerySpec;
type Model = typeof gallerySpec.model.Type;

function isIndicatorRoute(route: Route): route is IndicatorRoute {
  return Object.hasOwn(onboardingIndicatorRoutes, route);
}

function controls(h: ThemedH<typeof message.Type>, model: Model, last: boolean) {
  return h.view.style({ flexDirection: 'row', gap: 8, marginTop: 16 }).children(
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

function demo<M>(h: ThemedH<M>, route: Route) {
  const config = isIndicatorRoute(route) ? onboardingIndicatorRoutes[route] : undefined;
  const Demo = Native.component({ ...gallerySpec, reads: nativeThemeReads }).make({
    init: () => onboardingGalleryInitial,
    update: {
      Went: ($, { index }) => $.evolve({ index, furthest: Math.max($.model.furthest, index) }),
      PickedStyle: ($, { style }) => $.evolve({ style }),
    },
    view: (host, model) => {
      if (route === 'ix-onboarding-stepper-labels') {
        return host.view
          .style({ width: 420, gap: 8, padding: 20, borderWidth: 1, borderRadius: 16 })
          .children(
            ...(['none', 'current', 'all'] as const).map((labelMode) =>
              renderOnboardingMarkers(
                host,
                { index: model.index, furthest: model.furthest },
                { steps: onboardingDemoSteps, style: 'segments', labelMode },
              ),
            ),
            controls(host, model, true),
          );
      }
      if (route === 'ix-onboarding-stepper-navigation') {
        return host.view
          .style({ width: 420, gap: 12, padding: 20, borderWidth: 1, borderRadius: 16 })
          .children(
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
            host.text.children(`Current: ${onboardingDemoSteps[model.index]?.label}`),
            controls(host, model, false),
          );
      }
      if (route === 'ix-onboarding-stepper-progress') {
        const { style } = model;
        return host.view
          .style({ width: 420, gap: 12, padding: 20, borderWidth: 1, borderRadius: 16 })
          .children(
            renderOnboardingMarkers(
              host,
              { index: model.index, furthest: model.furthest },
              { steps: onboardingDemoSteps, style, labelMode: 'all' },
            ),
            controls(host, model, false),
            host.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }).children(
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
        return host.view
          .style({ width: 600, gap: 12 })
          .children(...onboardingTypeLines().map((line) => host.text.key(line).children(line)));
      }
      return host.view
        .style({ width: 420, gap: 12, padding: 20, borderWidth: 1, borderRadius: 16 })
        .children(
          renderOnboardingMarkers(
            host,
            { index: model.index, furthest: model.furthest },
            {
              steps: onboardingDemoSteps,
              style: config?.style ?? 'segments',
              ...(config ? { labelMode: config.labelMode } : {}),
            },
          ),
          controls(host, model, true),
        );
    },
  });
  return Demo(h, {});
}

function main<M>(h: ThemedH<M>) {
  return OnboardingStepper<M, never>(h, {
    key: 'main',
    progressStyle: 'segments',
    labelMode: 'all',
    steps: onboardingMainSteps.map((step) => ({
      ...step,
      content: 'content' in step ? h.text.children(step.content) : undefined,
    })),
  });
}

export function galleryOnboarding<M>(h: ThemedH<M>) {
  return {
    'ix-onboarding-stepper': () => main(h),
    'ix-onboarding-stepper-circle': () => demo(h, 'ix-onboarding-stepper-circle'),
    'ix-onboarding-stepper-dots': () => demo(h, 'ix-onboarding-stepper-dots'),
    'ix-onboarding-stepper-fraction': () => demo(h, 'ix-onboarding-stepper-fraction'),
    'ix-onboarding-stepper-labels': () => demo(h, 'ix-onboarding-stepper-labels'),
    'ix-onboarding-stepper-navigation': () => demo(h, 'ix-onboarding-stepper-navigation'),
    'ix-onboarding-stepper-numbers': () => demo(h, 'ix-onboarding-stepper-numbers'),
    'ix-onboarding-stepper-path': () => demo(h, 'ix-onboarding-stepper-path'),
    'ix-onboarding-stepper-progress': () => demo(h, 'ix-onboarding-stepper-progress'),
    'ix-onboarding-stepper-rail': () => demo(h, 'ix-onboarding-stepper-rail'),
    'ix-onboarding-stepper-segments': () => demo(h, 'ix-onboarding-stepper-segments'),
    'ix-onboarding-stepper-types': () => demo(h, 'ix-onboarding-stepper-types'),
    'ix-onboarding-stepper-underline': () => demo(h, 'ix-onboarding-stepper-underline'),
    'ix-onboarding-stepper-vertical': () => demo(h, 'ix-onboarding-stepper-vertical'),
  };
}
