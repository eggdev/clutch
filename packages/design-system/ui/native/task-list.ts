import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { Icon } from '@repo/design-system/ui/native/icon';
import { taskList } from '@repo/design-system/ui/native/styles/task-list';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { TaskListOptions } from '@repo/design-system/ui/task-list-options';
import {
  headKind,
  progressLabel,
  statusLabel,
  taskListProps,
  taskListPropValues,
  TaskListMessage,
  TaskListModel,
  taskListSubscriptions,
  taskStatus,
} from '@repo/design-system/ui/task-list-state';
import { ChevronRight, CircleArrowRight, CircleCheck, CircleDashed, ListTodo } from 'lucide';

const headIcon = { idle: ListTodo, running: CircleDashed, done: CircleCheck } as const;
const itemIcon = { pending: CircleDashed, active: CircleArrowRight, done: CircleCheck } as const;

const Control = Native.component({
  name: 'TaskList',
  props: taskListProps,
  model: TaskListModel,
  message: TaskListMessage,
  reads: nativeThemeReads,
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
    const s = taskList(h.reads.theme);
    const { theme } = h.reads;
    const { tasks, className } = h.props;
    const count = tasks.length;
    const head = headKind(model.current, count);
    const root = h.view.style(s.root.view);
    return (className === undefined ? root : root.prop('className', className)).children(
      Pressable(h, { onPress: TaskListMessage.Toggled() })
        .style(s.head.view)
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', 'Toggle to-dos')
        .prop('accessibilityState', { expanded: !model.collapsed })
        .children(
          h.view.style(s.headIcon.view).children(
            Icon(h, {
              icon: model.collapsed ? ChevronRight : headIcon[head],
              size: 16,
              color: head === 'done' ? theme.successFg : theme.fgMuted,
            }),
          ),
          h.text.style({ ...s.title.view, ...s.title.text }).children('To-dos'),
          h.text.style(s.count.text).children(progressLabel(model.current, count)),
        ),
      model.collapsed
        ? null
        : h.view.style(s.list.view).children(
            tasks.map((label, i) => {
              const status = taskStatus(i, model.current, count);
              const labelStyle = {
                ...s.label.view,
                ...s.label.text,
                ...(status === 'active' && s.labelActive.text),
                ...(status === 'done' && s.labelDone.text),
              };
              return h.view
                .key(String(i))
                .style(s.item.view)
                .children(
                  h.view.style(s.icon.view).children(
                    Icon(h, {
                      icon: itemIcon[status],
                      size: 16,
                      label: statusLabel[status],
                      color: { pending: theme.fgMuted, active: theme.fg, done: theme.successFg }[
                        status
                      ],
                    }),
                  ),
                  h.text.style(labelStyle).children(label),
                );
            }),
          ),
    );
  },
});

/** A to-do list that works through its tasks behind a progress count; the header folds it away. */
export const TaskList = <M>(h: ThemedH<M>, options: TaskListOptions = {}) =>
  Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: taskListPropValues(options),
  });

export { TaskList as TodoList };
