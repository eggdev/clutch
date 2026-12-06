import { taskList } from '@repo/design-system/ui/styles/task-list';
import type { TaskListOptions } from '@repo/design-system/ui/task-list-options';
import {
  headKind,
  progressLabel,
  progressPercent,
  statusLabel,
  taskListProps,
  taskListPropValues,
  TaskListMessage,
  TaskListModel,
  taskListSubscriptions,
  taskStatus,
} from '@repo/design-system/ui/task-list-state';
import { Icon } from '@repo/design-system/ui/web/icon';
import { taskListWeb } from '@repo/design-system/ui/web/internal/task-list.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ChevronRight, CircleArrowRight, CircleCheck, CircleDashed, ListTodo } from 'lucide';

const itemIcon = { pending: CircleDashed, active: CircleArrowRight, done: CircleCheck } as const;

function HeadIcon<M>(
  h: Html.H<M>,
  collapsed: boolean,
  head: ReturnType<typeof headKind>,
  percent: number,
) {
  if (collapsed) {
    return Icon(h, { icon: ChevronRight, size: 16 });
  }
  if (head === 'done') {
    return Icon(h, { icon: CircleCheck, size: 16 });
  }
  if (head === 'running') {
    return h.span
      .attr('aria-hidden', 'true')
      .class(stylex.props(taskListWeb.pie).className)
      .children(
        Icon(h, { icon: CircleDashed, size: 16 }),
        h.span
          .class(stylex.props(taskListWeb.pieFill).className)
          .style({ backgroundImage: `conic-gradient(currentColor ${percent}%, transparent 0)` }),
      );
  }
  return Icon(h, { icon: ListTodo, size: 16 });
}

const Control = Html.component({
  name: 'TaskList',
  props: taskListProps,
  model: TaskListModel,
  message: TaskListMessage,
}).make({
  init: () => ({ collapsed: false, current: -1 }),
  update: {
    Toggled: ($) => $.evolve({ collapsed: !$.model.collapsed }),
    Advanced: ($, { current }) => $.evolve({ current }),
  },
  subscriptions: ({ model, props }) =>
    taskListSubscriptions(model, {
      count: props.tasks.length,
      startDelayMs: props.startDelayMs,
      stepMs: props.stepMs,
    }),
  view: (h, model) => {
    const { tasks, className } = h.props;
    const count = tasks.length;
    const head = headKind(model.current, count);
    const percent = progressPercent(model.current, count);
    return h.div.class(stylex.props(taskList.root).className, className).children(
      h.button
        .attr('type', 'button')
        .attr('aria-expanded', model.collapsed ? 'false' : 'true')
        .class(stylex.props(taskList.head, taskListWeb.head).className)
        .on('click', TaskListMessage.Toggled())
        .children(
          h.span
            .class(stylex.props(taskList.headIcon, head === 'done' && taskList.iconDone).className)
            .children(HeadIcon(h, model.collapsed, head, percent)),
          h.span.class(stylex.props(taskList.title).className).children('To-dos'),
          h.span
            .class(stylex.props(taskList.count, taskListWeb.count).className)
            .children(progressLabel(model.current, count)),
        ),
      model.collapsed
        ? null
        : h.ul.class(stylex.props(taskList.list, taskListWeb.list).className).children(
            tasks.map((label, i) => {
              const status = taskStatus(i, model.current, count);
              return h.li
                .key(String(i))
                .attr('data-state', status)
                .attr('aria-current', status === 'active' ? 'step' : undefined)
                .class(stylex.props(taskList.item, taskListWeb.item).className)
                .style({ animationDelay: `${i * 50}ms` })
                .children(
                  h.span
                    .class(
                      stylex.props(
                        taskList.icon,
                        status === 'active' && taskList.iconActive,
                        status === 'done' && taskList.iconDone,
                      ).className,
                    )
                    .children(
                      Icon(h, {
                        icon: itemIcon[status],
                        size: 16,
                        label: statusLabel[status],
                      }),
                    ),
                  h.span
                    .class(
                      stylex.props(
                        taskList.label,
                        status === 'active' && taskList.labelActive,
                        status === 'active' && taskListWeb.shimmer,
                        status === 'done' && taskList.labelDone,
                      ).className,
                    )
                    .children(label),
                );
            }),
          ),
    );
  },
});

/** A to-do list that works through its tasks behind a progress count; the header folds it away. */
export const TaskList = <M>(h: Html.H<M>, options: TaskListOptions = {}) =>
  Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: taskListPropValues(options),
  });

export { TaskList as TodoList };
