import { taskRows } from '@repo/design-system/ui/styles/task-rows';
import type {
  TaskRowOptions,
  TaskRowsOptions,
  TaskRowStatus,
  TaskSubRowOptions,
} from '@repo/design-system/ui/task-rows-options';
import {
  isRowOpen,
  statusText,
  taskRowsProps,
  taskRowsPropValues,
  TaskRowsMessage,
  TaskRowsModel,
  taskRowsSubscriptions,
  visibleRows,
} from '@repo/design-system/ui/task-rows-state';
import { Button } from '@repo/design-system/ui/web/button';
import { Icon } from '@repo/design-system/ui/web/icon';
import { taskRowsWeb } from '@repo/design-system/ui/web/internal/task-rows.stylex';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Check, ChevronDown, RotateCw, X } from 'lucide';

/** The leading mark of a row: a numbered ring, a spinning ring, a check or a cross. */
function Mark<M>(h: Html.H<M>, status: TaskRowStatus, index: number | undefined) {
  if (status === 'completed' || status === 'failed') {
    const ok = status === 'completed';
    return h.span
      .attr('role', 'img')
      .attr('aria-label', statusText[status])
      .class(
        stylex.props(taskRows.badge, ok ? taskRows.badgeOk : taskRows.badgeFail, taskRowsWeb.pop)
          .className,
      )
      .children(Icon(h, { icon: ok ? Check : X, size: 14, strokeWidth: 3 }));
  }
  return h.span
    .attr('role', 'img')
    .attr('aria-label', statusText[status])
    .class(stylex.props(taskRows.ring, status === 'running' && taskRowsWeb.ringWrap).className)
    .children(
      status === 'running'
        ? h.span.attr('aria-hidden', 'true').class(stylex.props(taskRowsWeb.ringSpinner).className)
        : null,
      index === undefined
        ? null
        : h.span
            .attr('aria-hidden', 'true')
            .class(stylex.props(taskRows.index, taskRowsWeb.index).className)
            .children(String(index)),
    );
}

function Pill<M>(h: Html.H<M>, status: TaskRowStatus, spin: boolean) {
  if (status !== 'completed' && status !== 'failed') {
    return null;
  }
  const ok = status === 'completed';
  return h.span
    .class(stylex.props(taskRows.pill, ok ? taskRows.pillOk : taskRows.pillFail).className)
    .children(
      h.span
        .class(
          stylex.props(taskRows.pillText, ok ? taskRows.pillTextOk : taskRows.pillTextFail)
            .className,
        )
        .children(statusText[status]),
      !ok && spin
        ? h.span
            .attr('aria-hidden', 'true')
            .class(stylex.props(taskRowsWeb.spinIcon).className)
            .children(Icon(h, { icon: RotateCw, size: 12, color: 'currentColor' }))
        : null,
    );
}

