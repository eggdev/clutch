import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Text } from '@repo/design-system/ui/native/text';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export const List = <M>(h: ThemedH<M>) =>
  h.view.style({
    borderWidth: 1,
    borderColor: h.reads.theme.line,
    borderRadius: nativeMetrics.radiusSurface,
    backgroundColor: h.reads.theme.surface,
    overflow: 'hidden',
  });
export const ListItem = <M>(h: ThemedH<M>) =>
  h.view.style({
    minHeight: nativeMetrics.rowHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: nativeMetrics.spacing * 3,
    paddingHorizontal: nativeMetrics.spacing * 4,
    borderBottomWidth: 1,
    borderBottomColor: h.reads.theme.line,
  });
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
export const ListHeader = <M>(h: ThemedH<M>) =>
  h.view.style({
    minHeight: nativeMetrics.controlHeight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: nativeMetrics.spacing * 2,
    paddingHorizontal: nativeMetrics.spacing * 4,
  });
/** A note under a list's heading, lined up with the text of the list's rows. */
export const ListNote = <M>(h: ThemedH<M>) =>
  Text(h).style({ paddingHorizontal: nativeMetrics.spacing * 4 });
