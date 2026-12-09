import {
  fileDiffIcon,
  fileDiffIconSize,
  fileDiffIconStroke,
} from '@repo/design-system/ui/file-diff-icon';
import { diffSign, diffStats } from '@repo/design-system/ui/file-diff-options';
import type { FileDiffOptions, FileDiffRow } from '@repo/design-system/ui/file-diff-options';
import {
  FileMessage,
  fileProps,
  fileSpec,
  fileState,
  modes,
  splitRows,
} from '@repo/design-system/ui/file-diff-state';
import { fileDiff } from '@repo/design-system/ui/styles/file-diff';
import { Icon } from '@repo/design-system/ui/web/icon';
import { fileDiffWeb } from '@repo/design-system/ui/web/internal/file-diff.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const cls = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className ?? '';

/** Enter and Space select a line, as a click does. */
const activate =
  <Message>(message: Message) =>
  ({ key }: { readonly key: string }) =>
    key === 'Enter' || key === ' ' ? message : undefined;

/** A unified or split diff of one file: a header with mode controls and +/- counts, then selectable lines. */
const Control = Html.component(fileSpec).make({
  ...fileState,
  view: (h, model) => {
    const options = h.props;
    const { rows } = options;
    const { added, removed } = diffStats(rows);

    const half = (row: FileDiffRow | undefined, side: 'old' | 'cur') => {
      const add = row?.type === 'add';
      const del = row?.type === 'del';
      return h.div
        .class(
          cls(
            fileDiff.half,
            fileDiff.row,
            fileDiffWeb.halfRow,
            side === 'cur' && fileDiff.halfAfter,
            del && fileDiff.del,
            add && fileDiff.add,
            del && fileDiffWeb.delBar,
            add && fileDiffWeb.addBar,
          ),
        )
        .children(
          row &&
            h.span
              .class(
                cls(
                  fileDiff.number,
                  fileDiffWeb.plain,
                  del && fileDiff.delText,
                  add && fileDiff.addText,
                ),
              )
              .children(String(row[side] ?? '')),
          row &&
            h.span
              .class(
                cls(
                  fileDiff.sign,
                  fileDiffWeb.plain,
                  del && fileDiff.delText,
                  add && fileDiff.addText,
                ),
              )
              .children(diffSign(row.type)),
          row &&
            h.code
              .class(cls(fileDiff.code, fileDiffWeb.code, (add || del) && fileDiff.changedCode))
              .children(row.text),
        );
    };

    return h.div.class(cls(fileDiff.root), options.className).children(
      h.div.class(cls(fileDiff.header)).children(
        h.span.class(cls(fileDiff.fileWrap)).children(
          Icon(h, {
            icon: fileDiffIcon,
            size: fileDiffIconSize,
            strokeWidth: fileDiffIconStroke,
            className: cls(fileDiff.icon),
          }),
          h.span.class(cls(fileDiff.file)).children(options.file),
        ),
        h.div.class(cls(fileDiff.controls)).children(
          modes.map((mode) =>
            h.button
              .key(mode)
              .attrs({ type: 'button', 'aria-pressed': model.mode === mode ? 'true' : 'false' })
              .class(
                cls(fileDiff.button, fileDiffWeb.button, model.mode === mode && fileDiff.active),
              )
              .on('click', FileMessage.Select({ mode }))
              .children(h.props.labels[mode]),
          ),
        ),
        h.span
          .class(cls(fileDiff.stats))
          .children(
            h.span.class(cls(fileDiff.addText)).children(`+${added}`),
            h.span.class(cls(fileDiff.delText)).children(`-${removed}`),
          ),
      ),
      model.mode === 'split'
        ? h.div
            .key('split')
            .attrs({ role: 'listbox', 'aria-label': h.props.labels.linesSplit })
            .class(cls(fileDiff.body))
            .children(
              h.div
                .key('split-header')
                .attr('role', 'presentation')
                .class(cls(fileDiff.splitHeader))
                .children(
                  h.span
                    .class(cls(fileDiff.half, fileDiff.splitLabel))
                    .children(h.props.labels.before),
                  h.span
                    .class(cls(fileDiff.half, fileDiff.halfAfter, fileDiff.splitLabel))
                    .children(h.props.labels.after),
                ),
              ...splitRows(rows).map(({ before, after }, index) => {
                const selected = model.selectedIndex === index;
                return h.div
                  .key(`s-${index}`)
                  .attrs({
                    role: 'option',
                    tabindex: '0',
                    'aria-selected': selected ? 'true' : 'false',
                    'data-selected': String(selected),
                  })
                  .class(
                    cls(fileDiff.halves, fileDiffWeb.selectable, selected && fileDiff.selectedRow),
                  )
                  .on('click', FileMessage.SelectRow({ index }))
                  .on('keydown', activate(FileMessage.SelectRow({ index })), {
                    preventDefault: true,
                  })
                  .children(half(before, 'old'), half(after, 'cur'));
              }),
            )
        : h.div
            .key('unified')
            .attrs({ role: 'listbox', 'aria-label': h.props.labels.lines })
            .class(cls(fileDiff.body, fileDiffWeb.body))
            .children(
              h.div.key('gutter').class(cls(fileDiffWeb.gutter)).attr('aria-hidden', 'true'),
              ...rows.map((row, index) => {
                const add = row.type === 'add';
                const del = row.type === 'del';
                const selected = model.selectedIndex === index;
                return h.div
                  .key(`u-${index}`)
                  .attrs({
                    role: 'option',
                    tabindex: '0',
                    'aria-selected': selected ? 'true' : 'false',
                    'data-selected': String(selected),
                  })
                  .class(
                    cls(
                      fileDiffWeb.row,
                      fileDiffWeb.selectable,
                      add && fileDiff.add,
                      del && fileDiff.del,
                      add && fileDiffWeb.addBar,
                      del && fileDiffWeb.delBar,
                      selected && fileDiff.selectedRow,
                    ),
                  )
                  .on('click', FileMessage.SelectRow({ index }))
                  .on('keydown', activate(FileMessage.SelectRow({ index })), {
                    preventDefault: true,
                  })
                  .children(
                    h.span
                      .class(cls(fileDiff.number, fileDiffWeb.plain, del && fileDiff.delText))
                      .children(row.old === null ? '' : String(row.old)),
                    h.span
                      .class(cls(fileDiff.number, fileDiffWeb.plain, add && fileDiff.addText))
                      .children(row.cur === null ? '' : String(row.cur)),
                    h.span
                      .class(
                        cls(
                          fileDiff.sign,
                          fileDiffWeb.plain,
                          add && fileDiff.addText,
                          del && fileDiff.delText,
                        ),
                      )
                      .children(diffSign(row.type)),
                    h.code
                      .class(
                        cls(fileDiff.code, fileDiffWeb.code, (add || del) && fileDiff.changedCode),
                      )
                      .children(row.text),
                  );
              }),
            ),
    );
  },
});

export function FileDiff<M>(h: Html.H<M>, options: FileDiffOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: fileProps(options),
    onEmit: { LineSelected: ({ index }) => options.onLineSelect?.(index) },
  });
}
