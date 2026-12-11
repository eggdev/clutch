import { checkOptions } from '@repo/design-system/ui/checkbox-state';
import type { SwitchOptions } from '@repo/design-system/ui/choice-options';
import { CheckControl } from '@repo/design-system/ui/native/checkbox';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function switchControl<M>(h: ThemedH<M>, options: SwitchOptions<M>) {
  return CheckControl(h, checkOptions('switch', options));
}
