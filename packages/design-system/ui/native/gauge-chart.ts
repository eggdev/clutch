import { palette } from '@repo/design-system/ui/cartesian-variants';
import { gaugeGeometry } from '@repo/design-system/ui/gauge-chart';
import type { GaugeOptions } from '@repo/design-system/ui/gauge-options';
import {
  chartDefs,
  chartGradient,
  chartPath,
  chartSurface,
} from '@repo/design-system/ui/native/internal/chart-svg';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

function labelAlignment(align: GaugeOptions['labelAlign']) {
  if (align === 'end') {
    return 'flex-end';
  }
  if (align === 'start') {
    return 'flex-start';
  }
  return 'center';
}

export function Gauge<M>(h: ThemedH<M>, options: GaugeOptions) {
  const scene = gaugeGeometry(options);
  const gradientId = h.id('gauge-gradient', options.key ?? '');
  const brush = `url(#${gradientId})`;
  const { theme } = h.reads;
  const svg = chartSurface
    .style({ width: '100%', height: scene.height })
    .prop('vbWidth', scene.width)
    .prop('vbHeight', scene.height)
    .prop('bbWidth', '100%')
    .prop('bbHeight', scene.height)
    .children(
      scene.themeGradient &&
        chartDefs.children(
          chartGradient(gradientId, true, [
            [0, palette[0], 1],
            [1, palette[4], 1],
          ]),
        ),
      scene.notches.map((n) => {
        let fill = theme.line;
        if (scene.linear) {
          fill = scene.themeGradient ? palette[0] : theme.press;
        }
        return chartPath
          .key(`background-${n.index}`)
          .prop('d', n.d)
          .prop('fill', n.background ?? fill)
          .prop('fillOpacity', options.inactiveFillOpacity ?? 0.8);
      }),
      scene.notches
        .filter((n) => n.active)
        .map((n) =>
          chartPath
            .key(`active-${n.index}`)
            .prop('d', n.d)
            .prop('fill', scene.themeGradient ? brush : n.color)
            .prop('fillOpacity', options.activeFillOpacity ?? 1),
        ),
    );
  const hasStat = options.centerValue !== undefined && options.centerValue !== null;
  // The source scales the type to the width of the box the statistic sits in: 22% and 9% of it.
  const room = scene.linear ? 0 : scene.center.size;
  const valueSize = Math.min(30, Math.max(12, room * 0.22));
  const labelSize = Math.min(12, Math.max(10, room * 0.09));
  const label = hasStat
    ? h.view
        .style({
          alignItems: scene.linear ? labelAlignment(options.labelAlign) : 'center',
          ...(scene.linear ? {} : { width: room, height: room, justifyContent: 'center' }),
        })
        .children(
          h.text
            .style({
              color: theme.fg,
              fontSize: valueSize,
              fontWeight: '700',
              textAlign: scene.linear ? 'left' : 'center',
            })
            .children(scene.display),
          h.text
            .style({
              color: scene.linear ? theme.fg : theme.fgMuted,
              fontSize: labelSize,
              marginTop: 2,
            })
            .children(scene.label),
        )
    : null;
  return scene.linear
    ? h.view
        .style({
          width: '100%',
          gap: 6,
          flexDirection: options.labelPlacement === 'right' ? 'row' : 'column',
          alignItems: 'center',
        })
        .children(
          options.labelPlacement === 'bottom' || options.labelPlacement === 'right' ? svg : label,
          options.labelPlacement === 'bottom' || options.labelPlacement === 'right' ? label : svg,
        )
    : h.view
        .style({
          width: scene.width,
          maxWidth: '100%',
          position: 'relative',
          aspectRatio: scene.width / scene.height,
          justifyContent: 'center',
        })
        .children(
          svg,
          label &&
            h.view
              .style({
                position: 'absolute',
                alignSelf: 'center',
                paddingTop: scene.center.offset,
              })
              .children(label),
        );
}
