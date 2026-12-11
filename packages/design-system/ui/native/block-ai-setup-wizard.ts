import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { STEPS, WIZARD } from '@repo/design-system/ui/block-ai-setup-wizard-data';
import type { BlockAiSetupWizardOptions } from '@repo/design-system/ui/block-ai-setup-wizard-options';
import {
  WizardMessage as Message,
  ruleFill,
  stepKind,
  wizardSpec,
  wizardState,
  wizardView,
} from '@repo/design-system/ui/block-ai-setup-wizard-state';
import type { WizardModel } from '@repo/design-system/ui/block-ai-setup-wizard-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { textButton } from '@repo/design-system/ui/native/internal/agent-kit';
import {
  stepOne,
  stepThree,
  stepTwo,
} from '@repo/design-system/ui/native/internal/block-ai-setup-wizard-steps';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { agentKit } from '@repo/design-system/ui/native/styles/agent-kit';
import { blockAiSetupWizard as blockAiSetupWizardStyles } from '@repo/design-system/ui/native/styles/block-ai-setup-wizard';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, Sparkles } from 'lucide';

type H = ThemedH<typeof Message.Type>;

const textOf = (s: { readonly view: object; readonly text: object }) => ({ ...s.view, ...s.text });

const markFills = {
  current: { backgroundColor: nativeColor(WIZARD.blue) },
  done: { backgroundColor: nativeColor(WIZARD.blueWash) },
  todo: {},
} as const;

const stepMark = (h: H, i: number, step: number) => {
  const s = blockAiSetupWizardStyles(h.reads.theme);
  const kind = stepKind(i, step);
  const done = kind === 'done';
  const current = kind === 'current';
  return h.view
    .prop('accessibilityElementsHidden', true)
    .style({ ...s.mark.view, ...markFills[kind] })
    .children(
      done
        ? icon(h, { icon: Check, size: 12, color: nativeColor(WIZARD.blueInk) })
        : h.text
            .style({
              ...s.mark.text,
              ...(current ? { color: h.reads.theme.bg } : {}),
            })
            .children(String(i + 1)),
    );
};

const stepper = (h: H, step: number) => {
  const s = blockAiSetupWizardStyles(h.reads.theme);
  return h.view
    .prop('accessibilityLabel', 'Setup steps')
    .style({ ...s.steps.view, flexDirection: 'row' })
    .children(
      STEPS.map((label, i) =>
        h.view
          .key(`step-${i}`)
          .style({ ...s.step.view, flex: 1 })
          .children(
            h.view
              .prop('accessibilityElementsHidden', true)
              .style(s.track.view)
              .children(
                h.view.style({
                  ...s.fill.view,
                  backgroundColor: nativeColor(WIZARD.blue),
                  width: `${ruleFill(i, step)}%`,
                }),
              ),
            Pressable(h, { onPress: Message.Go({ step: i <= step ? i : step }) })
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', `Step ${i + 1}: ${label}`)
              .prop('accessibilityState', { selected: i === step, disabled: i > step })
              .style(s.stepButton.view)
              .children(
                stepMark(h, i, step),
                h.text
                  .style({
                    ...s.stepButton.text,
                    flexShrink: 1,
                    ...(i === step ? s.stepButtonNow.text : {}),
                  })
                  .children(label),
              ),
          ),
      ),
    );
};

const header = (h: H, model: WizardModel) => {
  const s = blockAiSetupWizardStyles(h.reads.theme);
  return h.view.style(s.head.view).children(
    h.view.style(s.headRow.view).children(
      h.view.style({ ...s.who.view, flexShrink: 1 }).children(
        h.view
          .prop('accessibilityElementsHidden', true)
          .style({ ...s.tile.view, backgroundColor: nativeColor(WIZARD.assistantWash) })
          .children(icon(h, { icon: Sparkles, size: 14, color: nativeColor(WIZARD.assistantInk) })),
        h.view
          .style({ flexShrink: 1 })
          .children(
            h.text
              .prop('accessibilityRole', 'header')
              .style(textOf(s.title))
              .children('Front desk assistant'),
            h.text
              .style(textOf(s.subtitle))
              .children('Answers patient questions for Harbour Street'),
          ),
      ),
      h.view
        .style({
          ...s.badge.view,
          ...(model.published ? { backgroundColor: nativeColor(WIZARD.liveWash) } : {}),
        })
        .children(
          h.text
            .style({
              ...s.badge.text,
              ...(model.published ? { color: nativeColor(WIZARD.liveInk) } : {}),
            })
            .children(model.published ? 'Live' : 'Draft'),
        ),
    ),
    stepper(h, model.step),
    h.view.style(s.headGap.view),
  );
};

const footer = (h: H, model: WizardModel, text: string) => {
  const s = blockAiSetupWizardStyles(h.reads.theme);
  return h.view.style(s.foot.view).children(
    h.text
      .prop('accessibilityLiveRegion', 'polite')
      .style({ ...textOf(s.status), flexShrink: 1 })
      .children(text),
    h.view.style(s.actions.view).children(
      textButton(h, {
        label: 'Back',
        variant: 'outline',
        disabled: model.step === 0,
        onPress: Message.Go({ step: model.step - 1 }),
      }).key('back'),
      model.step < STEPS.length - 1
        ? textButton(h, {
            label: 'Continue',
            variant: 'primary',
            onPress: Message.Go({ step: model.step + 1 }),
          }).key('forward')
        : textButton(h, {
            label: model.published ? 'Published' : 'Publish',
            variant: 'primary',
            disabled: model.published,
            onPress: Message.Published(),
          }).key('forward'),
    ),
  );
};

const stepBody = (h: H, model: WizardModel, v: ReturnType<typeof wizardView>) => {
  if (model.step === 0) {
    return stepOne(h, model);
  }
  return model.step === 1 ? stepTwo(h, model) : stepThree(h, model, v);
};

const Control = Native.component({ ...wizardSpec, reads: nativeThemeReads }).make({
  ...wizardState,
  view: (h, model) => {
    const s = blockAiSetupWizardStyles(h.reads.theme);
    const kit = agentKit(h.reads.theme);
    const v = wizardView(model);
    return h.view
      .prop('accessibilityLabel', 'Assistant setup')
      .style(kit.surface.view)
      .children(
        header(h, model),
        h.scroll
          .prop('nestedScrollEnabled', true)
          .style(s.panel.view)
          .children(stepBody(h, model, v)),
        footer(h, model, v.footer),
      );
  },
});

/**
 * Assistant setup: connect sources, choose how the assistant behaves, and test
 * it with a patient question before publishing. A sync and a test answer are
 * both canned and arrive on their own beat; the send button turns into Stop
 * while an answer is being written. The model cards stack on a phone, and each
 * card, tone and step is a press target with its own spoken label.
 */
export function blockAiSetupWizard<M>(h: ThemedH<M>, options: BlockAiSetupWizardOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.className === undefined ? {} : { className: options.className }),
      ...(options.wordMs === undefined ? {} : { wordMs: options.wordMs }),
      ...(options.syncMs === undefined ? {} : { syncMs: options.syncMs }),
      reducedMotion: options.reducedMotion ?? h.reads.theme.reducedMotion,
    },
  });
}
