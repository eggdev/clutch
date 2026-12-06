import {
  thinkingStepsDemoSpec,
  thinkingStepsDemoState,
  ThinkingStepsDemoMessage,
  stepStatus,
} from '@repo/design-system/ui/thinking-steps-state';
import { color, space } from '@repo/design-system/ui/tokens.stylex';
import { Button } from '@repo/design-system/ui/web/button';
import {
  ThinkingStep,
  ThinkingSteps,
  ThinkingStepSources,
} from '@repo/design-system/ui/web/thinking-steps';
import { ThinkingTrace, ThinkingTraceItem } from '@repo/design-system/ui/web/thinking-trace';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const layout = stylex.create({
  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[6],
    width: 'calc(var(--spacing) * 95)',
    maxWidth: '100%',
  },
  actions: { display: 'flex', flexDirection: 'row', gap: space[2], color: color.fg },
});

const StepsDemo = Html.component(thinkingStepsDemoSpec).make({
  ...thinkingStepsDemoState,
  view: (h, { current }) =>
    h.div.class(stylex.props(layout.column).className).children(
      ThinkingSteps(h).children(
        ThinkingStep(h, {
          key: 'spec',
          status: stepStatus(0, current),
          title: 'Reading project spec',
          description: 'Found 12 files in 3 folders',
        }),
        ThinkingStep(h, {
          key: 'generate',
          status: stepStatus(1, current),
          title: 'Generating component',
          description: [
            'Drafting the layout from the spec',
            ThinkingStepSources(h, {
              children: [
                h.span.children('spec.md'),
                h.span.children('tokens.css'),
                h.span.children('button.tsx'),
              ],
            }),
          ],
        }),
        ThinkingStep(h, {
          key: 'save',
          status: stepStatus(2, current),
          title: 'Saving result',
          description: 'Writing to the project',
          showConnector: false,
        }),
      ),
      h.div.class(stylex.props(layout.actions).className).children(
        Button(h, {
          variant: 'outline',
          size: 'sm',
          label: 'Advance',
          onPress: ThinkingStepsDemoMessage.Advanced(),
        }).key('advance'),
        Button(h, {
          variant: 'outline',
          size: 'sm',
          label: 'Reset',
          onPress: ThinkingStepsDemoMessage.Reset(),
        }).key('reset'),
      ),
    ),
});

export function galleryThinkingTrace<M>(h: Html.H<M>) {
  return {
    'thinking-steps': () => StepsDemo(h, { key: 'gallery-thinking-steps' }),
    'thinking-trace': () =>
      h.div
        .class(stylex.props(layout.column).className)
        .children(
          ThinkingTrace(h, { key: 'steps', variant: 'Steps' }),
          ThinkingTrace(h, { key: 'reasoning', variant: 'Reasoning' }),
          ThinkingTrace(h, { key: 'search', variant: 'Search' }),
          ThinkingTrace(h, { key: 'coding', variant: 'Coding' }),
          ThinkingTraceItem(h, { title: 'Checked the cone inventory', children: '3 SKUs' }).key(
            'item',
          ),
        ),
  };
}
