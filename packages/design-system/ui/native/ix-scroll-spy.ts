import { LayoutAnimation, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { IxScrollSpyOptions } from '@repo/design-system/ui/ix-scroll-spy-options';
import {
  currentIxScrollSpyActiveId,
  findIxScrollSpyLabel,
  ixScrollSpyEvents,
  ixScrollSpyMessage,
  ixScrollSpySpec,
} from '@repo/design-system/ui/ix-scroll-spy-state';
import { ixScrollSpy } from '@repo/design-system/ui/native/styles/ix-scroll-spy';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const IxScrollSpyControl = Native.component({
  ...ixScrollSpySpec,
  reads: nativeThemeReads,
}).make({
  init: ($) => ({
    activeId: $.props.activeId ?? $.props.sections[0]?.id ?? '',
    announce: '',
    seq: 0,
  }),
  update: {
    Started: ($) => {
      const activeId = currentIxScrollSpyActiveId($.props, $.model);
      return activeId === '' ? $.model : $.emit(ixScrollSpyEvents.Changed({ id: activeId }));
    },
    Selected: ($, { id }) => {
      const current = currentIxScrollSpyActiveId($.props, $.model);
      if (id === current) {
        return $.model;
      }
      const label = findIxScrollSpyLabel($.props.sections, id);
      const next =
        $.props.activeId === undefined
          ? $.evolve({ activeId: id, announce: label, seq: (n: number) => n + 1 })
          : $.evolve({ announce: label, seq: (n: number) => n + 1 });
      const step = next.emit(ixScrollSpyEvents.Changed({ id }));
      return $.reads.theme.reducedMotion ? step : step.viewTransition([LayoutAnimation.spring]);
    },
    Active: ($, { id }) => {
      const current = currentIxScrollSpyActiveId($.props, $.model);
      if (id === current) {
        return $.model;
      }
      const label = findIxScrollSpyLabel($.props.sections, id);
      const next =
        $.props.activeId === undefined
          ? $.evolve({ activeId: id, announce: label, seq: (n: number) => n + 1 })
          : $.evolve({ announce: label, seq: (n: number) => n + 1 });
      const step = next.emit(ixScrollSpyEvents.Changed({ id }));
      return $.reads.theme.reducedMotion ? step : step.viewTransition([LayoutAnimation.spring]);
    },
    Announced: ($, { token }) => {
      if (token !== String($.model.seq)) {
        return $.model;
      }
      const activeId = currentIxScrollSpyActiveId($.props, $.model);
      return $.evolve({ announce: findIxScrollSpyLabel($.props.sections, activeId) });
    },
  },
  parts: (p, model) => {
    const activeId = currentIxScrollSpyActiveId(p.props, model);
    return {
      activeId,
      announce: model.announce,
      item: p.part('view', (view, id: string, label: string, selected: boolean) =>
        Pressable({ view }, { onPress: ixScrollSpyMessage.Selected({ id }) })
          .prop('accessible', true)
          .prop('accessibilityRole', 'tab')
          .prop('accessibilityLabel', label)
          .prop('accessibilityState', { selected }),
      ),
    };
  },
});

export function IxScrollSpy<M>(h: ThemedH<M>, options: IxScrollSpyOptions<M>) {
  const styles = ixScrollSpy(h.reads.theme);
  const label = options.label ?? 'On this page';

  return IxScrollSpyControl(h, {
    key: options.key,
    props: {
      sections: options.sections.map((section) => ({ id: section.id, label: section.label })),
      ...(options.activeId === undefined ? {} : { activeId: options.activeId }),
      offset: options.offset ?? 96,
      rootId: options.rootId ?? '',
      label,
    },
    onEmit: {
      Changed: ({ id }) => options.onChange?.(id),
    },
    view: (parts) =>
      h.view
        .prop('accessibilityLabel', label)
        .style(styles.nav.view)
        .children(
          h.view.style(styles.track.view).children(
            h.scroll.horizontal().children(
              h.view.style(styles.list.view).children(
                ...options.sections.map((section) => {
                  const active = section.id === parts.activeId;
                  return h.view
                    .key(section.id)
                    .style(styles.item.view)
                    .children(
                      active
                        ? h.view
                            .key('thumb')
                            .prop('accessibilityElementsHidden', true)
                            .style(styles.thumb.view)
                        : null,
                      parts
                        .item(h.view.key('link'), section.id, section.label, active)
                        .style(styles.link.view)
                        .children(
                          h.text
                            .style(active ? styles.labelActive.text : styles.label.text)
                            .children(section.label),
                        ),
                    );
                }),
              ),
            ),
          ),
          parts.announce === ''
            ? null
            : h.text
                .prop('accessibilityLiveRegion', 'polite')
                .style({ opacity: 0, height: 0 })
                .children(parts.announce),
        ),
  });
}
