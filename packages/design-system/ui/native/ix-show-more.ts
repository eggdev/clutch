import { LayoutAnimation, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { disclosureChevron } from '@repo/design-system/ui/disclosure-state';
import type { IxShowMoreOptions } from '@repo/design-system/ui/ix-show-more-options';
import {
  deriveIxShowMore,
  ixShowMoreEvents,
  ixShowMoreMessage,
  ixShowMoreSpec,
} from '@repo/design-system/ui/ix-show-more-state';
import { Icon } from '@repo/design-system/ui/native/icon';
import { ixShowMore } from '@repo/design-system/ui/native/styles/ix-show-more';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { View } from 'effect/ui';

const IxShowMoreControl = Native.component({
  ...ixShowMoreSpec,
  reads: nativeThemeReads,
}).make({
  init: ($) => ({ uncontrolled: $.props.defaultExpanded, metrics: null }),
  update: {
    Measured: ($, { line, full }) =>
      $.model.metrics !== null && $.model.metrics.line === line && $.model.metrics.full === full
        ? $.model
        : $.evolve({ metrics: { line, full } }),
    Pressed: ($) => {
      const expanded = $.props.expanded ?? $.model.uncontrolled;
      const next = !expanded;
      const step = ($.props.expanded === undefined ? $.evolve({ uncontrolled: next }) : $).emit(
        ixShowMoreEvents.ExpandedChange({ expanded: next }),
      );
      return $.reads.theme.reducedMotion ? step : step.viewTransition([LayoutAnimation.spring]);
    },
  },
  parts: (p, model) => {
    const derived = deriveIxShowMore(p.props, model);
    const regionId = p.id('region');
    return {
      ...derived,
      regionId,
      toggle: p.part('view', (view, expanded: boolean) =>
        Pressable({ view }, { onPress: ixShowMoreMessage.Pressed() })
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityState', { expanded }),
      ),
    };
  },
});

export function IxShowMore<M, R = never>(
  h: ThemedH<M>,
  options: IxShowMoreOptions<M, Exclude<View.Content<M, R>, View.Text>>,
) {
  const {
    key,
    children,
    moreLabel = 'Show more',
    lessLabel = 'Show less',
    label = 'Details',
    lines = 3,
    maxHeight = 320,
  } = options;
  const styles = ixShowMore(h.reads.theme);
  const collapsedMaxHeight = lines * styles.root.text.lineHeight;

  return IxShowMoreControl(h, {
    key,
    props: {
      lines,
      maxHeight,
      ...(options.expanded === undefined ? {} : { expanded: options.expanded }),
      defaultExpanded: options.defaultExpanded ?? false,
    },
    onEmit: {
      ExpandedChange: ({ expanded }) => options.onExpandedChange?.(expanded),
    },
    view: (parts) => {
      const { open, expandable, regionId } = parts;
      return h.view.style(styles.root.view).children(
        h.view
          .prop('nativeID', regionId)
          .prop('accessibilityLabel', label)
          .style({
            ...styles.region.view,
            maxHeight: open ? maxHeight : collapsedMaxHeight,
          })
          .children(
            h.view
              .style(styles.content.view)
              .children(
                typeof children === 'string'
                  ? h.text.style(styles.root.text).children(children)
                  : children,
              ),
          ),
        expandable
          ? h.view.style(styles.footer.view).children(
              parts
                .toggle(h.view, open)
                .prop('aria-controls', regionId)
                .style(styles.toggle.view)
                .children(
                  h.text.style(styles.toggleLabel.text).children(open ? lessLabel : moreLabel),
                  h.view
                    .style({
                      ...styles.chevron.view,
                      transform: [{ rotate: open ? '180deg' : '0deg' }],
                    })
                    .children(
                      Icon(h, {
                        icon: disclosureChevron,
                        size: 12,
                        strokeWidth: 1.75,
                        color: h.reads.theme.fgMuted,
                      }),
                    ),
                ),
            )
          : null,
      );
    },
  });
}
