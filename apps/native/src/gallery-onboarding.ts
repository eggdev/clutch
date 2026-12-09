import * as Native from '@effect/ui-native/Native';
import {
  onboardingDemoSteps,
  onboardingGalleryInitial,
  onboardingGalleryMessage as message,
  onboardingGallerySpec,
  onboardingIndicatorRoutes,
  onboardingLabelsInitial,
  onboardingMainSteps,
  onboardingNavigationFurthest,
  onboardingProgressStyles,
  onboardingSkipped,
  onboardingTypeLines,
} from '@repo/application/ui/gallery-onboarding';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Button } from '@repo/design-system/ui/native/button';
import { renderOnboardingLabels } from '@repo/design-system/ui/native/internal/onboarding-labels';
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

type Host = ThemedH<typeof message.Type>;

function card(h: Host, gap = 0) {
  const { theme } = h.reads;
  return h.view.style({
    width: 420,
    gap,
    padding: 20,
    borderWidth: 1,
    borderRadius: 16,
    borderColor: theme.line,
    backgroundColor: theme.surface,
  });
}

function backNext(h: Host, model: Model, last: boolean) {
  const lastStep = onboardingDemoSteps.length - 1;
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
      onPress: message.Went({ index: Math.min(lastStep, model.index + 1) }),
    }),
    last
      ? Button(h, {
          label: 'Last',
          variant: 'outline',
          small: true,
          onPress: message.Went({ index: lastStep }),
        })
      : null,
  );
}

function labels(h: Host, model: Model) {
  return card(h).children(
    ...(['none', 'current', 'all'] as const).map((mode) =>
      h.view
        .key(mode)
        .children(
          renderOnboardingLabels(h, { steps: onboardingDemoSteps, index: model.index, mode }),
        ),
    ),
    backNext(h, model, true),
  );
}

/** Reached steps are buttons; later steps are plain text, as in the web list. */
function navigation(h: Host, model: Model) {
  const { theme } = h.reads;
  const total = onboardingDemoSteps.length;
  return card(h, 12).children(
    h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }).children(
      onboardingDemoSteps.map((step, stepIndex) =>
        stepIndex <= onboardingNavigationFurthest
          ? Button(h, {
              label: step.label,
              variant: 'outline',
              onPress: message.Went({ index: stepIndex }),
            })
              .key(step.id)
              .prop('accessibilityLabel', `Step ${stepIndex + 1} of ${total}: ${step.label}`)
              .prop('accessibilityState', { selected: stepIndex === model.index })
          : h.text
              .key(step.id)
              .style({ fontSize: 14, color: theme.fgMuted, alignSelf: 'center', padding: 12 })
              .children(step.label),
      ),
    ),
    h.text
      .style({ fontSize: 14, color: theme.fgMuted })
      .children(`Current: ${onboardingDemoSteps[model.index]?.label}`),
  );
}

function progress(h: Host, model: Model) {
  const { style } = model;
  return card(h, 12).children(
    renderOnboardingMarkers(
      h,
      { index: model.index, furthest: model.furthest },
      { steps: onboardingDemoSteps, style, labelMode: 'all' },
    ),
    backNext(h, model, false),
    h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }).children(
      onboardingProgressStyles.map((item) =>
        Button(h, {
          label: item,
          variant: style === item ? 'primary' : 'outline',
          small: true,
          onPress: message.PickedStyle({ style: item }),
        }),
      ),
    ),
  );
}

function indicator(h: Host, model: Model, route: IndicatorRoute) {
  const config = onboardingIndicatorRoutes[route];
  return card(h, 12).children(
    renderOnboardingMarkers(
      h,
      { index: model.index, furthest: model.furthest },
      {
        steps: onboardingDemoSteps,
        style: config.style,
        labelMode: config.labelMode,
        caption: false,
      },
    ),
    backNext(h, model, true),
  );
}

function demo<M>(h: ThemedH<M>, route: Route) {
  const Demo = Native.component({ ...gallerySpec, reads: nativeThemeReads }).make({
    init: () =>
      route === 'ix-onboarding-stepper-labels' ? onboardingLabelsInitial : onboardingGalleryInitial,
    update: {
      Went: ($, { index }) => $.evolve({ index, furthest: Math.max($.model.furthest, index) }),
      PickedStyle: ($, { style }) => $.evolve({ style }),
    },
    view: (host, model) => {
      if (route === 'ix-onboarding-stepper-labels') {
        return labels(host, model);
      }
      if (route === 'ix-onboarding-stepper-navigation') {
        return navigation(host, model);
      }
      if (route === 'ix-onboarding-stepper-progress') {
        return progress(host, model);
      }
      if (route === 'ix-onboarding-stepper-types') {
        return host.view.style({ width: 600, gap: 12 }).children(
          ...onboardingTypeLines().map((line) =>
            host.text
              .key(line)
              .style({
                fontFamily: nativeMetrics.monoFamily,
                fontSize: 12,
                color: host.reads.theme.fg,
              })
              .children(line),
          ),
        );
      }
      return isIndicatorRoute(route) ? indicator(host, model, route) : host.view;
    },
  });
  return Demo(h, {});
}

function main<M>(h: ThemedH<M>) {
  return OnboardingStepper<M, never>(h, {
    key: 'main',
    progressStyle: 'segments',
    labelMode: 'all',
    onSkip: onboardingSkipped,
    steps: onboardingMainSteps.map((step) => ({
      ...step,
      content:
        'content' in step
          ? h.text.style({ fontSize: 14, color: h.reads.theme.fgMuted }).children(step.content)
          : undefined,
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
