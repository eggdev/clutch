import { FORM_STEPS, plural } from '@repo/design-system/ui/block-multi-step-form-data';
import type { BlockMultiStepFormOptions } from '@repo/design-system/ui/block-multi-step-form-options';
import {
  BlockMultiStepFormMessage as Message,
  blockMultiStepFormSpec,
  blockMultiStepFormState,
  blockMultiStepFormView,
} from '@repo/design-system/ui/block-multi-step-form-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { Button } from '@repo/design-system/ui/web/button';
import { Icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { renderFormStepBody } from '@repo/design-system/ui/web/internal/block-multi-step-form-steps';
import { blockMultiStepFormWeb as web } from '@repo/design-system/ui/web/internal/block-multi-step-form.stylex';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Check, LoaderCircle } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(blockMultiStepFormSpec).make({
  ...blockMultiStepFormState,
  view: (h, model) => {
    const { clinicName, step, last, summaryRows } = blockMultiStepFormView(model);
    const busy = model.creating;

    const header = h.header.class(css(web.header)).children(
      h.div.class(css(web.headerTop)).children(
        h.h2
          .attr('id', 'multi-step-form-title')
          .class(css(blockChrome.title))
          .children('Set up your clinic'),
        h.p.class(css(web.stepCounter)).children(
          'Step ',
          RollingNumber(h, {
            key: 'step-roll',
            text: String(model.created ? FORM_STEPS.length : model.index + 1),
          }),
          ` of ${FORM_STEPS.length}`,
        ),
      ),
      model.created
        ? undefined
        : h.ol
            .attr('aria-label', 'Clinic setup steps')
            .class(css(web.stepperList))
            .children(
              FORM_STEPS.map((s, i) => {
                const done = i < model.index;
                const here = i === model.index;
                const reached = i <= model.furthest;
                const isLast = i === FORM_STEPS.length - 1;
                return h.li
                  .key(s.id)
                  .class(css(web.stepperItem, isLast && web.stepperItemLast))
                  .children(
                    h.button
                      .key('step')
                      .attrs({
                        type: 'button',
                        'aria-label': `Step ${i + 1}, ${s.label}`,
                        'aria-current': here ? 'step' : undefined,
                      })
                      .disabled(!reached || busy)
                      .class(
                        css(
                          web.stepBtn,
                          blockChromeWeb.interactive,
                          blockChromeWeb.buttonReset,
                          (!reached || busy) && blockChrome.disabled,
                        ),
                      )
                      .on('click', Message.ChangedIndex({ index: i }))
                      .children(
                        h.span
                          .attr('aria-hidden', 'true')
                          .class(
                            css(
                              web.stepCircle,
                              here && web.stepCircleHere,
                              done && web.stepCircleDone,
                            ),
                          )
                          .children(
                            done
                              ? Icon(h, { icon: Check, size: 14, strokeWidth: 3 })
                              : String(i + 1),
                          ),
                        h.span
                          .class(
                            css(
                              web.stepLabel,
                              (here || done) && web.stepLabelActive,
                              here && web.stepLabelHere,
                            ),
                          )
                          .children(s.label),
                      ),
                    isLast
                      ? undefined
                      : h.span
                          .attr('aria-hidden', 'true')
                          .class(css(web.connectorTrack))
                          .children(
                            h.span
                              .class(css(web.connectorFill))
                              .style({ transform: done ? 'scaleX(1)' : 'scaleX(0)' }),
                          ),
                  );
              }),
            ),
    );

    const finished = h.div
      .key('finished')
      .attr('aria-live', 'polite')
      .class(css(web.finished))
      .children(
        h.span
          .attr('aria-hidden', 'true')
          .class(css(web.finishedBadge))
          .children(Icon(h, { icon: Check, size: 28 })),
        h.h3.class(css(web.finishedTitle)).children(`${clinicName} is ready`),
        h.p
          .class(css(web.finishedSub))
          .children(
            `${plural(model.rooms, 'room', 'rooms')} and ${plural(model.people, 'practitioner', 'practitioners')} are set up. Next, invite your team.`,
          ),
        Button(h, { variant: 'outline', onPress: Message.Restart() }).children('Start again'),
      );

    return h.section
      .attr('aria-labelledby', 'multi-step-form-title')
      .class(css(blockChrome.card, web.shell), h.props.className)
      .children(
        h.p
          .attr('aria-live', 'polite')
          .class(css(blockChromeWeb.srOnly))
          .children(
            model.created
              ? 'Clinic created'
              : `Step ${model.index + 1} of ${FORM_STEPS.length}: ${step.title}`,
          ),
        header,
        model.created
          ? finished
          : h.div
              .key('body')
              .class(css(web.body))
              .children(
                h.form
                  .attr('novalidate', '')
                  .class(css(web.form))
                  .on('submit', Message.Continue(), { preventDefault: true })
                  .children(
                    h.div
                      .class(css(web.stepHead))
                      .children(
                        h.h3.class(css(web.stepTitle)).children(step.title),
                        h.p.class(css(web.stepSub)).children(step.subtitle),
                      ),
                    renderFormStepBody(h, model, summaryRows),
                    h.div.class(css(web.footer)).children(
                      Button(h, {
                        variant: 'outline',
                        disabled: model.index === 0 || busy,
                        onPress: Message.Back(),
                      })
                        .key('back')
                        .children('Back'),
                      (() => {
                        const continueText = last ? `Create ${clinicName}` : 'Continue';
                        return Button(h, {
                          variant: 'default',
                          disabled: busy,
                          onPress: Message.Continue(),
                        })
                          .key('continue')
                          .children(
                            busy
                              ? [Icon(h, { icon: LoaderCircle, size: 16 }), 'Creating the clinic']
                              : continueText,
                          );
                      })(),
                    ),
                  ),
              ),
      );
  },
});

/**
 * Clinic setup form: four decisions, one screen each, with validation,
 * step navigation, and review summary.
 */
export function BlockMultiStepForm<M>(h: Html.H<M>, options: BlockMultiStepFormOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.className === undefined ? {} : { className: options.className }),
      ...(options.createMs === undefined ? {} : { createMs: options.createMs }),
    },
  });
}
