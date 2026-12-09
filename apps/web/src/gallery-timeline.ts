import { Icon } from '@repo/design-system/ui/web/icon';
import { Timeline } from '@repo/design-system/ui/web/timeline';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { Check, Upload } from 'lucide';

const layout = stylex.create({ root: { width: 420, maxWidth: '100%' } });

export function galleryTimeline<M>(h: Html.H<M>) {
  return {
    timeline: () =>
      h.div.class(stylex.props(layout.root).className).children(
        Timeline(h, {
          label: 'Order history',
          items: [
            {
              title: 'Order placed',
              date: '9:00 AM',
              description: 'Your order was received.',
              variant: 'success',
            },
            { title: 'Upload started', date: '9:12 AM', icon: Icon(h, { icon: Upload, size: 14 }) },
            {
              title: 'Review needed',
              date: '9:40 AM',
              description: 'A field is missing.',
              variant: 'warning',
            },
            {
              title: 'Rejected',
              description: 'The file could not be read.',
              variant: 'destructive',
            },
            { title: 'Approved', date: 'Today', icon: Icon(h, { icon: Check, size: 14 }) },
          ],
        }),
      ),
  };
}
