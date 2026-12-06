import {
  defaultFineTuneTarget,
  defaultFineTuneType,
  defaultFineTuneTypeOptions,
  fineTuneFields,
  fineTuneLayouts,
} from '@repo/design-system/ui/fine-tune-card-options';
import type {
  FineTuneCardOptions,
  FineTuneFieldName,
  FineTuneLayout,
} from '@repo/design-system/ui/fine-tune-card-options';
import {
  FineTuneMessage,
  fineTuneCardSpec,
  fineTuneCardState,
  isFineTuneEdited,
} from '@repo/design-system/ui/fine-tune-card-state';
import { fineTuneCard as s } from '@repo/design-system/ui/styles/fine-tune-card';
import { fineTuneCardWeb as web } from '@repo/design-system/ui/web/internal/fine-tune-card.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className ?? '';

const layoutLabels: Record<FineTuneLayout, string> = {
  row: 'Row',
  col: 'Col',
  grid: 'Grid',
};

const scrubDirections: Readonly<Record<string, number>> = {
  ArrowUp: 1,
  ArrowRight: 1,
  ArrowDown: -1,
  ArrowLeft: -1,
};

const scrubKey =
  (field: FineTuneFieldName) =>
  ({ key, shiftKey }: { key: string; shiftKey?: boolean | undefined }) => {
    const direction = scrubDirections[key];
    return direction === undefined
      ? undefined
      : FineTuneMessage.Nudged({ field, delta: direction * (shiftKey ? 10 : 1) });
  };

const Control = Html.component(fineTuneCardSpec).make({
  ...fineTuneCardState,
  view: (h, model) => {
    const { target, typeOptions, className } = h.props;
    const { layout, width, height, radius, opacity, menuOpen, typeValue, applied } = model;
    const edited = isFineTuneEdited(model);
    let statusText = 'Adjust';
    if (applied) {
      statusText = 'Applied';
    } else if (edited) {
      statusText = 'Edited';
    }
    const field = (name: FineTuneFieldName, value: number) => {
      const spec = fineTuneFields[name];
      const active = value !== spec.start;
      return h.label
        .key(name)
        .class(css(s.field, active && s.fieldActive))
        .children(
          h.span
            .attr('role', 'slider')
            .attr('aria-label', spec.label)
            .attr('aria-valuenow', String(value))
            .attr('aria-valuemin', String(spec.min))
            .attr('aria-valuemax', String(spec.max))
            .attr('tabindex', '0')
            .class(css(s.scrubLabel, web.scrub))
            .on('keydown', scrubKey(name))
            .children(spec.label),
          h.input
            .attr('inputmode', 'numeric')
            .attr('aria-label', `${spec.label} value`)
            .value(String(value))
            .class(css(s.fieldInput))
            .on('input', ({ value: raw }) => FineTuneMessage.Typed({ field: name, raw })),
          spec.suffix === '' ? null : h.span.class(css(s.suffix)).children(spec.suffix),
        );
    };
    return h.div.class(css(s.root), className).children(
      h.div.class(css(s.header)).children(
        h.span.class(css(s.target)).children(target),
        h.span
          .attr('role', 'status')
          .class(css(s.status))
          .children(
            h.span
              .class(css(edited || applied ? s.statusEdited : s.statusAdjust))
              .children(statusText),
          ),
      ),
      h.div.class(css(s.section)).children(
        h.span.class(css(s.sectionTitle)).children('Layout'),
        h.div
          .attr('role', 'tablist')
          .attr('aria-label', 'Layout')
          .class(css(s.tabs))
          .children(
            fineTuneLayouts.map((value) => {
              const active = layout === value;
              return h.button
                .key(value)
                .attr('type', 'button')
                .attr('role', 'tab')
                .attr('aria-selected', active ? 'true' : 'false')
                .attr('aria-label', `${value} layout`)
                .class(css(s.tab, active && s.tabActive))
                .on('click', FineTuneMessage.LayoutChanged({ value }))
                .children(layoutLabels[value]);
            }),
          ),
        h.div.class(css(s.gridRow)).children(field('width', width), field('height', height)),
        h.div.class(css(s.gridRow)).children(field('radius', radius), field('opacity', opacity)),
      ),
      h.div.class(css(s.typeRow)).children(
        h.span.class(css(s.typeLabel)).children('Type'),
        h.button
          .attr('type', 'button')
          .attr('aria-expanded', menuOpen ? 'true' : 'false')
          .attr('aria-label', `Type: ${typeValue}`)
          .class(css(s.typeTrigger, menuOpen && s.typeTriggerOpen))
          .on('click', FineTuneMessage.MenuToggled())
          .children(
            h.span
              .class(css(typeValue === defaultFineTuneType && s.typePlaceholder))
              .children(typeValue),
            h.span.attr('aria-hidden', 'true').children(menuOpen ? '\u25B4' : '\u25BE'),
          ),
      ),
      menuOpen
        ? h.div
            .key('menu')
            .attr('role', 'group')
            .attr('aria-label', 'Type options')
            .class(css(s.menu))
            .children(
              typeOptions.map((item) =>
                h.button
                  .key(item)
                  .attr('type', 'button')
                  .class(css(s.menuItem, item === typeValue && s.menuItemActive))
                  .on('click', FineTuneMessage.TypePicked({ item }))
                  .children(item),
              ),
            )
        : null,
      h.div.class(css(s.footer)).children(
        h.button
          .attr('type', 'button')
          .disabled(!edited && !applied)
          .class(css(s.action, !edited && !applied && s.disabled))
          .on('click', FineTuneMessage.ResetPressed())
          .children('Reset'),
        h.button
          .attr('type', 'button')
          .class(css(s.action, applied ? s.applied : s.primary))
          .on('click', FineTuneMessage.ApplyPressed())
          .children(applied ? 'Applied' : 'Apply'),
      ),
    );
  },
});

/**
 * Compact interactive inspector where the user or agent fine-tunes layout,
 * numeric dimensions, and type, then resets or applies the parameters.
 */
export function FineTuneCard<M>(h: Html.H<M>, options: FineTuneCardOptions<M> = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      target: options.target ?? defaultFineTuneTarget,
      typeOptions: options.typeOptions ?? defaultFineTuneTypeOptions,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
    onEmit: {
      Applied: (values) => options.onApply?.(values),
      Reset: () => options.onReset?.(),
    },
  });
}
