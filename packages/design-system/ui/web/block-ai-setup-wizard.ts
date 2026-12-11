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
import { blockAiSetupWizard as styles } from '@repo/design-system/ui/styles/block-ai-setup-wizard';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { icon } from '@repo/design-system/ui/web/icon';
import { agentButton, css } from '@repo/design-system/ui/web/internal/agent-kit';
import {
  stepOne,
  stepThree,
  stepTwo,
} from '@repo/design-system/ui/web/internal/block-ai-setup-wizard-steps';
import { blockAiSetupWizardWeb as web } from '@repo/design-system/ui/web/internal/block-ai-setup-wizard.stylex';
import { Html } from 'effect/ui/html';
import { Check, Sparkles } from 'lucide';

type H = Html.H<typeof Message.Type>;

const markColors = {
  current: { backgroundColor: WIZARD.blue, color: 'var(--bg)' },
  done: { backgroundColor: WIZARD.blueWash, color: WIZARD.blueInk },
  todo: {},
} as const;

const stepMark = (h: H, i: number, step: number) => {
  const kind = stepKind(i, step);
  return h.span
    .attr('aria-hidden', 'true')
    .class(css(styles.mark))
    .style(markColors[kind])
    .children(kind === 'done' ? icon(h, { icon: Check, size: 12 }) : String(i + 1));
};

const stepper = (h: H, step: number) =>
  h.ol
    .attr('aria-label', 'Setup steps')
    .class(css(styles.steps))
    .children(
      ...STEPS.map((label, i) =>
        h.li
          .key(`step-${i}`)
          .class(css(styles.step))
          .children(
            h.div
              .attr('aria-hidden', 'true')
              .class(css(styles.track))
              .children(
                h.div.class(css(styles.fill, web.grow)).style({
                  backgroundColor: WIZARD.blue,
                  width: `${ruleFill(i, step)}%`,
                }),
              ),
            h.button
              .attr('type', 'button')
              .attr('aria-current', i === step ? 'step' : undefined)
              .attr('aria-disabled', i > step ? 'true' : undefined)
              .class(
                css(
                  styles.stepButton,
                  web.stepButton,
                  i === step && styles.stepButtonNow,
                  i < step && web.stepDone,
                  i > step && web.stepFuture,
                ),
              )
              .on('click', Message.Go({ step: i <= step ? i : step }))
              .children(stepMark(h, i, step), label),
          ),
      ),
    );

const header = (h: H, model: WizardModel) =>
  h.div.class(css(styles.head)).children(
    h.div.class(css(styles.headRow)).children(
      h.div.class(css(styles.who)).children(
        h.span
          .attr('aria-hidden', 'true')
          .class(css(styles.tile))
          .style({ backgroundColor: WIZARD.assistantWash, color: WIZARD.assistantInk })
          .children(icon(h, { icon: Sparkles, size: 14 })),
        h.div.children(
          h.h2.class(css(styles.title)).children('Front desk assistant'),
          h.p.class(css(styles.subtitle)).children('Answers patient questions for Harbour Street'),
        ),
      ),
      h.span
        .class(css(styles.badge))
        .style(model.published ? { backgroundColor: WIZARD.liveWash, color: WIZARD.liveInk } : {})
        .children(model.published ? 'Live' : 'Draft'),
    ),
    stepper(h, model.step),
    h.div.class(css(styles.headGap)),
  );

const footer = (h: H, model: WizardModel, text: string) =>
  h.div.class(css(styles.foot)).children(
    h.p.attr('role', 'status').class(css(styles.status)).children(text),
    h.div.class(css(styles.actions)).children(
      agentButton(h, {
        variant: 'outline',
        height: 9,
        pad: 4,
        extra: [model.step === 0 && styles.backOff],
      })
        .key('back')
        .attr('aria-disabled', model.step === 0 ? 'true' : undefined)
        .on('click', Message.Go({ step: model.step - 1 }))
        .children('Back'),
      model.step < STEPS.length - 1
        ? agentButton(h, { variant: 'primary', height: 9, pad: 4 })
            .key('forward')
            .on('click', Message.Go({ step: model.step + 1 }))
            .children('Continue')
        : agentButton(h, {
            variant: 'primary',
            height: 9,
            pad: 4,
            extra: [model.published && styles.forwardOff],
          })
            .key('forward')
            .attr('aria-disabled', model.published ? 'true' : undefined)
            .on('click', Message.Published())
            .children(model.published ? 'Published' : 'Publish'),
    ),
  );

const stepBody = (h: H, model: WizardModel, v: ReturnType<typeof wizardView>) => {
  if (model.step === 0) {
    return stepOne(h, model);
  }
  return model.step === 1 ? stepTwo(h, model) : stepThree(h, model, v);
};

const Control = Html.component(wizardSpec).make({
  ...wizardState,
  view: (h, model) => {
    const v = wizardView(model);
    return h.section
      .attr('aria-label', 'Assistant setup')
      .class(css(blockChrome.card), h.props.className)
      .on('keydown', ({ key }) => (key === 'Escape' && v.running ? Message.Stopped() : undefined), {
        preventDefault: false,
      })
      .children(
        header(h, model),
        h.div.class(css(styles.panel)).children(stepBody(h, model, v)),
        footer(h, model, v.footer),
      );
  },
});

/**
 * Assistant setup: connect sources, choose how the assistant behaves, and test
 * it with a patient question before publishing. A sync and a test answer are
 * both canned; each runs on its own beat that the model asks for only while it
 * has work, so Stop, Escape and the send button end an answer at once. Back
 * and the step names move between the steps, and the model cards are a radio
 * group the arrow keys walk.
 */
export function blockAiSetupWizard<M>(h: Html.H<M>, options: BlockAiSetupWizardOptions = {}) {
  const reducedMotion =
    options.reducedMotion ??
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.className === undefined ? {} : { className: options.className }),
      ...(options.wordMs === undefined ? {} : { wordMs: options.wordMs }),
      ...(options.syncMs === undefined ? {} : { syncMs: options.syncMs }),
      reducedMotion,
    },
  });
}
