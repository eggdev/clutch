import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Text } from '@repo/design-system/ui/native/text';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

/** A heading: level 1 for the page, level 2 for a section. Its line fits the font, so no glyph is clipped. */
export const Heading = <M>(h: ThemedH<M>, level: 1 | 2 = 1) =>
  Text(h)
    .prop('role', 'heading')
    .prop('accessibilityLevel', level)
    .style({
      fontSize: level === 1 ? nativeMetrics.textHeading : nativeMetrics.textTitle,
      lineHeight: level === 1 ? nativeMetrics.headingLineHeight : nativeMetrics.titleLineHeight,
      fontWeight: '600',
    });
