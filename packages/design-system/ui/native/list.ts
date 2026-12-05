import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { list } from '@repo/design-system/ui/native/styles/list';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export const List = <M>(h: ThemedH<M>) => h.view.style(list(h.reads.theme).list.view);
export const ListItem = <M>(h: ThemedH<M>) => h.view.style(list(h.reads.theme).item.view);
/** A row of a virtual list, drawing its share of the surrounding List border at the page gutter. */
export const ListRow = <M>(h: ThemedH<M>, position: { first: boolean; last: boolean }) =>
  ListItem(h).style({
    marginHorizontal: nativeMetrics.spacing * 4,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderTopWidth: position.first ? 1 : 0,
    borderColor: h.reads.theme.line,
    borderTopLeftRadius: position.first ? nativeMetrics.radiusSurface : 0,
    borderTopRightRadius: position.first ? nativeMetrics.radiusSurface : 0,
    borderBottomLeftRadius: position.last ? nativeMetrics.radiusSurface : 0,
    borderBottomRightRadius: position.last ? nativeMetrics.radiusSurface : 0,
    backgroundColor: h.reads.theme.surface,
  });
/** The heading row of a list: its text lines up with the text of the list's rows. */
export const ListHeader = <M>(h: ThemedH<M>) => h.view.style(list(h.reads.theme).header.view);
/** A note under a list's heading, lined up with the text of the list's rows. */
export const ListNote = <M>(h: ThemedH<M>) => {
  const { note } = list(h.reads.theme);
  return h.text.style({ ...note.view, ...note.text });
};
