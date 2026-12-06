import * as Native from '@effect/ui-native/Native';
import {
  RangeDemoMessage,
  rangeGallerySpec,
  rangeGalleryState,
  rangeSamples,
  ratingSamples,
  detentSamples,
} from '@repo/application/ui/gallery-ranges';
import { Button } from '@repo/design-system/ui/native/button';
import { SliderDetents } from '@repo/design-system/ui/native/ix-slider-detents';
import { Progress } from '@repo/design-system/ui/native/progress';
import { Rating } from '@repo/design-system/ui/native/rating';
import { Slider } from '@repo/design-system/ui/native/slider';
import { range } from '@repo/design-system/ui/native/styles/range';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

// The web demo draws one thumb per slider, as the source does. A touch range slider needs a
// thumb for every value, so native draws them all.
const allThumbs = <O extends { readonly defaultValue?: ReadonlyArray<number> }>(o: O) => ({
  ...o,
  thumbs: o.defaultValue?.length ?? 1,
});
const Demo = Native.component({ ...rangeGallerySpec, reads: nativeThemeReads }).make({
  ...rangeGalleryState,
  view: (h, m) => {
    const styles = range(h.reads.theme);
    const root = h.view.style({
      ...styles.demo.view,
      ...(h.props.name !== 'slider' && styles.wide.view),
      ...(h.props.name === 'progress' && styles.compact.view),
      ...(h.props.name === 'rating' && styles.ratingDemo.view),
    });
    const row = h.view.style(styles.row.view);
    const column = h.view.style(styles.column.view);
    const vertical = h.view.style({ ...styles.row.view, ...styles.verticalDemo.view });
    const form = h.view;
    const summary = (text: string) => h.text.style(styles.summary.text).children(text);
    switch (h.props.name) {
      case 'rating': {
        return root.children(ratingSamples(m).map((o) => Rating(h, o)));
      }
      case 'ix-slider-detents': {
        return root.children(detentSamples(m).map((o) => SliderDetents(h, o)));
      }
      case 'progress': {
        return root.children(
          Progress(h, { value: m.progress, label: 'Progress' }),
          Progress(h, { label: 'Indeterminate progress' }),
          row.children(
            Button(h, {
              label: 'Advance',
              size: 'sm',
              variant: 'outline',
              onPress: RangeDemoMessage.Advance(),
            }),
            Button(h, {
              label: 'Reset',
              size: 'sm',
              variant: 'ghost',
              onPress: RangeDemoMessage.Reset(),
            }),
          ),
        );
      }
      case 'slider': {
        const samples = rangeSamples(m);
        return root.children(
          ...samples.before.map((o) => Slider(h, o)),
          column.children(Slider(h, samples.controlled), summary(`Value: ${m.values[0]}`)),
          column.children(
            Slider(h, { ...samples.multiple, thumbs: samples.multiple.value.length }),
            summary(`Range: ${m.range.join(', ')} (committed ${m.committed})`),
          ),
          ...samples.after.map((o) => Slider(h, allThumbs(o))),
          vertical.children(samples.vertical.map((o) => Slider(h, o))),
          form.children(Slider(h, allThumbs(samples.form))),
        );
      }
    }
  },
});
export function galleryRanges<M>(h: ThemedH<M>) {
  return {
    slider: () => Demo(h, { key: 'gallery-slider', props: { name: 'slider' } }),
    'ix-slider-detents': () =>
      Demo(h, { key: 'gallery-detents', props: { name: 'ix-slider-detents' } }),
    rating: () => Demo(h, { key: 'gallery-rating', props: { name: 'rating' } }),
    progress: () => Demo(h, { key: 'gallery-progress', props: { name: 'progress' } }),
  };
}
