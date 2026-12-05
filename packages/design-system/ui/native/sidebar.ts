import { sidebar } from '@repo/design-system/ui/native/styles/sidebar';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { SidebarGroupLabelOptions } from '@repo/design-system/ui/options';

export const SidebarGroupLabel = <M>(h: ThemedH<M>, _options: SidebarGroupLabelOptions = {}) => {
  const { view, text } = sidebar(h.reads.theme).groupLabel;
  return h.text.style({ ...view, ...text });
};
