import { BlockAiSetupWizard } from '@repo/design-system/ui/native/block-ai-setup-wizard';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockAiSetupWizard<M>(h: ThemedH<M>) {
  return {
    'block-ai-setup-wizard': () => BlockAiSetupWizard(h, { key: 'ai-setup-wizard' }),
  };
}
