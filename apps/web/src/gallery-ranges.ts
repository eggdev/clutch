import {
  RangeDemoMessage,
  rangeGallerySpec,
  rangeGalleryState,
  rangeSamples,
  ratingSamples,
  detentSamples,
} from '@repo/application/ui/gallery-ranges';
import { range } from '@repo/design-system/ui/styles/range';
import { Button } from '@repo/design-system/ui/web/button';
import { SliderDetents } from '@repo/design-system/ui/web/ix-slider-detents';
import { Progress } from '@repo/design-system/ui/web/progress';
import { Rating } from '@repo/design-system/ui/web/rating';
import { Slider } from '@repo/design-system/ui/web/slider';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const Demo = Html.component(rangeGallerySpec).make({
  ...rangeGalleryState,
  view: (h, m) => {
    const root = h.div.class(
      stylex.props(
        range.demo,
        h.props.name !== 'slider' && range.wide,
        h.props.name === 'progress' && range.compact,
        h.props.name === 'rating' && range.ratingDemo,
      ).className,
    );
    const row = h.div.class(stylex.props(range.row).className);
    const column = h.div.class(stylex.props(range.column).className);
    const vertical = h.div.class(stylex.props(range.row, range.verticalDemo).className);
    const { form } = h;
    const summary = (text: string) =>
      h.p.class(stylex.props(range.summary).className).children(text);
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
            Slider(h, samples.multiple),
            summary(`Range: ${m.range.join(', ')} (committed ${m.committed})`),
          ),
          ...samples.after.map((o) => Slider(h, o)),
          vertical.children(samples.vertical.map((o) => Slider(h, o))),
          form.children(Slider(h, samples.form)),
        );
      }
    }
  },
});
export function galleryRanges<M>(h: Html.H<M>) {
  return {
    slider: () => Demo(h, { key: 'gallery-slider', props: { name: 'slider' } }),
    'ix-slider-detents': () =>
      Demo(h, { key: 'gallery-detents', props: { name: 'ix-slider-detents' } }),
    rating: () => Demo(h, { key: 'gallery-rating', props: { name: 'rating' } }),
    progress: () => Demo(h, { key: 'gallery-progress', props: { name: 'progress' } }),
  };
}
