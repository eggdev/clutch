import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

/**
 * A block demo with each state on screen: the live block that the simulator
 * answers, then its loading and error states.
 */
export function blockStates<M>(h: ThemedH<M>) {
  return h.view.style({ gap: nativeMetrics.spacing * 8 });
}
