import { taskList } from '@repo/design-system/ui/native/task-list';
import { taskRow, taskRows, taskSubRow } from '@repo/design-system/ui/native/task-rows';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryTasks<M>(h: ThemedH<M>) {
  return {
    'task-list': () =>
      h.view.style({ width: 360, maxWidth: '100%' }).children(taskList(h, { key: 'tasks' })),
    'task-rows': () =>
      h.view.style({ width: 440, maxWidth: '100%', flexDirection: 'column', gap: 32 }).children(
        taskRows(h, { key: 'capsules' }),
        taskRows(h, { key: 'list', variant: 'List' }),
        h.view.style({ flexDirection: 'column', gap: 8 }).children(
          taskRow(h, { title: 'Scan inbox', index: 1, meta: '4 threads', status: 'running' }).key(
            'scan',
          ),
          taskRow(h, {
            title: 'Send summary',
            meta: '1 message',
            status: 'completed',
            children: [
              taskSubRow(h, { title: 'Wrote the digest', meta: 'done' }).key('digest'),
              taskSubRow(h, { title: 'Queued the send', meta: 'now' }).key('send'),
            ],
          }).key('summary'),
          taskRow(h, { title: 'Archive threads', status: 'failed' }).key('archive'),
          taskRow(h, { title: 'Tag follow-ups', index: 4 }).key('tag'),
        ),
      ),
  };
}
