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
  const label =
    options.centerValue === undefined || options.centerValue === null
      ? null
      : h.view
          .style({ alignItems: labelAlignment(options.labelAlign) })
          .children(
            h.text
              .style({ color: theme.fg, fontSize: 24, fontWeight: '600' })
              .children(`${scene.prefix}${scene.value}${scene.suffix}`),
            h.text.style({ color: theme.fgMuted, fontSize: 12 }).children(scene.label),
          );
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
          label && h.view.style({ position: 'absolute', alignSelf: 'center' }).children(label),
        );
}
