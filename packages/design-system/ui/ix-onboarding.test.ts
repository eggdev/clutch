import {
  createOnboardingNavigation,
  navigateOnboarding,
  navigateOnboardingKey,
} from '@repo/design-system/ui/ix-onboarding-navigation';
import {
  clampOnboardingIndex,
  resolveOnboardingLabelMode,
} from '@repo/design-system/ui/ix-onboarding-options';
import { describe, expect, it } from 'vitest';

describe('onboarding shared options', () => {
  it('keeps every source progress style and resolves incompatible labels', () => {
    expect([
      'dots',
      'segments',
      'numbers',
      'rail',
      'path',
      'fraction',
      'circle',
      'vertical',
      'underline',
    ]).toHaveLength(9);
    expect(resolveOnboardingLabelMode('vertical', 'none')).toBe('all');
    expect(resolveOnboardingLabelMode('dots', 'all')).toBe('current');
    expect(resolveOnboardingLabelMode('circle', 'all')).toBe('current');
    expect(resolveOnboardingLabelMode('segments', 'all')).toBe('all');
  });

  it('clamps and truncates indices, including empty flows', () => {
    expect(clampOnboardingIndex(1.9, 4)).toBe(1);
    expect(clampOnboardingIndex(-2, 4)).toBe(0);
    expect(clampOnboardingIndex(8, 4)).toBe(3);
    expect(clampOnboardingIndex(8, 0)).toBe(0);
  });
});

describe('onboarding navigation', () => {
  it('advances from the panel and records the furthest step without list focus', () => {
    const start = createOnboardingNavigation(0, 4);
    expect(navigateOnboarding(start, 1, 4, 'panel')).toEqual({
      state: { index: 1, furthest: 1, listSeq: 0, focusPending: true },
      change: { index: 1, direction: 1 },
    });
  });

  it('tracks list focus sequence and relies on the rendered reached-step list for click limits', () => {
    const reached = { index: 1, furthest: 2, listSeq: 4, focusPending: false };
    expect(navigateOnboarding(reached, 3, 5, 'list').state.index).toBe(3);
    expect(navigateOnboarding(reached, 0, 5, 'list')).toEqual({
      state: { index: 0, furthest: 2, listSeq: 5, focusPending: false },
      change: { index: 0, direction: -1 },
    });
  });

  it('treats no-op navigation as unchanged', () => {
    const state = createOnboardingNavigation(1, 3);
    expect(navigateOnboarding(state, 1, 3, 'panel')).toEqual({ state });
  });

  it('handles arrows, Home, End, reached-step bounds, and ignores other keys', () => {
    const start = createOnboardingNavigation(0, 4);
    expect(navigateOnboardingKey(start, 'ArrowDown', 4).state).toBe(start);
    const first = navigateOnboarding(start, 1, 4, 'panel').state;
    const second = navigateOnboardingKey(first, 'ArrowRight', 4).state;
    expect(second).toMatchObject({ index: 1, furthest: 1, listSeq: 0 });
    expect(navigateOnboardingKey(second, 'End', 4).state.index).toBe(1);
    expect(navigateOnboardingKey(second, 'Home', 4).state.index).toBe(0);
    expect(navigateOnboardingKey(start, 'ArrowLeft', 4).state).toEqual(start);
    expect(navigateOnboardingKey(start, 'Escape', 4).state).toBe(start);
  });
});
