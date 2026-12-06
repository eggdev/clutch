import { P } from '@repo/design-system/ui/web/typography';
import type { Html } from 'effect/ui/html';

export const Text = <M>(h: Html.H<M>) => P(h).style({ marginTop: '0' });
