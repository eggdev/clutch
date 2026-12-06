import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { H1, H2 } from '@repo/design-system/ui/native/typography';

export const Heading = <M>(h: ThemedH<M>, level: 1 | 2 = 1) => (level === 1 ? H1(h) : H2(h));
