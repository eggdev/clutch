import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { STEPS, SUMMARY_TOKENS } from '@repo/design-system/ui/block-call-insights-data';
import { defaultCallBeatMs } from '@repo/design-system/ui/block-call-insights-options';
import type { BlockCallInsightsOptions } from '@repo/design-system/ui/block-call-insights-options';
import {
  CallMessage as Message,
  callSpec,
  callState,
} from '@repo/design-system/ui/block-call-insights-state';
import type { CallModel } from '@repo/design-system/ui/block-call-insights-state';
import { Icon } from '@repo/design-system/ui/native/icon';
import { Caret, IconButton, StopGlyph } from '@repo/design-system/ui/native/internal/agent-kit';
import {
  callStyles,
  header,
  moments,
  quoteCard,
  talk,
  timeline,
} from '@repo/design-system/ui/native/internal/block-call-insights-parts';
import { agentKit } from '@repo/design-system/ui/native/styles/agent-kit';
import { checks } from '@repo/design-system/ui/native/styles/checkbox';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { RotateCcw, Sparkles } from 'lucide';

type H = ThemedH<typeof Message.Type>;

const summary = (h: H, model: CallModel) => {
  const { theme } = h.reads;
  const st = callStyles(theme);
  const { writing } = model;
  const text = SUMMARY_TOKENS.slice(0, model.written).join('');
  const regenerate = writing
    ? IconButton(h, {
        label: 'Stop writing the summary',
        variant: 'ghost',
        px: 6,
        onPress: Message.Stopped(),
      })
        .key('regen')
        .children(StopGlyph(h, theme.fgMuted, 10))
    : IconButton(h, {
        label: 'Write the summary again',
        variant: 'ghost',
        px: 6,
        onPress: Message.Regenerate(),
      })
        .key('regen')
        .children(Icon(h, { icon: RotateCcw, size: 14, color: theme.fgMuted }));
  return h.view.style(st.column.view).children(
    h.view
      .style(st.label.view)
      .children(
        Icon(h, { icon: Sparkles, size: 14, color: theme.accent }),
        h.text.style(st.label.text).children('Summary'),
        regenerate,
      ),
    h.text
      .prop('accessibilityLiveRegion', 'polite')
      .style(st.summary.text)
      .children(text, writing ? Caret(h) : ''),
  );
};

const steps = (h: H, model: CallModel) => {
  const { theme } = h.reads;
  const st = callStyles(theme);
  const box = checks(theme);
  return h.view.style(st.column.view).children(
    h.view.style(st.label.view).children(h.text.style(st.label.text).children('Next steps')),
    h.view.style(st.steps.view).children(
      STEPS.map((s, i) => {
        const checked = model.done[i] === true;
        return Pressable(h, { onPress: Message.Toggle({ index: i }), props: { hitSlop: 6 } })
          .key(`step-${i}`)
          .prop('accessible', true)
          .prop('accessibilityRole', 'checkbox')
          .prop('accessibilityLabel', `${s.text}, ${s.owner}`)
          .prop('accessibilityState', { checked })
          .style(st.step.view)
          .children(
            h.view
              .style({
                ...box.base.view,
                ...box.box.view,
                ...(checked && box.on.view),
                ...st.stepBox.view,
              })
              .children(
                checked
                  ? Icon(h, {
                      size: 16,
                      strokeWidth: 24 / 7,
                      icon: [['path', { d: 'M3.43 10.29l6.86 6.86 10.29-10.29' }]],
                      color: theme.onAccent,
                    })
                  : null,
              ),
            h.view
              .style(st.stepText.view)
              .children(
                h.text
                  .style({ ...st.stepName.text, ...(checked && st.stepDone.text) })
                  .children(s.text),
                h.text.style(st.owner.text).children(s.owner),
              ),
          );
      }),
    ),
  );
};

const Control = Native.component({ ...callSpec, reads: nativeThemeReads }).make({
  ...callState,
  view: (h, model) => {
    const kit = agentKit(h.reads.theme);
    const st = callStyles(h.reads.theme);
    return h.view
      .prop('accessibilityLabel', 'Call insights')
      .style(kit.surface.view)
      .children(
        header(h, model),
        h.view
          .style(st.body.view)
          .children(
            talk(h),
            moments(h),
            timeline(h, model),
            quoteCard(h, model),
            h.view.style(st.columns.view).children(summary(h, model), steps(h, model)),
          ),
      );
  },
});

/**
 * Step through the flagged moments of a sales call, play each quote, and tick
 * off next steps to lower the deal risk. Playback is simulated: Effect sleeps
 * advance the position a tenth of a second at a time, and Pause ends them. The
 * summary is canned text that is written a word at a time when it is
 * regenerated, and Stop ends that too.
 */
export function BlockCallInsights<M>(h: ThemedH<M>, options: BlockCallInsightsOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      beatMs: options.beatMs ?? defaultCallBeatMs,
      ...(options.writeMs === undefined ? {} : { writeMs: options.writeMs }),
      reducedMotion: options.reducedMotion ?? h.reads.theme.reducedMotion ?? false,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
}
