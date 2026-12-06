import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type {
  IxSignaturePadOptions,
  IxSignaturePadPreviewOptions,
} from '@repo/design-system/ui/ix-signature-pad-options';
import {
  SIGNATURE_PAD_COLORS,
  SIGNATURE_PAD_WIDTHS,
  appendLiveSignaturePoint,
  clearSignaturePad,
  commitSignaturePadStroke,
  deriveIxSignaturePad,
  getSignaturePadStrokePath,
  ixSignaturePadEvents,
  ixSignaturePadInit,
  ixSignaturePadMessage,
  ixSignaturePadSpec,
  redoSignaturePad,
  resolveSignaturePadFrame,
  undoSignaturePad,
} from '@repo/design-system/ui/ix-signature-pad-state';
import { chartPath, chartSurface } from '@repo/design-system/ui/native/internal/chart-svg';
import { ixSignaturePad } from '@repo/design-system/ui/native/styles/ix-signature-pad';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const IxSignaturePadControl = Native.component(ixSignaturePadSpec).make({
  init: ($) => ixSignaturePadInit($.props),
  update: {
    LayoutMeasured: ($, { width, height }) =>
      width > 0 && height > 0 && (width !== $.model.canvasWidth || height !== $.model.canvasHeight)
        ? $.evolve({ canvasWidth: width, canvasHeight: height })
        : $.model,
    StrokeStarted: ($, { x, y, pointerType }) => {
      if ($.props.disabled || $.props.readOnly) {
        return $.model;
      }
      const nextPoints = appendLiveSignaturePoint($.props, { ...$.model, livePoints: [] }, x, y);
      return $.evolve({ drawing: true, livePoints: nextPoints }).emit(
        ixSignaturePadEvents.StrokeStarted({ pointerType }),
      );
    },
    StrokeMoved: ($, { x, y }) => {
      if (!$.model.drawing || $.props.disabled || $.props.readOnly) {
        return $.model;
      }
      const nextPoints = appendLiveSignaturePoint($.props, $.model, x, y);
      return nextPoints === $.model.livePoints ? $.model : $.evolve({ livePoints: nextPoints });
    },
    StrokeEnded: ($) => {
      const { nextModel, stroke, nextStrokes } = commitSignaturePadStroke($.props, $.model);
      if (!stroke || !nextStrokes) {
        return $.evolve({ drawing: false, livePoints: [] });
      }
      return $.evolve(nextModel).emit(
        ixSignaturePadEvents.ValueChanged({ value: nextStrokes }),
        ixSignaturePadEvents.StrokeEnded({ stroke }),
      );
    },
    StrokeDiscarded: ($) => $.evolve({ drawing: false, livePoints: [] }),
    Cleared: ($) => {
      const result = clearSignaturePad($.props, $.model);
      return result
        ? $.evolve(result.nextModel).emit(ixSignaturePadEvents.ValueChanged({ value: [] }))
        : $.model;
    },
    Undone: ($) => {
      const result = undoSignaturePad($.props, $.model);
      return result
        ? $.evolve(result.nextModel).emit(
            ixSignaturePadEvents.ValueChanged({ value: result.nextStrokes }),
          )
        : $.model;
    },
    Redone: ($) => {
      const result = redoSignaturePad($.props, $.model);
      return result
        ? $.evolve(result.nextModel).emit(
            ixSignaturePadEvents.ValueChanged({ value: result.nextStrokes }),
          )
        : $.model;
    },
    ColorSelected: ($, { color }) => $.evolve({ selectedColor: color }),
    WidthSelected: ($, { index }) => $.evolve({ selectedWidthIndex: index }),
  },
  parts: (p, model) => {
    const derived = deriveIxSignaturePad(p.props, model);
    return {
      ...derived,
      canvasWidth: model.canvasWidth,
      canvasHeight: model.canvasHeight,
      area: p.part('view', (view) => {
        const measured = view.on('layout', ({ layout }) =>
          ixSignaturePadMessage.LayoutMeasured({ width: layout.width, height: layout.height }),
        );
        if (!derived.interactive) {
          return measured;
        }
        return measured
          .on('pointerDown', (event) =>
            ixSignaturePadMessage.StrokeStarted({
              x: event.offsetX,
              y: event.offsetY,
              pointerType: 'touch',
            }),
          )
          .on('pointerMove', (event) =>
            derived.isDrawing
              ? ixSignaturePadMessage.StrokeMoved({ x: event.offsetX, y: event.offsetY })
              : undefined,
          )
          .on('pointerUp', () =>
            derived.isDrawing ? ixSignaturePadMessage.StrokeEnded() : undefined,
          )
          .on('pointerCancel', () =>
            derived.isDrawing ? ixSignaturePadMessage.StrokeDiscarded() : undefined,
          );
      }),
      undo: p.part('view', (view, disabled: boolean) =>
        disabled ? view : Pressable({ view }, { onPress: ixSignaturePadMessage.Undone() }),
      ),
      redo: p.part('view', (view, disabled: boolean) =>
        disabled ? view : Pressable({ view }, { onPress: ixSignaturePadMessage.Redone() }),
      ),
      clear: p.part('view', (view, disabled: boolean) =>
        disabled ? view : Pressable({ view }, { onPress: ixSignaturePadMessage.Cleared() }),
      ),
      selectColor: p.part('view', (view, color: string, disabled: boolean) =>
        disabled
          ? view
          : Pressable({ view }, { onPress: ixSignaturePadMessage.ColorSelected({ color }) }),
      ),
      selectWidth: p.part('view', (view, index: number, disabled: boolean) =>
        disabled
          ? view
          : Pressable({ view }, { onPress: ixSignaturePadMessage.WidthSelected({ index }) }),
      ),
    };
  },
});

