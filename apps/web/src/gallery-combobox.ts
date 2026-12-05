import { Combobox } from '@repo/design-system/ui/web/combobox';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { Html } from 'effect/ui/html';

import { selectGallery as layout } from '@/src/gallery-select-layout';

const frameworks = [
  { value: 'next.js', label: 'Next.js' },
  { value: 'sveltekit', label: 'SvelteKit' },
  { value: 'nuxt.js', label: 'Nuxt.js' },
  { value: 'remix', label: 'Remix' },
  { value: 'astro', label: 'Astro' },
];
const Demo = Html.component({
  name: 'ComboboxGallery',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.div
      .class(stylex.props(layout.combo).className)
      .children(
        Combobox(h, { key: 'first', options: frameworks }),
        Combobox(h, { key: 'second', options: frameworks }),
      ),
});
export function galleryCombobox<M>(h: Html.H<M>) {
  return { combobox: () => Demo(h, { key: 'gallery-combobox' }) };
}
