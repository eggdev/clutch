import { kbd } from '@repo/design-system/ui/native/styles/kbd';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { SurfacePartOptions } from '@repo/design-system/ui/options';

export function Kbd<M>(h: ThemedH<M>, _options: SurfacePartOptions = {}) {
  const style = kbd(h.reads.theme).key;
  return h.text.style({ ...style.view, ...style.text });
}
