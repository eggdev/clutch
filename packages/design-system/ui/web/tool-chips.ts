import { toolChips } from '@repo/design-system/ui/styles/tool-chips';
import type {
  ToolChipOptions,
  ToolChipsOptions,
  ToolIcon,
  ToolRow,
} from '@repo/design-system/ui/tool-chips-options';
import {
  chipLabel,
  diffAdd,
  diffDel,
  kindIcon,
  ToolChipsMessage,
  toolChipsProps,
  toolChipsSpec,
  toolChipsState,
  toolChipsView,
} from '@repo/design-system/ui/tool-chips-state';
import { Icon } from '@repo/design-system/ui/web/icon';
import { toolChipsWeb } from '@repo/design-system/ui/web/internal/tool-chips.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Check, ChevronDown, FileText, LoaderCircle, Pencil, Sparkles, Terminal, X } from 'lucide';

const classes = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className ?? '';

const ICONS = { think: Sparkles, write: Pencil, run: Terminal, read: FileText } as const;
const iconOf = (icon: ToolIcon) => ICONS[icon];

const Control = Html.component(toolChipsSpec).make({
  ...toolChipsState,
  view: (h, model) => {
    const view = toolChipsView(model, h.props);
    const chevron = (open: boolean) =>
      Icon(h, {
        icon: ChevronDown,
        size: 12,
        className: classes(
          toolChips.icon,
          toolChipsWeb.chevron,
          !open && toolChipsWeb.chevronClosed,
        ),
      });
    const rowView = ({ row, open }: { readonly row: ToolRow; readonly open: boolean }) =>
      h.div
        .key(row.label)
        .class(classes(toolChips.row, toolChipsWeb.enter))
        .children(
          h.button
            .attrs({ type: 'button', 'aria-expanded': open ? 'true' : 'false' })
            .on('click', ToolChipsMessage.RowToggled({ label: row.label }))
            .class(classes(toolChips.rowHead, toolChipsWeb.rowHead))
            .children(
              Icon(h, { icon: iconOf(row.icon), size: 14, className: classes(toolChips.icon) }),
              h.span.class(classes(toolChips.label)).children(row.label),
              h.span
                .class(classes(toolChips.chip, row.mono && toolChips.mono, toolChipsWeb.ellipsis))
                .children(row.chip),
              chevron(open),
            ),
          open
            ? h.div
                .key('detail')
                .class(classes(toolChips.detail, toolChipsWeb.detail))
                .children(
                  row.detail.map((line) =>
                    h.span
                      .key(line.text)
                      .class(
                        classes(
                          toolChips.line,
                          row.detailMono && toolChips.mono,
                          line.tone === 'add' && toolChips.lineAdd,
                        ),
                      )
                      .children(line.text),
                  ),
                )
            : null,
        );
    return h.div.class(classes(toolChips.root), h.props.className).children(
      h.button
        .attrs({ type: 'button', 'aria-expanded': view.open ? 'true' : 'false' })
        .on('click', ToolChipsMessage.Toggled())
        .class(classes(toolChips.trigger, toolChipsWeb.trigger))
        .children(
          chevron(view.open),
          h.span.class(classes(toolChips.summary, toolChipsWeb.tabular)).children(h.props.summary),
        ),
      view.open
        ? h.div
            .key('panel')
            .class(classes(toolChips.panel))
            .children(
              view.rows.map(rowView),
              view.diffs.length > 0
                ? h.div
                    .key('diffs')
                    .class(classes(toolChips.diffs, toolChipsWeb.diffs, toolChipsWeb.enter))
                    .children(
                      view.diffs.map((diff) =>
                        h.span
                          .key(diff.file)
                          .class(classes(toolChips.diff))
                          .children(
                            h.span
                              .class(classes(toolChips.diffFile, toolChipsWeb.ellipsis))
                              .children(diff.file),
                            h.span.class(classes(toolChips.added)).children(diffAdd(diff)),
                            diffDel(diff) === undefined
                              ? null
                              : h.span.class(classes(toolChips.removed)).children(diffDel(diff)),
                          ),
                      ),
                    )
                : null,
            )
        : null,
    );
  },
});

/**
 * An agent run as compact rows: tool calls with chips, then file-diff chips. Each row
 * expands to show what the tool did.
 */
export function ToolChips<M>(h: Html.H<M>, options: ToolChipsOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: toolChipsProps(options),
  });
}

const STATUS = {
  running: { icon: LoaderCircle, style: toolChips.statusRunning },
  done: { icon: Check, style: toolChips.statusDone },
  failed: { icon: X, style: toolChips.statusFailed },
} as const;

/** A single tool chip: the tool's icon, its name, a status badge and a duration. */
export function ToolChip<M>(h: Html.H<M>, options: ToolChipOptions) {
  const status = options.status === undefined ? undefined : STATUS[options.status];
  return h.span
    .attrs({ role: 'group', 'aria-label': chipLabel(options.label, options.status, options.meta) })
    .attr('data-status', options.status)
    .class(
      classes(toolChips.standalone, options.status === 'failed' && toolChips.standaloneFailed),
      options.className,
    )
    .children(
      Icon(h, {
        icon: iconOf(kindIcon(options.kind)),
        size: 12,
        className: classes(toolChips.icon),
      }),
      h.span.class(classes(toolChips.standaloneName)).children(options.label),
      options.meta === undefined
        ? null
        : h.span.class(classes(toolChips.standaloneMeta)).children(options.meta),
      status === undefined
        ? null
        : Icon(h, {
            icon: status.icon,
            size: 12,
            className: classes(status.style, options.status === 'running' && toolChipsWeb.spinning),
          }),
    );
}
