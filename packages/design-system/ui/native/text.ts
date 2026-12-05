import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { P } from '@repo/design-system/ui/native/typography';

export const Text = <M>(h: ThemedH<M>) => P(h).style({ marginTop: 0 });
