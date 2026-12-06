import { Pan, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { figureIds, figures } from '@repo/design-system/ui/block-activity-terrain-data';
import type { BlockActivityTerrainOptions } from '@repo/design-system/ui/block-activity-terrain-options';
import {
  BlockActivityTerrainMessage as Message,
  blockActivityTerrainSpec,
  blockActivityTerrainState,
  blockActivityTerrainView,
  figureOf,
  modeOf,
} from '@repo/design-system/ui/block-activity-terrain-state';
import { statusDot } from '@repo/design-system/ui/block-colors';
import { HEAT_HEX } from '@repo/design-system/ui/block-terrain-scene';
import { BlockRangePicker } from '@repo/design-system/ui/native/block-range-picker';
import { Icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { blendHex, terrainSurface } from '@repo/design-system/ui/native/internal/block-terrain-svg';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import {
  blockActivityTerrain,
  blockActivityTerrainNative,
} from '@repo/design-system/ui/native/styles/block-activity-terrain';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ArrowDown, ArrowUp, Maximize, Minus, Plus } from 'lucide';

const Control = Native.component({ ...blockActivityTerrainSpec, reads: nativeThemeReads }).make({
  ...blockActivityTerrainState,
  view: (h, model) => {
    const { theme } = h.reads;
    const own = blockActivityTerrain(theme);
    const over = blockActivityTerrainNative(theme);
    const s = {
      ...own,
      top: { ...own.top, view: { ...own.top.view, ...over.top.view } },
      controls: { ...own.controls, view: { ...own.controls.view, ...over.controls.view } },
      stage: { ...own.stage, view: { ...own.stage.view, ...over.stage.view } },
      stats: { ...own.stats, view: { ...own.stats.view, ...over.stats.view } },
      stat: { ...own.stat, view: { ...own.stat.view, ...over.stat.view } },
    };
    const chrome = blockChrome(theme);
    const { figure, status, day, dayTotal, total, peak, delta, up, scene } =
      blockActivityTerrainView(model);
    const { width, height } = model.size;
    const dim = model.flown && model.mode === 'terrain';

    const square = (key: string, label: string, message: typeof Message.Type, icon: typeof Plus) =>
      Pressable(h, { onPress: message, props: { pressedStyle: { opacity: 0.85 } } })
        .key(key)
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', label)
        .style({
          ...chrome.button.view,
          ...chrome.outline.view,
          ...chrome.roundedLg.view,
          ...s.square.view,
        })
        .children(Icon(h, { icon, size: 16, color: theme.fg }));

    // Taking the touch turns the terrain; a touch that stays put is a tap on a column.
    const touch = Pan(h, {
      element: h.view
        .key('touch')
        .style({ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 })
        .prop('accessible', true)
        .prop('accessibilityRole', 'adjustable')
        .prop(
          'accessibilityLabel',
          `${figure.label} by day and hour. Drag to turn, tap a column to fly in.`,
        )
        .prop('accessibilityValue', { text: status })
        .prop('accessibilityActions', [{ name: 'increment' }, { name: 'decrement' }])
        .on('accessibilityAction', ({ actionName }) =>
          Message.ZoomBy({ factor: actionName === 'increment' ? 1.3 : 1 / 1.3 }),
        )
        .on('pointerDown', ({ offsetX, offsetY }) => Message.Press({ x: offsetX, y: offsetY }))
        .on('pointerUp', ({ offsetX, offsetY }) => Message.Lift({ x: offsetX, y: offsetY })),
      props: { threshold: 6 },
      onMove: (g) => Message.Drag({ dx: g.dx, dy: g.dy }),
      onEnd: Message.Drop(),
      onCancel: Message.Drop(),
    }).children(
      width > 0 && height > 0
        ? terrainSurface(scene(width, height), width, height, {
            fg: theme.fg,
            muted: dim ? blendHex(theme.fgMuted, theme.surface, 0.6) : theme.fgMuted,
          })
        : undefined,
    );

    const stat = (id: string, last: boolean) =>
      h.view.key(id).style({ ...s.stat.view, ...(!last && s.statRuleBelow.view) });
    const statLabel = (text: string) => h.text.style(s.statLabel.text).children(text);
    const line = () => h.view.style(s.statLine.view);

    return h.view
      .key('activity-terrain')
      .style(chrome.card.view)
      .children(
        h.view.style(s.top.view).children(
          h.view
            .style(s.lead.view)
            .children(
              h.text
                .prop('accessibilityRole', 'header')
                .style(chrome.title.text)
                .children('When the clinics are busy'),
              h.text
                .style(chrome.subtitle.text)
                .children('Week of 26 October 2026, every Fernhill clinic, hour by hour.'),
            ),
          BlockRangePicker(h, {
            key: 'activity-terrain-view',
            label: 'View',
            options: [
              { value: 'terrain', label: 'Terrain' },
              { value: 'heatmap', label: 'Heatmap' },
            ],
            value: model.mode,
            onChange: (value) => {
              const mode = modeOf(value);
              return mode === undefined ? undefined : Message.SetMode({ mode });
            },
          }),
        ),
        h.view.style(s.controls.view).children(
          BlockRangePicker(h, {
            key: 'activity-terrain-figure',
            label: 'Figure',
            options: figureIds.map((id) => ({ value: id, label: figures[id].label })),
            value: model.figure,
            onChange: (value) => {
              const next = figureOf(value);
              return next === undefined ? undefined : Message.SetFigure({ figure: next });
            },
          }),
          h.view
            .prop('accessible', false)
            .style(s.legend.view)
            .children(
              h.text.style(s.legend.text).children('Fewer'),
              HEAT_HEX.map((color) =>
                h.view.key(`legend-${color}`).style({ ...s.swatch.view, backgroundColor: color }),
              ),
              h.text.style(s.legend.text).children('More'),
            ),
        ),
        h.view
          .style(s.stage.view)
          .on('layout', ({ layout }) =>
            Message.Measured({ width: layout.width, height: layout.height }),
          )
          .children(
            touch,
            h.text
              .prop('pointerEvents', 'none')
              .style(s.hint.text)
              .children('Drag to turn, tap a column to fly in.'),
            h.view
              .prop('accessibilityRole', 'toolbar')
              .prop('accessibilityLabel', 'View')
              .style(s.zoom.view)
              .children(
                square('zoom-out', 'Zoom out', Message.ZoomBy({ factor: 1 / 1.3 }), Minus),
                square('zoom-in', 'Zoom in', Message.ZoomBy({ factor: 1.3 }), Plus),
                square('fit', 'Show the whole week', Message.Reset(), Maximize),
              ),
          ),
        h.text.prop('accessibilityLiveRegion', 'polite').style(s.status.text).children(status),
        h.view.style(s.stats.view).children(
          stat('total', false).children(
            statLabel(`${figure.label} this week`),
            line().children(
              h.text
                .style(s.big.text)
                .children(RollingNumber(h, { key: 'terrain-total', text: total })),
              h.view
                .prop('accessible', true)
                .prop('accessibilityLabel', `${up ? 'Up' : 'Down'} ${delta}`)
                .style(s.delta.view)
                .children(
                  Icon(h, {
                    icon: up ? ArrowUp : ArrowDown,
                    size: 12,
                    color: nativeColor(up ? statusDot.good : statusDot.risk),
                  }),
                  h.text
                    .style({
                      ...s.delta.text,
                      color: nativeColor(up ? statusDot.good : statusDot.risk),
                    })
                    .children(delta),
                ),
            ),
          ),
          stat('peak', false).children(
            statLabel('Peak hour'),
            line().children(
              h.text
                .style(s.mid.text)
                .children(RollingNumber(h, { key: 'terrain-peak', text: peak })),
            ),
          ),
          stat('busiest', true).children(
            statLabel('Busiest day'),
            line().children(
              h.text.style(s.mid.text).children(day),
              h.text.style(s.statSub.text).children(`${dayTotal} ${figure.noun}`),
            ),
          ),
        ),
      );
  },
});

/**
 * A week of hourly activity as a 3D terrain. Drag to turn it, tap a column to
 * fly in to that hour, use the buttons to zoom, or flatten the terrain into a
 * heatmap.
 */
export function BlockActivityTerrain<M>(h: ThemedH<M>, options: BlockActivityTerrainOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.className === undefined ? {} : { className: options.className }),
      reduced: h.reads.theme.reducedMotion === true,
    },
  });
}
