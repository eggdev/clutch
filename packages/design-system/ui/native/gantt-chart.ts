import * as Native from '@effect/ui-native/Native';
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
import { Button } from '@repo/design-system/ui/native/button';
import { EmptyState } from '@repo/design-system/ui/native/empty-state';
import { dataError } from '@repo/design-system/ui/native/internal/data-state';
import { ganttBody } from '@repo/design-system/ui/native/internal/gantt-chart-views';
import {
  detail,
  loadingBody,
  toolbar,
} from '@repo/design-system/ui/native/internal/scheduling-parts';
import { scheduling } from '@repo/design-system/ui/native/styles/scheduling';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';

const Control = Native.component({ ...ganttSpec, reads: nativeThemeReads }).make({
  ...ganttBehavior,
  view: (h, model) => {
    const scene = ganttScene(h.props, model);
    const st = scheduling(h.reads.theme);
    const { selected } = scene;
    const zoom = (label: string, direction: number, enabled: boolean) =>
      Button(h, {
        variant: 'ghost',
        size: 'sm',
        label,
        disabled: !enabled,
        onPress: message.Zoomed({ direction }),
      });
    return h.view
      .style(st.root.view)
      .prop('accessibilityLabel', scene.label)
      .children(
        toolbar(h, {
          title: scene.title,
          today: message.WentToday(),
          step: (direction) => message.Stepped({ direction }),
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
export function GanttChart<M>(h: ThemedH<M>, options: GanttChartOptions<M>) {
  return Control(h, ganttBindings(options));
}
