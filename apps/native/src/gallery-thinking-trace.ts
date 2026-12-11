import * as Native from '@effect/ui-native/Native';
import { button } from '@repo/design-system/ui/native/button';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import {
  thinkingStep,
  thinkingSteps,
  thinkingStepSources,
} from '@repo/design-system/ui/native/thinking-steps';
import { thinkingTrace, thinkingTraceItem } from '@repo/design-system/ui/native/thinking-trace';
import {
  stepStatus,
  ThinkingStepsDemoMessage,
  thinkingStepsDemoSpec,
  thinkingStepsDemoState,
} from '@repo/design-system/ui/thinking-steps-state';

const StepsDemo = Native.component({ ...thinkingStepsDemoSpec, reads: nativeThemeReads }).make({
  ...thinkingStepsDemoState,
  view: (h, { current }) =>
    h.view.style({ flexDirection: 'column', gap: 24 }).children(
      thinkingSteps(h).children(
        thinkingStep(h, {
          key: 'spec',
          status: stepStatus(0, current),
          title: 'Reading project spec',
          description: 'Found 12 files in 3 folders',
        }),
        thinkingStep(h, {
          key: 'generate',
          status: stepStatus(1, current),
          title: 'Generating component',
          description: h.view.children(
            h.text.children('Drafting the layout from the spec'),
            thinkingStepSources(h, {
              children: ['spec.md', 'tokens.css', 'button.tsx'],
            }),
          ),
        }),
        thinkingStep(h, {
          key: 'save',
          status: stepStatus(2, current),
          title: 'Saving result',
          description: 'Writing to the project',
          showConnector: false,
        }),
      ),
      h.view.style({ flexDirection: 'row', gap: 8 }).children(
        button(h, {
          variant: 'outline',
          size: 'sm',
          label: 'Advance',
          onPress: ThinkingStepsDemoMessage.Advanced(),
        }).key('advance'),
        button(h, {
          variant: 'outline',
          size: 'sm',
          label: 'Reset',
          onPress: ThinkingStepsDemoMessage.Reset(),
        }).key('reset'),
      ),
    ),
});

export function galleryThinkingTrace<M>(h: ThemedH<M>) {
  return {
    'thinking-steps': () => StepsDemo(h, { key: 'gallery-thinking-steps' }),
    'thinking-trace': () =>
      h.view
        .style({ flexDirection: 'column', gap: 24 })
        .children(
          thinkingTrace(h, { key: 'steps', variant: 'Steps' }),
          thinkingTrace(h, { key: 'reasoning', variant: 'Reasoning' }),
          thinkingTrace(h, { key: 'search', variant: 'Search' }),
          thinkingTrace(h, { key: 'coding', variant: 'Coding' }),
          thinkingTraceItem(h, { title: 'Checked the cone inventory', children: '3 SKUs' }).key(
            'item',
          ),
        ),
  };
}
