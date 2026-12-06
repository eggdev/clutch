import { SafeArea } from '@effect/ui-native/kit';
import { screen } from '@repo/design-system/ui/native/styles/screen';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

/** A page of the stack. It insets past the home indicator and fills that inset in the theme. */
export const Screen = <M>(h: ThemedH<M>) => SafeArea(h).style(screen(h.reads.theme).root.view);
