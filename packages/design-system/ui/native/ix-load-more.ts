import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type {
  IxLoadMoreOptions,
  IxLoadMoreStatus,
} from '@repo/design-system/ui/ix-load-more-options';
import {
  ixLoadMoreEvents,
  ixLoadMoreMessage,
  ixLoadMoreSpec,
  resolveIxLoadMoreLabel,
} from '@repo/design-system/ui/ix-load-more-state';
import { Icon } from '@repo/design-system/ui/native/icon';
import { ixLoadMore } from '@repo/design-system/ui/native/styles/ix-load-more';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, ChevronDown, LoaderCircle, RotateCcw } from 'lucide';

const IxLoadMoreControl = Native.component(ixLoadMoreSpec).make({
  init: () => null,
  update: {
    Pressed: ($) =>
      $.props.status === 'idle' || $.props.status === 'error'
        ? $.emit(ixLoadMoreEvents.LoadRequested({ manual: true }))
        : $.model,
    SentinelEntered: ($) =>
      $.props.auto && $.props.status === 'idle'
        ? $.emit(ixLoadMoreEvents.LoadRequested({ manual: false }))
        : $.model,
    SentinelLeft: ($) => $.emit(ixLoadMoreEvents.SentinelLeft()),
  },
  parts: (p) => ({
    status: p.props.status,
    trigger: p.part('view', (view, label: string) =>
      Pressable({ view }, { onPress: ixLoadMoreMessage.Pressed() })
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', label)
        .prop('accessibilityState', { busy: false }),
    ),
  }),
});

function statusColor(status: IxLoadMoreStatus, theme: ThemedH<unknown>['reads']['theme']): string {
  switch (status) {
    case 'idle': {
      return theme.fg;
    }
    case 'loading': {
      return theme.fgMuted;
    }
    case 'error': {
      return theme.errorFg;
    }
    case 'end': {
      return theme.fgMuted;
    }
  }
}

function statusIcon<M>(h: ThemedH<M>, status: IxLoadMoreStatus, color: string) {
  switch (status) {
    case 'idle': {
      return Icon(h, { icon: ChevronDown, size: 14, color });
    }
    case 'loading': {
      return Icon(h, { icon: LoaderCircle, size: 14, color });
    }
    case 'error': {
      return Icon(h, { icon: RotateCcw, size: 14, color });
    }
    case 'end': {
      return Icon(h, { icon: Check, size: 14, color });
    }
  }
}

export function IxLoadMore<M>(h: ThemedH<M>, options: IxLoadMoreOptions<M>) {
  const styles = ixLoadMore(h.reads.theme);
  const auto = options.auto ?? true;
  const label = resolveIxLoadMoreLabel(options.status, options.labels);
  const interactive = options.status === 'idle' || options.status === 'error';
  const color = statusColor(options.status, h.reads.theme);

  return IxLoadMoreControl(h, {
    key: options.key,
    props: {
      status: options.status,
      auto,
      rootId: options.rootId ?? '',
      rootMargin: options.rootMargin ?? '600px 0px',
    },
    onEmit: {
      LoadRequested: ({ manual }) => options.onLoad(manual),
      SentinelLeft: () => options.onSentinelLeave?.(),
    },
    view: (parts) =>
      h.view.style(styles.root.view).children(
        interactive
          ? parts
              .trigger(h.view, label)
              .style(styles.control.view)
              .children(
                h.view.style(styles.icon.view).children(statusIcon(h, parts.status, color)),
                h.text.style({ ...styles.label.text, color }).children(label),
              )
          : h.view
              .prop('accessible', true)
              .prop('accessibilityRole', parts.status === 'loading' ? 'progressbar' : 'text')
              .prop('accessibilityLabel', label)
              .prop('accessibilityState', { busy: parts.status === 'loading' })
              .style({ ...styles.control.view, ...styles.controlStatus.view })
              .children(
                h.view.style(styles.icon.view).children(statusIcon(h, parts.status, color)),
                h.text.style({ ...styles.label.text, color }).children(label),
              ),
      ),
  });
}
