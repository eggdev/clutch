import * as Native from '@effect/ui-native/Native';
import { Combobox } from '@repo/design-system/ui/native/combobox';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';

const frameworks = [
  { value: 'next.js', label: 'Next.js' },
  { value: 'sveltekit', label: 'SvelteKit' },
  { value: 'nuxt.js', label: 'Nuxt.js' },
  { value: 'remix', label: 'Remix' },
  { value: 'astro', label: 'Astro' },
];
const Demo = Native.component({
  name: 'ComboboxGallery',
  reads: nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.view
      .style({ height: 360, gap: 32 })
      .children(
        Combobox(h, { key: 'first', options: frameworks }),
        Combobox(h, { key: 'second', options: frameworks }),
      ),
});
export function galleryCombobox<M>(h: ThemedH<M>) {
  return { combobox: () => Demo(h, { key: 'gallery-combobox' }) };
}
