import { DiffTable } from '@repo/design-system/ui/web/diff-table';
import { FileDiff } from '@repo/design-system/ui/web/file-diff';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const styles = stylex.create({
  table: { width: 380 },
  file: { width: 520 },
});

export function galleryDiffs<M>(h: Html.H<M>) {
  return {
    'diff-table': () => h.div.class(stylex.props(styles.table).className).children(DiffTable(h)),
    'file-diff': () => h.div.class(stylex.props(styles.file).className).children(FileDiff(h)),
  };
}