export function IxSignaturePad<M>(h: ThemedH<M>, options: IxSignaturePadOptions<M>) {
  const styles = ixSignaturePad(h.reads.theme);
  const colors = options.colors ?? SIGNATURE_PAD_COLORS;
  const widths = options.widths ?? SIGNATURE_PAD_WIDTHS;
  const showControls = options.showControls ?? true;
  const showGuide = options.showGuide ?? true;
  const placeholder = options.placeholder ?? 'Sign here';
  const label = options.label ?? 'Signature pad';

  return IxSignaturePadControl(h, {
    key: options.key,
    props: {
      ...(options.value === undefined ? {} : { value: options.value }),
      ...(options.defaultValue === undefined ? {} : { defaultValue: options.defaultValue }),
      ...(options.color === undefined ? {} : { color: options.color }),
      minWidth: options.minWidth ?? 1.4,
      maxWidth: options.maxWidth ?? 3.6,
      smoothing: options.smoothing ?? 0.5,
      disabled: options.disabled ?? false,
      readOnly: options.readOnly ?? false,
    },
    onEmit: {
      ValueChanged: ({ value }) => options.onValueChange?.(value),
      StrokeStarted: ({ pointerType }) => options.onStrokeStart?.({ pointerType }),
      StrokeEnded: ({ stroke }) => options.onStrokeEnd?.(stroke),
    },
    view: (parts) => {
      const undoDisabled = !parts.canUndo || !parts.interactive;
      const redoDisabled = !parts.canRedo || !parts.interactive;
      const clearDisabled = parts.isEmpty || !parts.interactive;
      const saveDisabled = parts.isEmpty || parts.disabled;
      const areaHeight = options.height ?? styles.area.view.height;

      const saveControl = options.onSave
        ? (saveDisabled ? h.view : Pressable(h, { onPress: () => options.onSave?.(parts.strokes) }))
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', 'Save signature')
            .prop('accessibilityState', { disabled: saveDisabled })
            .style({
              ...styles.actionButton.view,
              ...(saveDisabled && styles.actionButtonDisabled.view),
            })
            .children(h.text.style(styles.actionButton.text).children('Save'))
        : null;

      return h.view.style(styles.root.view).children(
        showControls
          ? h.view.style(styles.toolbar.view).children(
              h.view.style(styles.controlGroup.view).children(
                colors.map((preset) => {
                  const active = parts.selectedColor === preset.value;
                  return parts
                    .selectColor(
                      h.view.key(`color-${preset.value}`),
                      preset.value,
                      !parts.interactive,
                    )
                    .prop('accessible', true)
                    .prop('accessibilityRole', 'button')
                    .prop('accessibilityLabel', preset.label)
                    .prop('accessibilityState', {
                      selected: active,
                      disabled: !parts.interactive,
                    })
                    .style({
                      ...styles.swatchButton.view,
                      ...(active && styles.swatchButtonActive.view),
                      ...(!parts.interactive && styles.actionButtonDisabled.view),
                    })
                    .children(
                      h.view.style({
                        ...styles.swatchDot.view,
                        backgroundColor: preset.value,
                      }),
                    );
                }),
              ),
              h.view.style(styles.controlGroup.view).children(
                widths.map((preset, index) => {
                  const active = parts.selectedWidthIndex === index;
                  return parts
                    .selectWidth(h.view.key(`width-${preset.label}`), index, !parts.interactive)
                    .prop('accessible', true)
                    .prop('accessibilityRole', 'button')
                    .prop('accessibilityLabel', `Stroke width: ${preset.label}`)
                    .prop('accessibilityState', {
                      selected: active,
                      disabled: !parts.interactive,
                    })
                    .style({
                      ...styles.widthButton.view,
                      ...(active && styles.widthButtonActive.view),
                      ...(!parts.interactive && styles.actionButtonDisabled.view),
                    })
                    .children(
                      h.text
                        .style({
                          ...styles.widthButton.text,
                          ...(active && styles.widthButtonActive.text),
                        })
                        .children(preset.label),
                    );
                }),
              ),
              h.view.style(styles.controlGroup.view).children(
                parts
                  .undo(h.view, undoDisabled)
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'button')
                  .prop('accessibilityLabel', 'Undo')
                  .prop('accessibilityState', { disabled: undoDisabled })
                  .style({
                    ...styles.actionButton.view,
                    ...(undoDisabled && styles.actionButtonDisabled.view),
                  })
                  .children(h.text.style(styles.actionButton.text).children('Undo')),
                parts
                  .redo(h.view, redoDisabled)
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'button')
                  .prop('accessibilityLabel', 'Redo')
                  .prop('accessibilityState', { disabled: redoDisabled })
                  .style({
                    ...styles.actionButton.view,
                    ...(redoDisabled && styles.actionButtonDisabled.view),
                  })
                  .children(h.text.style(styles.actionButton.text).children('Redo')),
                parts
                  .clear(h.view, clearDisabled)
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'button')
                  .prop('accessibilityLabel', 'Clear signature')
                  .prop('accessibilityState', { disabled: clearDisabled })
                  .style({
                    ...styles.actionButton.view,
                    ...(clearDisabled && styles.actionButtonDisabled.view),
                  })
                  .children(h.text.style(styles.actionButton.text).children('Clear')),
                saveControl,
              ),
            )
          : null,
        parts
          .area(h.view)
          .prop('accessible', true)
          .prop('accessibilityLabel', label)
          .prop('accessibilityState', { disabled: parts.disabled })
          .style({
            ...styles.area.view,
            height: areaHeight,
            ...(parts.disabled && styles.areaDisabled.view),
          })
          .children(
            showGuide
              ? h.view
                  .prop('pointerEvents', 'none')
                  .style(styles.guide.view)
                  .children(h.text.style(styles.guide.text).children('×'))
              : null,
            parts.isEmpty && !parts.isDrawing
              ? h.view
                  .prop('pointerEvents', 'none')
                  .style(styles.placeholder.view)
                  .children(h.text.style(styles.placeholderText.text).children(placeholder))
              : null,
            chartSurface
              .prop('vbWidth', parts.canvasWidth)
              .prop('vbHeight', areaHeight)
              .prop('bbWidth', parts.canvasWidth)
              .prop('bbHeight', areaHeight)
              .style({
                position: 'absolute',
                top: 0,
                left: 0,
                width: parts.canvasWidth,
                height: areaHeight,
              })
              .children(
                parts.strokes.map((stroke, index) =>
                  chartPath
                    .key(`stroke-${index}`)
                    .prop('d', getSignaturePadStrokePath(stroke))
                    .prop('fill', stroke.color ?? h.reads.theme.fg),
                ),
                parts.liveStroke
                  ? chartPath
                      .key('live')
                      .prop('d', getSignaturePadStrokePath(parts.liveStroke))
                      .prop('fill', parts.liveStroke.color ?? h.reads.theme.fg)
                  : null,
              ),
          ),
      );
    },
  });
}

