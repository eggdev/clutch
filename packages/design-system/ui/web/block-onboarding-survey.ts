import type { BlockOnboardingSurveyOptions } from '@repo/design-system/ui/block-onboarding-survey-options';
import {
  BlockOnboardingSurveyMessage as Message,
  blockOnboardingSurveySpec,
  blockOnboardingSurveyState,
  blockOnboardingSurveyView,
  onboardingSurveyClock,
} from '@repo/design-system/ui/block-onboarding-survey-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { Button } from '@repo/design-system/ui/web/button';
import { Icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import {
  focusOnArrowMount,
  keepFocusMount,
} from '@repo/design-system/ui/web/internal/block-onboarding-survey-mount';
import { blockOnboardingSurveyWeb as web } from '@repo/design-system/ui/web/internal/block-onboarding-survey.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Check, LoaderCircle, Sparkles } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(blockOnboardingSurveySpec).make({
  ...blockOnboardingSurveyState,
  view: (h, model) => {
    const { question, picked, tasks, status, progress, summaryRows } =
      blockOnboardingSurveyView(model);

    const askPanel = h.div
      .key(`ask-${model.question}`)
      .class(css(web.panel))
      .children(
        h.div.children(
          h.h3
            .attr('id', 'onboarding-survey-question')
            .class(css(web.questionTitle))
            .children(question.title),
          h.p
            .class(css(web.questionHint))
            .children(`${question.hint} Press 1 to ${question.options.length} to pick.`),
        ),
        h.div
          .attrs({ role: 'radiogroup', 'aria-labelledby': 'onboarding-survey-question' })
          .class(css(web.optionsGrid))
          .children(
            question.options.map((opt, i) => {
              const on = picked === i;
              const stop = on || (picked < 0 && i === 0);
              return h.div
                .key(`option-${model.question}-${i}`)
                .attrs({
                  role: 'radio',
                  'aria-checked': on ? 'true' : 'false',
                  'aria-keyshortcuts': String(i + 1),
                  tabindex: stop ? '0' : '-1',
                })
                .class(css(web.optionCard, on && web.optionCardSelected))
                .on('click', Message.Picked({ index: i, byArrow: false }))
                .on(
                  'keydown',
                  ({ key }) => {
                    const n = question.options.length;
                    let msg: typeof Message.Type | undefined;
                    if (key === ' ' || key === 'Enter') {
                      msg = Message.Picked({ index: i, byArrow: false });
                    } else if (/^[1-9]$/u.test(key)) {
                      if (Number(key) <= n) {
                        msg = Message.Picked({ index: Number(key) - 1, byArrow: false });
                      }
                    } else if (key === 'ArrowDown' || key === 'ArrowRight') {
                      msg = Message.Picked({ index: (i + 1) % n, byArrow: true });
                    } else if (key === 'ArrowUp' || key === 'ArrowLeft') {
                      msg = Message.Picked({ index: (i + n - 1) % n, byArrow: true });
                    }
                    return msg;
                  },
                  { preventDefault: true },
                )
                .onMount(focusOnArrowMount({ want: on, seq: model.seq }))
                .children(
                  h.span
                    .attr('aria-hidden', 'true')
                    .class(css(web.optionBadge, on && web.optionBadgeSelected))
                    .children(String(i + 1)),
                  h.span
                    .class(css(web.optionText))
                    .children(
                      h.span.class(css(web.optionLabel)).children(opt.label),
                      h.span.class(css(web.optionHint)).children(opt.hint),
                    ),
                );
            }),
          ),
      );

    const setupPanel = h.div
      .key('setup')
      .class(css(web.panel))
      .children(
        h.div.children(
          h.h3
            .class(css(web.setupTitle))
            .children(
              Icon(h, { icon: Sparkles, size: 16, className: css(web.setupIcon) }),
              'Setting up your workspace',
            ),
          h.p.class(css(web.questionHint)).children('This takes a few seconds.'),
        ),
        h.ul.class(css(web.taskList)).children(
          tasks.map((task, i) => {
            const done = model.finished > i;
            const active = model.finished === i;
            let dotIcon;
            if (done) {
              dotIcon = Icon(h, { icon: Check, size: 12 });
            } else if (active) {
              dotIcon = Icon(h, { icon: LoaderCircle, size: 14 });
            }
            return h.li
              .key(`task-${i}`)
              .class(css(web.taskRow, (done || active) && web.taskRowActive))
              .children(
                h.span
                  .attr('aria-hidden', 'true')
                  .class(css(web.taskDot, done && web.taskDotDone))
                  .children(dotIcon),
                task,
              );
          }),
        ),
        h.p
          .attr('role', 'status')
          .class(css(blockChromeWeb.srOnly))
          .children(
            model.finished > 0
              ? `${tasks[Math.min(model.finished, tasks.length) - 1] ?? ''}, done.`
              : '',
          ),
      );

    const readyPanel = h.div
      .key('ready')
      .class(css(web.panel))
      .children(
        h.div.children(
          h.h3.class(css(web.questionTitle)).children('You are all set'),
          h.p
            .class(css(web.questionHint))
            .children('Change any answer and we adjust your workspace.'),
        ),
        h.dl.class(css(web.summaryList)).children(
          summaryRows.map((row, i) =>
            h.div
              .key(`summary-${i}`)
              .class(css(web.summaryRow))
              .children(
                h.div
                  .class(css(web.summaryLead))
                  .children(
                    h.dt.class(css(web.summaryTerm)).children(row.question),
                    h.dd.class(css(web.summaryVal)).children(row.answer),
                  ),
                Button(h, {
                  variant: 'ghost',
                  size: 'sm',
                  disabled: model.opening,
                  onPress: Message.Changed({ question: i }),
                })
                  .attr('aria-label', `Change: ${row.question}`)
                  .children('Change'),
              ),
          ),
        ),
      );

    let bodyPanel = readyPanel;
    if (model.phase === 'ask') {
      bodyPanel = askPanel;
    } else if (model.phase === 'setup') {
      bodyPanel = setupPanel;
    }

    let footer;
    if (model.phase === 'ask') {
      footer = h.footer
        .key('footer-ask')
        .class(css(web.footer))
        .children(
          Button(h, {
            variant: 'ghost',
            disabled: model.question === 0 && !model.editing,
            onPress: Message.WentBack(),
          })
            .key('back')
            .children('Back'),
          h.div.class(css(web.footerActions)).children(
            Button(h, {
              variant: 'ghost',
              onPress: Message.Skipped(),
            })
              .key('skip')
              .children('Skip'),
            Button(h, {
              variant: 'primary',
              disabled: picked < 0,
              onPress: Message.Continued(),
            })
              .key('continue')
              .children(model.editing ? 'Save answer' : 'Continue'),
          ),
        );
    } else if (model.phase === 'ready') {
      footer = h.footer
        .key('footer-ready')
        .class(css(web.footer))
        .children(
          h.p
            .attr('role', 'status')
            .class(css(web.openingNote))
            .children(model.opening ? 'Opening your workspace.' : ''),
          Button(h, {
            variant: 'primary',
            disabled: model.opening,
            onPress: Message.Opened(),
          })
            .key('open')
            .children('Open my workspace'),
        );
    }

    return h.section
      .attrs({ 'aria-labelledby': 'onboarding-survey-title', tabindex: '-1' })
      .class(css(blockChrome.card, web.section), h.props.className)
      .on('keydown', ({ key }) => {
        let msg: typeof Message.Type | undefined;
        if (model.phase === 'ask' && /^[1-9]$/u.test(key)) {
          const index = Number(key) - 1;
          if (index < question.options.length) {
            msg = Message.Picked({ index, byArrow: false });
          }
        }
        return msg;
      })
      .children(
        h.header
          .class(css(web.header))
          .onMount(onboardingSurveyClock({ running: model.phase === 'setup' }))
          .children(
            h.div
              .class(css(web.headerRow))
              .children(
                h.h2
                  .attr('id', 'onboarding-survey-title')
                  .class(css(web.headerTitle))
                  .children('Welcome to Fernhill'),
                h.span.class(css(web.statusText)).children(status),
              ),
            h.div
              .attrs({
                role: 'progressbar',
                'aria-label': 'Survey progress',
                'aria-valuemin': '0',
                'aria-valuemax': '100',
                'aria-valuenow': String(Math.round(progress * 100)),
              })
              .class(css(web.progressTrack))
              .children(
                h.span.class(css(web.progressBar)).attr('style', `transform:scaleX(${progress})`),
              ),
          ),
        h.div
          .class(css(web.body))
          .onMount(keepFocusMount({ at: `${model.phase}-${model.question}` }))
          .children(bodyPanel),
        footer,
      );
  },
});

/**
 * Three-question welcome survey: pick or skip each question, watch workspace
 * setup tasks complete, and review or change answers in the summary.
 */
export function BlockOnboardingSurvey<M>(h: Html.H<M>, options: BlockOnboardingSurveyOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
