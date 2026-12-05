import type { SidebarGroupLabelOptions } from '@repo/design-system/ui/options';
import { sidebar } from '@repo/design-system/ui/styles/sidebar';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

export const SidebarGroupLabel = <M>(h: Html.H<M>, options: SidebarGroupLabelOptions = {}) =>
  h.p.class(stylex.props(sidebar.groupLabel).className, options.className);