export function IxSignaturePadPreview<M>(h: ThemedH<M>, options: IxSignaturePadPreviewOptions) {
  if (options.strokes.length === 0) {
    return null;
  }
  const styles = ixSignaturePad(h.reads.theme);
  const { x, y, width, height } = resolveSignaturePadFrame(options.strokes, options.padding ?? 4);
  const targetHeight = options.height ?? Math.min(height, 48);
  const targetWidth = Math.max(1, Math.round((width / Math.max(height, 1)) * targetHeight));

  return h.view
    .prop('accessible', true)
    .prop('accessibilityRole', 'image')
    .prop('accessibilityLabel', options.label ?? 'Signature preview')
    .style(styles.preview.view)
    .children(
      chartSurface
        .prop('minX', x)
        .prop('minY', y)
        .prop('vbWidth', width)
        .prop('vbHeight', height)
        .prop('bbWidth', targetWidth)
        .prop('bbHeight', targetHeight)
        .style({ width: targetWidth, height: targetHeight })
        .children(
          options.strokes.map((stroke, index) =>
            chartPath
              .key(`preview-${index}`)
              .prop('d', getSignaturePadStrokePath(stroke))
              .prop('fill', stroke.color ?? options.color ?? h.reads.theme.fg),
          ),
        ),
    );
}
