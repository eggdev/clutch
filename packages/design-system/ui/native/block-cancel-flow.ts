import * as Native from '@effect/ui-native/Native';
import { reasonOf } from '@repo/design-system/ui/block-cancel-flow-data';
import { defaultCancelHoldMs } from '@repo/design-system/ui/block-cancel-flow-options';
import type { BlockCancelFlowOptions } from '@repo/design-system/ui/block-cancel-flow-options';
import { cancelSpec, cancelState } from '@repo/design-system/ui/block-cancel-flow-state';
import { card } from '@repo/design-system/ui/native/card';
import {
  cancelStyles,
  confirmStep,
  footer,
  offerStep,
  reasonStep,
  stepHeader,
} from '@repo/design-system/ui/native/internal/block-cancel-flow-parts';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const Control = Native.component({ ...cancelSpec, reads: nativeThemeReads }).make({
  ...cancelState,
  view: (h, model) => {
    const st = cancelStyles(h.reads.theme);
    const reason = reasonOf(model.reason);
    let step;
    if (model.step === 0) {
      step = reasonStep(h, model);
    } else if (model.step === 1 && reason !== undefined) {
      step = offerStep(h, reason, model);
    } else {
      step = confirmStep(h, model);
    }
    return card(h)
      .prop('accessibilityLabel', 'Cancel your plan')
      .children(
        h.view
          .style(st.header.view)
          .children(
            h.text
              .prop('accessibilityRole', 'header')
              .style(st.title.text)
              .children('Cancel your plan'),
            h.text
              .style(st.subtitle.text)
              .children('Clinic plan, 6 seats, $89 a month, renews Dec 1, 2026'),
          ),
        h.view
          .style(st.body.view)
          .children(
            stepHeader(h, model),
            step,
            footer(h, model, h.props.holdMs ?? defaultCancelHoldMs),
          ),
      );
  },
});

/**
 * Cancel a plan: give a reason, weigh an option that answers it, and cancel
 * with a press-and-hold once you are sure. Three steps, each reachable with
 * Back, and a closing state that can be undone. The hold is one Effect sleep
 * that ends when the touch does.
 */
export function blockCancelFlow<M>(h: ThemedH<M>, options: BlockCancelFlowOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.holdMs === undefined ? {} : { holdMs: options.holdMs }),
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
}
