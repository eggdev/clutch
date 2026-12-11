import { checkOptions } from '@repo/design-system/ui/checkbox-state';
import type { SwitchOptions } from '@repo/design-system/ui/choice-options';
import { CheckControl } from '@repo/design-system/ui/web/checkbox';
import type { Html } from 'effect/ui/html';

export function switchControl<M>(h: Html.H<M>, options: SwitchOptions<M>) {
  return CheckControl(h, checkOptions('switch', options));
}
