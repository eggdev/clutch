import { STEPS, SUMMARY_TOKENS } from '@repo/design-system/ui/block-call-insights-data';
import { defaultCallBeatMs } from '@repo/design-system/ui/block-call-insights-options';
import type { BlockCallInsightsOptions } from '@repo/design-system/ui/block-call-insights-options';
import {
  CallMessage as Message,
  callSpec,
  callState,
  callView,
} from '@repo/design-system/ui/block-call-insights-state';
import type { CallModel } from '@repo/design-system/ui/block-call-insights-state';
import { agentKit as kit } from '@repo/design-system/ui/styles/agent-kit';
import { blockCallInsights as styles } from '@repo/design-system/ui/styles/block-call-insights';
import { Checkbox } from '@repo/design-system/ui/web/checkbox';
import { Icon } from '@repo/design-system/ui/web/icon';
import { Caret, StopGlyph, agentButton, css } from '@repo/design-system/ui/web/internal/agent-kit';
import { agentKitWeb as kitWeb } from '@repo/design-system/ui/web/internal/agent-kit.stylex';
import {
  header,
  moments,
  quoteCard,
  talk,
  timeline,
} from '@repo/design-system/ui/web/internal/block-call-insights-parts';
import { blockCallInsightsWeb as web } from '@repo/design-system/ui/web/internal/block-call-insights.stylex';
import { Html } from 'effect/ui/html';
import { RotateCcw, Sparkles } from 'lucide';

type H = Html.H<typeof Message.Type>;

const summary = (h: H, model: CallModel) => {
  const { writing } = model;
  const text = SUMMARY_TOKENS.slice(0, model.written).join('');
  const regenerate = writing
    ? agentButton(h, { variant: 'ghost', height: 6, square: true })
        .key('regen')
        .attr('aria-label', 'Stop writing the summary')
        .on('click', Message.Stopped())
        .children(StopGlyph(h, 10))
    : agentButton(h, { variant: 'ghost', height: 6, square: true })
        .key('regen')
        .attr('aria-label', 'Write the summary again')
        .on('click', Message.Regenerate())
        .children(Icon(h, { icon: RotateCcw, size: 14 }));
  return h.div.class(css(styles.column, web.column)).children(
    h.div.class(css(styles.label)).children(
      Icon(h, {
        icon: Sparkles,
        size: 14,
        color: 'var(--accent)',
        className: css(kitWeb.noShrink, writing && model.written === 0 && kitWeb.pulse),
      }),
      'Summary',
      regenerate,
    ),
    h.p
      .attr('aria-live', 'polite')
      .class(css(styles.summary))
      .children(text, writing ? Caret(h) : ''),
  );
};

const steps = (h: H, model: CallModel) =>
  h.div.class(css(styles.column, web.column)).children(
    h.p.class(css(styles.label)).children('Next steps'),
    h.ul.class(css(styles.steps, web.list)).children(
      STEPS.map((s, i) => {
        const checked = model.done[i] === true;
        return h.li
          .key(`step-${i}`)
          .class(css(styles.step))
          .children(
            Checkbox(h, {
              key: `step-${i}`,
              id: `call-step-${i}`,
              checked,
              className: css(styles.stepBox),
              onCheckedChange: () => Message.Toggle({ index: i }),
            }),
            h.label
              .attr('for', `call-step-${i}`)
              .class(css(styles.stepText, web.stepLabel))
              .children(
                h.span
                  .class(css(styles.stepName, web.stepName, web.block, checked && styles.stepDone))
                  .children(s.text),
                h.span.class(css(styles.owner, web.block)).children(s.owner),
              ),
          );
      }),
    ),
  );

const Control = Html.component(callSpec).make({
  ...callState,
  view: (h, model) => {
    const escape = ({ key }: { readonly key: string }) =>
      key === 'Escape' && callView(model).going ? Message.Stopped() : undefined;
    return h.section
      .attr('aria-label', 'Call insights')
      .class(css(kit.surface), h.props.className)
      .on('keydown', escape, { preventDefault: false })
      .children(
        header(h, model),
        h.div
          .class(css(styles.body))
          .children(
            talk(h),
            moments(h),
            timeline(h, model),
            quoteCard(h, model),
            h.div.class(css(styles.columns)).children(summary(h, model), steps(h, model)),
          ),
      );
  },
});

/**
 * Step through the flagged moments of a sales call, play each quote, and tick
 * off next steps to lower the deal risk. Playback is simulated: Effect sleeps
 * advance the position a tenth of a second at a time, and Pause or Escape ends
 * them. The summary is canned text that is written a word at a time when it is
 * regenerated, and Stop ends that too.
 */
export function BlockCallInsights<M>(h: Html.H<M>, options: BlockCallInsightsOptions = {}) {
  const reducedMotion =
    options.reducedMotion ??
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      beatMs: options.beatMs ?? defaultCallBeatMs,
      ...(options.writeMs === undefined ? {} : { writeMs: options.writeMs }),
      reducedMotion,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
}
