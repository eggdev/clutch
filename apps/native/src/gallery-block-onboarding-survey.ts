import { BlockOnboardingSurvey } from '@repo/design-system/ui/native/block-onboarding-survey';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockOnboardingSurvey<M>(h: ThemedH<M>) {
  return {
    'block-onboarding-survey': () => BlockOnboardingSurvey(h, { key: 'onboarding-survey' }),
  };
}
