import { screen } from '@repo/design-system/ui/styles/screen';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

export const Screen = <M>(h: Html.H<M>) => h.main.class(stylex.props(screen.root).className);
