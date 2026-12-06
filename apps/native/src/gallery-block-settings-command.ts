import { BlockSettingsCommand } from '@repo/design-system/ui/native/block-settings-command';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockSettingsCommand<M>(h: ThemedH<M>) {
  return {
    'block-settings-command': () => BlockSettingsCommand(h, { key: 'settings-command' }),
  };
}
