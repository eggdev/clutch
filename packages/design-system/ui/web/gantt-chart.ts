import type { GanttChartOptions } from '@repo/design-system/ui/gantt-chart-options';
import { ganttScales } from '@repo/design-system/ui/gantt-chart-scale';
import {
  ganttBehavior,
  ganttBindings,
  ganttLoadingShape,
  ganttMessage as message,
  ganttScene,
  ganttSpec,
} from '@repo/design-system/ui/gantt-chart-state';
import { fillLabel } from '@repo/design-system/ui/labels';
import { scheduling as s } from '@repo/design-system/ui/styles/scheduling';
import { Button } from '@repo/design-system/ui/web/button';
import { EmptyState } from '@repo/design-system/ui/web/empty-state';
import { dataError } from '@repo/design-system/ui/web/internal/data-state';
import { ganttBody } from '@repo/design-system/ui/web/internal/gantt-chart-views';
import {
  cls,
  detail,
  loadingBody,
  toolbar,
} from '@repo/design-system/ui/web/internal/scheduling-parts';
import { Html } from 'effect/ui/html';

const Control = Html.component(ganttSpec).make({
  ...ganttBehavior,
  view: (h, model) => {
    const scene = ganttScene(h.props, model);
    const { selected } = scene;
    const zoom = (label: string, direction: number, enabled: boolean) =>
      Button(h, {
        variant: 'ghost',
        size: 'sm',
        label,
        disabled: !enabled,
        onPress: message.Zoomed({ direction }),
      });
    return h.div
      .class(cls(s.root))
      .attrs({ role: 'region', 'aria-label': scene.label })
      .children(
        toolbar(h, {
          title: scene.title,
          today: message.WentToday(),
          step: (direction) => message.Stepped({ direction }),
          viewsLabel: scene.labels.views,
          words: scene.labels,
          views: ganttScales.map((scale) => ({
            label: scene.labels[scale],
            active: scale === scene.scale,
            press: message.ScaleChosen({ scale }),
          })),
          extra: [
            zoom(scene.labels.zoomOut, 1, scene.canZoomOut),
            zoom(scene.labels.zoomIn, -1, scene.canZoomIn),
          ],
        }),
        h.props.status === 'error'
          ? dataError(h, {
              message: h.props.errorMessage === '' ? scene.labels.error : h.props.errorMessage,
              retryLabel: scene.labels.retry,
              onRetry: h.props.canRetry ? message.Retried() : undefined,
            })
          : null,
        h.props.status === 'loading'
          ? loadingBody(h, scene.labels.loading, ganttLoadingShape)
          : null,
        h.props.status === 'ready' && h.props.tasks.length === 0
          ? EmptyState(h, {
              title: scene.labels.empty,
              description: scene.labels.emptyDescription,
              action:
                h.props.emptyActionLabel === ''
                  ? undefined
                  : Button(h, {
                      label: h.props.emptyActionLabel,
                      variant: 'primary',
                      onPress: message.EmptyActionPressed(),
                    }),
            })
          : null,
        h.props.status === 'ready' && h.props.tasks.length > 0 ? ganttBody(h, scene) : null,
        selected === null
          ? null
          : detail(h, {
              color: selected.color,
              title: selected.title,
              lines: [
                selected.range,
                fillLabel(scene.labels.complete, { percent: selected.progress }),
              ],
              close: message.Selected({ id: selected.id }),
              words: scene.labels,
            }),
      );
  },
});

/**
 * A Gantt chart: a task list beside a timeline of bars, a Day, Week, Month,
 * Quarter and Year scale with zoom buttons, and the details of the selected
 * task under the chart. A group folds away its tasks and draws a summary bar.
 */
export function GanttChart<M>(h: Html.H<M>, options: GanttChartOptions<M>) {
  return Control(h, ganttBindings(options));
}
