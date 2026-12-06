import { BlockUptimeStatus } from '@repo/design-system/ui/native/block-uptime-status';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockUptimeStatus<M>(h: ThemedH<M>) {
  return {
    'block-uptime-status': () => BlockUptimeStatus(h, { key: 'uptime-status' }),
  };
}
