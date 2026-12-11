import * as Native from '@effect/ui-native/Native';
import {
  BRANCHES,
  FILTERS,
  MODELS,
  REPOS,
  countsOf,
  inFilter,
  tasksAnnouncement,
} from '@repo/design-system/ui/block-agent-tasks-data';
import { defaultTasksBeatMs } from '@repo/design-system/ui/block-agent-tasks-options';
import type { AgentTasksOptions } from '@repo/design-system/ui/block-agent-tasks-options';
import {
  TasksMessage as Message,
  tasksSpec,
  tasksState,
} from '@repo/design-system/ui/block-agent-tasks-state';
import { pillTabs } from '@repo/design-system/ui/native/internal/agent-kit';
import { composer, taskRow } from '@repo/design-system/ui/native/internal/block-tasks-parts';
import { agentKit } from '@repo/design-system/ui/native/styles/agent-kit';
import { blockAgentTasks } from '@repo/design-system/ui/native/styles/block-agent-tasks';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const Control = Native.component({ ...tasksSpec, reads: nativeThemeReads }).make({
  ...tasksState,
  view: (h, model) => {
    const kit = agentKit(h.reads.theme);
    const s = blockAgentTasks(h.reads.theme);
    const counts = countsOf(model.tasks);
    const shown = model.tasks.filter((t) => inFilter(t, model.filter));
    return h.view
      .prop('accessibilityLabel', 'Background tasks')
      .style({ ...kit.surface.view, ...s.surface.view })
      .children(
        h.view
          .style(s.header.view)
          .children(
            h.text
              .prop('accessibilityRole', 'header')
              .style(kit.title.text)
              .children('Background tasks'),
            h.text
              .style(kit.sub.text)
              .children('Agents work on Fernhill code while you do something else.'),
          ),
        h.view.style(s.body.view).children(
          composer(h, model, { repos: REPOS, branches: BRANCHES, models: MODELS }),
          h.view.style(s.tabsWrap.view).children(
            pillTabs(h, {
              key: 'tasks-filter',
              label: 'Show tasks',
              value: model.filter,
              tabs: FILTERS.map((f) => ({
                value: f.value,
                label: f.label,
                count: counts[f.value],
              })),
              onChange: (value) => Message.Filter({ value }),
            }),
          ),
          shown.length === 0
            ? h.text.style({ ...s.empty.view, ...s.empty.text }).children('No tasks here yet.')
            : h.view
                .style(s.list.view)
                .children(shown.map((t) => taskRow(h, t, model.open.includes(t.id)))),
        ),
        h.text
          .prop('accessibilityLiveRegion', 'polite')
          .style({ height: 0, opacity: 0 })
          .children(tasksAnnouncement(model.tasks, model.note)),
      );
  },
});

/**
 * Describe a task, start an agent on it and watch each task move from queued
 * to ready for review, open a pull request, then merge it. The agents are
 * canned: a beat of Effect sleeps ages every running task, and it stops when
 * the last task finishes or is cancelled.
 */
export function agentTasks<M>(h: ThemedH<M>, options: AgentTasksOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      beatMs: options.beatMs ?? defaultTasksBeatMs,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
}
