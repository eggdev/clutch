import * as Native from '@effect/ui-native/Native';
import type { GanttChartOptions } from '@repo/design-system/ui/gantt-chart-options';
import {
  ganttBehavior,
  ganttBindings,
  ganttMessage as message,
  ganttScales,
  ganttScene,
  ganttSpec,
} from '@repo/design-system/ui/gantt-chart-state';
import { Button } from '@repo/design-system/ui/native/button';
import { ganttBody } from '@repo/design-system/ui/native/internal/gantt-chart-views';
import { detail, toolbar } from '@repo/design-system/ui/native/internal/scheduling-parts';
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
          views: ganttScales.map((scale) => ({
            label: scale.label,
            active: scale.value === scene.scale,
            press: message.ScaleChosen({ scale: scale.value }),
          })),
          extra: [zoom('Zoom out', 1, scene.canZoomOut), zoom('Zoom in', -1, scene.canZoomIn)],
        }),
        ganttBody(h, scene),
        selected === null
          ? null
          : detail(h, {
              color: selected.color,
              title: selected.title,
              lines: [selected.range, `${selected.progress}% complete`],
              close: message.Selected({ id: selected.id }),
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
