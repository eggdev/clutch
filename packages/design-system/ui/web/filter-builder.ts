import {
  filterBuilderMessage as Message,
  filterBuilderSpec,
  filterIconKey,
} from '@repo/design-system/ui/filter-builder-options';
import type { FilterBuilderOptions } from '@repo/design-system/ui/filter-builder-options';
import {
  filterBuilderEmit,
  filterBuilderProps,
  filterBuilderState,
  filterChip,
  filterPicker,
} from '@repo/design-system/ui/filter-builder-state';
import type { FilterRuleModel } from '@repo/design-system/ui/filter-builder-state';
import { fillLabel } from '@repo/design-system/ui/labels';
import { workspaceViews as styles } from '@repo/design-system/ui/styles/workspace-views';
import { Icon } from '@repo/design-system/ui/web/icon';
import {
  css,
  filterIcon,
  renderPicker,
  toneDot,
} from '@repo/design-system/ui/web/internal/filter-builder-parts';
import type { Style } from '@repo/design-system/ui/web/internal/filter-builder-parts';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import { workspaceViewsWeb as web } from '@repo/design-system/ui/web/internal/workspace-views.stylex';
import { Html } from 'effect/ui/html';
import { EllipsisVertical, ListFilterPlus } from 'lucide';

const segment = (...parts: ReadonlyArray<Style>) => css(styles.segment, web.segmentFocus, ...parts);

const Control = Html.component(filterBuilderSpec).make({
  ...filterBuilderState,
  view: (h, model) => {
    const { fields, label, clearLabel, className } = h.props;
    const picker = filterPicker(h.props, model);
    const open = (kind: string, uid: number) =>
      model.openKind === kind && model.openUid === uid && picker !== undefined;
    const panel = (kind: string, uid: number) =>
      open(kind, uid) && picker !== undefined ? renderPicker(h, picker, model.query) : null;

    const chip = (rule: FilterRuleModel) => {
      const field = fields.find((f) => f.id === rule.field);
      if (field === undefined) {
        return null;
      }
      const info = filterChip(field, rule, h.props.labels);
      return h.div
        .key(`rule-${rule.uid}`)
        .attrs({ role: 'group', 'aria-label': info.aria, 'data-rule-id': field.id })
        .class(css(styles.chip, web.anchor))
        .children(
          h.div.class(css(styles.chipRow)).children(
            h.span
              .attr('title', field.label)
              .class(segment(styles.segmentFirst))
              .children(Icon(h, { icon: filterIcon(filterIconKey(field)), size: 16 }), field.label),
            h.button
              .attrs({
                type: 'button',
                'aria-haspopup': 'listbox',
                'aria-expanded': open('op', rule.uid) ? 'true' : 'false',
              })
              .class(segment(styles.segmentJoin, styles.segmentMuted, web.control))
              .on('click', Message.Toggled({ kind: 'op', uid: rule.uid }))
              .children(info.opLabel),
            info.needsValue
              ? h.button
                  .attrs({
                    type: 'button',
                    'aria-haspopup': 'listbox',
                    'aria-expanded': open('val', rule.uid) ? 'true' : 'false',
                  })
                  .class(
                    segment(styles.segmentJoin, info.empty && styles.segmentMuted, web.control),
                  )
                  .on('click', Message.Toggled({ kind: 'val', uid: rule.uid }))
                  .children(info.tone === undefined ? null : toneDot(h, info.tone), info.summary)
              : null,
            h.button
              .attrs({
                type: 'button',
                'aria-label': fillLabel(h.props.labels.fieldOptions, { field: field.label }),
                'aria-haspopup': 'listbox',
                'aria-expanded': open('menu', rule.uid) ? 'true' : 'false',
              })
              .class(
                segment(styles.segmentJoin, styles.segmentLast, styles.moreButton, web.control),
              )
              .on('click', Message.Toggled({ kind: 'menu', uid: rule.uid }))
              .children(Icon(h, { icon: EllipsisVertical, size: 16 })),
          ),
          panel('op', rule.uid),
          panel('val', rule.uid),
          panel('menu', rule.uid),
        );
    };

    return h.div.class(css(styles.filters), className).children(
      h.div
        .attrs({ role: 'toolbar', 'aria-label': label, 'aria-orientation': 'horizontal' })
        .class(css(styles.toolbar))
        .children(
          model.rules.map(chip),
          h.div.class(css(web.anchor)).children(
            h.button
              .attrs({
                type: 'button',
                'aria-label': h.props.labels.addFilter,
                'aria-haspopup': 'listbox',
                'aria-expanded': open('add', 0) ? 'true' : 'false',
              })
              .class(css(styles.addButton, web.control))
              .on('click', Message.Toggled({ kind: 'add', uid: 0 }))
              .children(Icon(h, { icon: ListFilterPlus, size: 16 })),
            panel('add', 0),
          ),
          model.rules.length > 0
            ? h.button
                .key('clear')
                .attr('type', 'button')
                .class(css(styles.addButton, web.control))
                .on('click', Message.Cleared())
                .children(clearLabel)
            : null,
        ),
      h.div
        .attrs({ role: 'status', 'aria-live': 'polite' })
        .class(css(a11y.hidden))
        .children(model.status),
    );
  },
});

/**
 * A row of filter chips. A chip reads "Field operator value ⋮": the operator
 * and the value each open a picker, and the menu duplicates, negates or
 * removes it. The add button lists the fields, Clear drops every chip, and
 * every picker is a list of buttons that Tab, Enter and Escape drive.
 */
export function FilterBuilder<M>(h: Html.H<M>, options: FilterBuilderOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: filterBuilderProps(options),
    onEmit: filterBuilderEmit(options),
  });
}
