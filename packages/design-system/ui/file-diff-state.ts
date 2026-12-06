import { defaultFileDiffName, defaultFileDiffRows } from '@repo/design-system/ui/file-diff-options';
import type { FileDiffOptions, FileDiffRow } from '@repo/design-system/ui/file-diff-options';
import { Schema } from 'effect';
import type { Component } from 'effect/ui';
import { UiSchema } from 'effect/ui';

export const modes = ['Unified', 'Split'] as const;
const mode = Schema.Literals(modes);

export const FileMessage = UiSchema.TaggedEnum({
  Select: { mode },
  SelectRow: { index: Schema.Number },
});

export const fileSpec = {
  name: 'FileDiffView',
  message: FileMessage,
  model: Schema.Struct({ mode, selectedIndex: Schema.NullOr(Schema.Number) }),
  props: Schema.Struct({
    file: Schema.String,
    className: Schema.optional(Schema.String),
    rows: Schema.Array(
      Schema.Struct({
        old: Schema.NullOr(Schema.Number),
        cur: Schema.NullOr(Schema.Number),
        type: Schema.Literals(['ctx', 'del', 'add']),
        text: Schema.String,
      }),
    ),
  }),
};

type Update = Component.Update<
  typeof fileSpec.model.Type,
  typeof FileMessage.Type,
  never,
  typeof fileSpec.props.Type
>;

export const fileState = {
  init: (): typeof fileSpec.model.Type => ({ mode: 'Unified', selectedIndex: null }),
  update: {
    Select: ($: Update, msg: { readonly mode: 'Unified' | 'Split' }) =>
      $.evolve({ mode: msg.mode, selectedIndex: null }),
    SelectRow: ($: Update, { index }: { readonly index: number }) =>
      $.evolve({ selectedIndex: $.model.selectedIndex === index ? null : index }),
  },
};

export const fileProps = (options: FileDiffOptions) => ({
  file: options.file ?? defaultFileDiffName,
  rows: options.rows ?? defaultFileDiffRows,
  ...(options.className === undefined ? {} : { className: options.className }),
});

/** Align replacements within each change block, keeping context lines on both sides. */
export function splitRows(rows: ReadonlyArray<FileDiffRow>) {
  const pairs: Array<{ before?: FileDiffRow | undefined; after?: FileDiffRow | undefined }> = [];
  let before: Array<FileDiffRow> = [];
  let after: Array<FileDiffRow> = [];
  const flush = () => {
    for (let i = 0; i < Math.max(before.length, after.length); i++) {
      pairs.push({ before: before[i], after: after[i] });
    }
    before = [];
    after = [];
  };
  for (const row of rows) {
    if (row.type === 'ctx') {
      flush();
      pairs.push({ before: row, after: row });
    } else if (row.type === 'del') {
      before.push(row);
    } else {
      after.push(row);
    }
  }
  flush();
  return pairs;
}