const Control = Html.component({
  name: 'TaskRows',
  props: taskRowsProps,
  model: TaskRowsModel,
  message: TaskRowsMessage,
}).make({
  init: () => ({ tick: 0, manualOpen: {}, hideCompleted: false }),
  update: {
    Ticked: ($, { from }) => (from === $.model.tick ? $.evolve({ tick: from + 1 }) : $.model),
    Retried: ($) => ($.model.tick === 3 ? $.evolve({ tick: 4 }) : $.model),
    FilterToggled: ($) => $.evolve({ hideCompleted: !$.model.hideCompleted }),
    Toggled: ($, { key, open }) => $.evolve({ manualOpen: { ...$.model.manualOpen, [key]: open } }),
  },
  subscriptions: ({ model, props }) => taskRowsSubscriptions(model, props),
  view: (h, model) => {
    const list = h.props.variant === 'List';
    const rows = visibleRows(model);
    return h.div.class(stylex.props(taskRows.root).className, h.props.className).children(
      h.div.class(stylex.props(taskRows.toolbar).className).children(
        Button(h, {
          label: model.hideCompleted ? 'Show completed tasks' : 'Hide completed tasks',
          variant: 'secondary',
          size: 'sm',
          onPress: TaskRowsMessage.FilterToggled(),
        }).attr('aria-pressed', model.hideCompleted ? 'true' : 'false'),
      ),
      h.div.class(stylex.props(taskRows.rows, list && taskRows.card).className).children(
        rows.map((row, i) => {
          const open = isRowOpen(model, row.key);
          return h.div
            .key(row.key)
            .attr('data-state', open ? 'open' : 'closed')
            .class(
              stylex.props(
                taskRows.row,
                taskRowsWeb.row,
                list ? i < rows.length - 1 && taskRows.divided : taskRows.capsule,
                !list && open && taskRows.capsuleOpen,
              ).className,
            )
            .style({ animationDelay: `${i * 80}ms` })
            .children(
              h.button
                .attr('type', 'button')
                .attr('aria-expanded', open ? 'true' : 'false')
                .class(stylex.props(taskRows.header, taskRowsWeb.header).className)
                .on('click', TaskRowsMessage.Toggled({ key: row.key, open: !open }))
                .children(
                  h.span
                    .class(stylex.props(taskRows.slot).className)
                    .children(Mark(h, row.status, row.index)),
                  h.span
                    .class(stylex.props(taskRows.title, taskRowsWeb.truncate).className)
                    .children(row.label),
                  h.span.class(stylex.props(taskRows.meta).className).children(row.amount),
                  Pill(h, row.status, true),
                  h.span
                    .attr('aria-hidden', 'true')
                    .class(
                      stylex.props(
                        taskRows.chevron,
                        taskRowsWeb.chevron,
                        open && taskRowsWeb.chevronOpen,
                      ).className,
                    )
                    .children(Icon(h, { icon: ChevronDown, size: 15 })),
                ),
              open
                ? h.div.class(stylex.props(taskRows.details).className).children(
                    h.span
                      .attr('aria-hidden', 'true')
                      .class(stylex.props(taskRows.rail).className)
                      .children(h.span.class(stylex.props(taskRows.railLine).className)),
                    h.div.class(stylex.props(taskRows.detailList).className).children(
                      row.status === 'failed'
                        ? h.div.class(stylex.props(taskRows.retryWrap).className).children(
                            Button(h, {
                              label: 'Retry task',
                              variant: 'secondary',
                              size: 'sm',
                              onPress: TaskRowsMessage.Retried(),
                            }),
                          )
                        : null,
                      row.details.map((detail, detailIndex) =>
                        h.div
                          .key(detail.label)
                          .class(stylex.props(taskRows.detail, taskRowsWeb.detailItem).className)
                          .style({ animationDelay: `${120 + detailIndex * 100}ms` })
                          .children(
                            h.span
                              .class(stylex.props(taskRows.detailLabel).className)
                              .children(detail.label),
                            h.span
                              .class(stylex.props(taskRows.meta, taskRowsWeb.mono).className)
                              .children(detail.meta),
                          ),
                      ),
                    ),
                  )
                : null,
            );
        }),
      ),
    );
  },
});

/** Live agent task status: rows enter staggered, one fails once and then resolves, and each expands to its steps. */
export const TaskRows = <M>(h: Html.H<M>, options: TaskRowsOptions = {}) =>
  Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: taskRowsPropValues(options),
  });

/** One standalone task row with an optional list of sub rows. */
export function TaskRow<M, R = never>(h: Html.H<M>, options: TaskRowOptions<View.Content<M, R>>) {
  const status = options.status ?? 'pending';
  return h.div
    .class(stylex.props(taskRows.standalone).className, options.className)
    .children(
      h.div
        .class(stylex.props(taskRows.standaloneHead).className)
        .children(
          Mark(h, status, options.index),
          h.span
            .class(stylex.props(taskRows.title, taskRowsWeb.truncate).className)
            .children(options.title),
          options.meta === undefined
            ? null
            : h.span.class(stylex.props(taskRows.meta).className).children(options.meta),
          Pill(h, status, false),
        ),
      options.children === undefined
        ? null
        : h.div.class(stylex.props(taskRows.subRows).className).children(options.children),
    );
}

/** A small line under a task row: a title and a mono note. */
export function TaskSubRow<M>(h: Html.H<M>, options: TaskSubRowOptions) {
  return h.div
    .class(stylex.props(taskRows.detail).className, options.className)
    .children(
      h.span
        .class(stylex.props(taskRows.detailLabel, taskRowsWeb.truncate).className)
        .children(options.title),
      options.meta === undefined
        ? null
        : h.span
            .class(stylex.props(taskRows.meta, taskRowsWeb.mono).className)
            .children(options.meta),
    );
}
