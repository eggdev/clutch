import { H1, H2 } from '@repo/design-system/ui/web/typography';
import type { Html } from 'effect/ui/html';

export const Heading = <M>(h: Html.H<M>, level: 1 | 2 = 1) => (level === 1 ? H1(h) : H2(h));
