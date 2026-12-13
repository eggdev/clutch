import { describe, expect, test } from 'bun:test';

import * as SwipeRowState from '@repo/design-system/ui/swipe-row-state';

const dualStageLeadingCaps = {
  hasLeadingPrimary: true,
  hasLeadingSecondary: true,
  hasTrailingPrimary: false,
  hasTrailingSecondary: false,
};

const bothEdgesCaps = {
  hasLeadingPrimary: true,
  hasLeadingSecondary: false,
  hasTrailingPrimary: true,
  hasTrailingSecondary: false,
};

describe('swipeRow gesture physics and dual-threshold actions', () => {
  test('tracks 1:1 on active edges, rubber-bands past max travel and on disabled edges', () => {
    expect(SwipeRowState.applySwipeResistance(0, dualStageLeadingCaps)).toBe(0);
    expect(SwipeRowState.applySwipeResistance(80, dualStageLeadingCaps)).toBe(80);
    const overswiped = SwipeRowState.applySwipeResistance(220, dualStageLeadingCaps);
    expect(overswiped).toBeGreaterThan(168);
    expect(overswiped).toBeLessThanOrEqual(212);
    const disabledDrag = SwipeRowState.applySwipeResistance(-120, dualStageLeadingCaps);
    expect(disabledDrag).toBeLessThan(0);
    expect(Math.abs(disabledDrag)).toBeLessThanOrEqual(20);
  });

  test('arms short swipe (Stage 1) and long swipe (Stage 2) independently on leading edge', () => {
    expect(
      SwipeRowState.resolveArmedSwipeSlot(
        SwipeRowState.swipeShortThreshold - 1,
        dualStageLeadingCaps,
      ),
    ).toBeNull();
    expect(
      SwipeRowState.resolveArmedSwipeSlot(SwipeRowState.swipeShortThreshold, dualStageLeadingCaps),
    ).toBe('leadingPrimary');
    expect(
      SwipeRowState.resolveArmedSwipeSlot(
        SwipeRowState.swipeLongThreshold - 1,
        dualStageLeadingCaps,
      ),
    ).toBe('leadingPrimary');
    expect(
      SwipeRowState.resolveArmedSwipeSlot(SwipeRowState.swipeLongThreshold, dualStageLeadingCaps),
    ).toBe('leadingSecondary');
    expect(SwipeRowState.resolveArmedSwipeSlot(-180, dualStageLeadingCaps)).toBeNull();
  });

  test('supports both leading and trailing single-stage swipes when both edges are active', () => {
    expect(
      SwipeRowState.resolveArmedSwipeSlot(SwipeRowState.swipeShortThreshold, bothEdgesCaps),
    ).toBe('leadingPrimary');
    expect(
      SwipeRowState.resolveArmedSwipeSlot(SwipeRowState.swipeLongThreshold + 20, bothEdgesCaps),
    ).toBe('leadingPrimary');
    expect(
      SwipeRowState.resolveArmedSwipeSlot(-SwipeRowState.swipeShortThreshold, bothEdgesCaps),
    ).toBe('trailingPrimary');
    expect(
      SwipeRowState.resolveArmedSwipeSlot(-(SwipeRowState.swipeLongThreshold + 20), bothEdgesCaps),
    ).toBe('trailingPrimary');
  });

  test('commits on release via distance thresholds or brisk flick velocity', () => {
    expect(SwipeRowState.resolveSwipeRelease(45, 0.1, dualStageLeadingCaps)).toBeNull();
    expect(SwipeRowState.resolveSwipeRelease(45, 0.7, dualStageLeadingCaps)).toBe('leadingPrimary');
    expect(SwipeRowState.resolveSwipeRelease(160, 0.2, dualStageLeadingCaps)).toBe(
      'leadingSecondary',
    );
    expect(SwipeRowState.resolveSwipeRelease(-45, -0.7, bothEdgesCaps)).toBe('trailingPrimary');
    expect(SwipeRowState.resolveSwipeRelease(-45, -0.7, dualStageLeadingCaps)).toBeNull();
  });
});
