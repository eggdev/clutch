import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { p } from '@repo/design-system/ui/native/typography';

export const text = <M>(h: ThemedH<M>) => p(h).style({ marginTop: 0 });
