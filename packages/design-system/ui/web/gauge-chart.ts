import { palette } from '@repo/design-system/ui/cartesian-variants';
import { gaugeGeometry } from '@repo/design-system/ui/gauge-chart';
import type { GaugeOptions } from '@repo/design-system/ui/gauge-options';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const styles = stylex.create({
  full: { width: '100%' },
  svg: { display: 'block', width: '100%', overflow: 'visible' },
  center: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: '8%',
  },
  value: { color: 'var(--fg)', fontSize: 28, fontWeight: 600 },
  label: { color: 'var(--fg-muted)', fontSize: 12 },
});
export function Gauge<M>(h: Html.H<M>, options: GaugeOptions) {
  const scene = gaugeGeometry(options);
  const gradientId = h.id('gauge-gradient', options.key ?? '');
  const brush = `url(#${gradientId})`;
  const track = h.svg
    .class(stylex.props(styles.svg).className)
    .attrs({
      viewBox: `0 0 ${scene.width} ${scene.height}`,
      width: String(scene.width),
      height: String(scene.height),
      role: 'img',
      'aria-label': `${scene.label}: ${scene.value}${scene.suffix}`,
    })
    .children(
      scene.themeGradient &&
        h.defs.children(
          h.linearGradient
            .attrs({ id: gradientId, x1: '0%', x2: '100%', y1: '0%', y2: '0%' })
            .children(
              h.stop.attrs({ offset: '0%', 'stop-color': palette[0] }),
              h.stop.attrs({ offset: '100%', 'stop-color': palette[4] }),
            ),
        ),
      scene.notches.map((n) => {
        let fill = 'var(--line)';
        if (scene.linear) {
          fill = scene.themeGradient ? palette[0] : 'var(--press)';
        }
        return h.path.key(`background-${n.index}`).attrs({
          d: n.d,
          fill: n.background ?? fill,
          'fill-opacity': String(options.inactiveFillOpacity ?? 0.8),
        });
      }),
      scene.notches
        .filter((n) => n.active)
        .map((n) =>
          h.path.key(`active-${n.index}`).attrs({
            d: n.d,
            fill: scene.themeGradient ? brush : n.color,
            'fill-opacity': String(options.activeFillOpacity ?? 1),
          }),
        ),
    );
  const display = `${scene.prefix}${scene.value}${scene.suffix}`;
  return scene.linear
    ? h.div
        .style({
          display: 'flex',
          flexDirection: options.labelPlacement === 'right' ? 'row' : 'column',
          alignItems: 'center',
          gap: '8px',
        })
        .class(stylex.props(styles.full).className)
        .children(
          options.centerValue === undefined || options.centerValue === null
            ? null
            : h.div
                .style({
                  textAlign: options.labelAlign ?? 'left',
                  order:
                    options.labelPlacement === 'bottom' || options.labelPlacement === 'right'
                      ? '1'
                      : '0',
                })
                .children(
                  h.div.class(stylex.props(styles.value).className).children(display),
                  h.div.class(stylex.props(styles.label).className).children(scene.label),
                ),
          track,
        )
    : h.div
        .style({ position: 'relative', width: `${scene.width}px`, maxWidth: '100%' })
        .children(
          track,
          options.centerValue === undefined || options.centerValue === null
            ? null
            : h.div
                .class(stylex.props(styles.center).className)
                .children(
                  h.div.class(stylex.props(styles.value).className).children(display),
                  h.div.class(stylex.props(styles.label).className).children(scene.label),
                ),
        );
}
