import { list } from '@repo/design-system/ui/styles/list';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

export const List = <M>(h: Html.H<M>) => h.ul.class(stylex.props(list.list).className);
export const ListItem = <M>(h: Html.H<M>) => h.li.class(stylex.props(list.item).className);
export const ListHeader = <M>(h: Html.H<M>) => h.div.class(stylex.props(list.header).className);
export const ListNote = <M>(h: Html.H<M>) => h.p.class(stylex.props(list.note).className);
