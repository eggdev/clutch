import { chartCategories } from '@repo/design-system/ui/cartesian-chart';
import { ChartMessage } from '@repo/design-system/ui/cartesian-model';
import { cartesianNames } from '@repo/design-system/ui/cartesian-variants';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';

/** Reports the plot's size, label widths and pointer to the chart model. */
export const observe = Mount.makeStream(
  'DesignSystemBarSurface',
  { args: { name: Schema.Literals(cartesianNames) } },
  (node: HTMLElement, { name }) =>
    Stream.callback<typeof ChartMessage.Type>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          const labels = chartCategories(name);
          const measure = node.ownerDocument.createElement('canvas').getContext('2d');
          const size = () => {
            const r = node.getBoundingClientRect();
            const style = getComputedStyle(node);
            if (measure) {
              measure.font = `${style.fontSize} ${style.fontFamily}`;
            }
            const widths = Object.fromEntries(
              labels.map((label) => [
                label,
                measure?.measureText(label).width ?? label.length * 6.8,
              ]),
            );
            Queue.offerUnsafe(
              queue,
              ChartMessage.Resize({ width: r.width, height: r.height, widths }),
            );
          };
          const point = (event: PointerEvent) => {
            const r = node.getBoundingClientRect();
            Queue.offerUnsafe(
              queue,
              ChartMessage.Pointer({ x: event.clientX - r.left, y: event.clientY - r.top }),
            );
          };
          const resize = new ResizeObserver(size);
          resize.observe(node);
          size();
          node.ownerDocument.fonts.addEventListener('loadingdone', size);
          node.addEventListener('pointermove', point);
          node.addEventListener('pointerdown', point);
          // A popup closing over a still pointer reports only `pointerover`;
          // recharts shows its tooltip on that enter as well.
          node.addEventListener('pointerover', point);
          return () => {
            resize.disconnect();
            node.ownerDocument.fonts.removeEventListener('loadingdone', size);
            node.removeEventListener('pointermove', point);
            node.removeEventListener('pointerdown', point);
            node.removeEventListener('pointerover', point);
          };
        }),
        (cleanup) => Effect.sync(cleanup),
      ),
    ),
);
/** Reports the drawn tooltip's box, which recharts flips by. */
export const measureTip = Mount.makeStream(
  'DesignSystemChartTip',
  { args: {} },
  (node: HTMLElement) =>
    Stream.callback<typeof ChartMessage.Type>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          const size = () =>
            Queue.offerUnsafe(
              queue,
              ChartMessage.TipSize({ width: node.offsetWidth, height: node.offsetHeight }),
            );
          const resize = new ResizeObserver(size);
          resize.observe(node);
          size();
          return () => resize.disconnect();
        }),
        (cleanup) => Effect.sync(cleanup),
      ),
    ),
);
