import { p } from '@repo/design-system/ui/web/typography';
import type { Html } from 'effect/ui/html';

export const text = <M>(h: Html.H<M>) => p(h).style({ marginTop: '0' });
