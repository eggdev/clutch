import { toneColors } from '@repo/design-system/ui/agent-kit';
import {
  FOLLOW_UPS,
  SOURCES,
  citedSources,
  plainAnswer,
} from '@repo/design-system/ui/block-research-run-data';
import type { ResearchStep } from '@repo/design-system/ui/block-research-run-data';
import type { BlockResearchRunOptions } from '@repo/design-system/ui/block-research-run-options';
import {
  BlockResearchRunMessage as Message,
  blockResearchRunSpec,
  blockResearchRunState,
  blockResearchRunView,
} from '@repo/design-system/ui/block-research-run-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { Button } from '@repo/design-system/ui/web/button';
import { CopyButton } from '@repo/design-system/ui/web/copy-button';
import { Icon } from '@repo/design-system/ui/web/icon';
import { Input } from '@repo/design-system/ui/web/input';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockResearchRunWeb as web } from '@repo/design-system/ui/web/internal/block-research-run.stylex';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { ArrowUp, Check, ChevronDown, ChevronUp, RotateCcw, Square } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

function sourceTile<M>(h: Html.H<M>, n: number, active: boolean) {
  const s = SOURCES[n - 1] ?? SOURCES[0];
  const color = s === undefined ? '#51a2ff' : toneColors[s.tone].solid;
  return h.span
    .class(css(web.sourceTile, blockChromeWeb.tabular, active && web.sourceTileActive))
    .style({ backgroundColor: color })
    .children(String(n));
}

function stepIconChild<M>(h: Html.H<M>, isDone: boolean, isActive: boolean) {
  if (isDone) {
    return Icon(h, { icon: Check, size: 12 });
  }
  return isActive ? h.span.class(css(web.stepDot)) : null;
}

function stepRowView<M>(
  h: Html.H<M>,
  s: ResearchStep,
  i: number,
  finished: number,
  done: boolean,
  running: boolean,
) {
  const isDone = i < finished || done;
  const isActive = running && i === finished;
  let srState = ', waiting';
  if (isDone) {
    srState = ', finished';
  } else if (isActive) {
    srState = ', running';
  }
  return h.li
    .key(`step-${i}`)
    .class(css(web.stepRow))
    .children(
      h.span
        .attr('aria-hidden', 'true')
        .class(css(web.stepIcon, isDone && web.stepIconDone))
        .children(stepIconChild(h, isDone, isActive)),
      h.span
        .class(
          css(web.stepLabel, blockChromeWeb.truncate, (isDone || isActive) && web.stepLabelActive),
        )
        .children(s.label, h.span.class(css(blockChromeWeb.srOnly)).children(srState)),
      h.span
        .class(css(web.stepMetric, blockChromeWeb.tabular, isDone && web.stepMetricDone))
        .children(s.metric),
    );
}

function statusIconView<M>(h: Html.H<M>, done: boolean, running: boolean) {
  return done
    ? Icon(h, { icon: Check, size: 14 })
    : h.span.attr('aria-hidden', 'true').class(css(web.statusDot, running && web.statusDotRunning));
}

function sourceRowView<M>(
  h: Html.H<M>,
  n: number,
  pinned: number,
  active: number,
  onPeek: (n: number) => M,
  onUnpeek: () => M,
  onPin: (n: number) => M,
) {
  const s = SOURCES[n - 1] ?? SOURCES[0];
  if (s === undefined) {
    return null;
  }
  return h.li.key(`source-${n}`).children(
    h.button
      .attr('type', 'button')
      .attr('aria-label', `Source ${n}: ${s.title}, ${s.kind}`)
      .attr('aria-pressed', pinned === n ? 'true' : 'false')
      .class(css(web.sourceRowBtn, active === n && web.sourceRowActive))
      .on('pointerenter', onPeek(n))
      .on('pointerleave', onUnpeek())
      .on('focus', onPeek(n))
      .on('blur', onUnpeek())
      .on('click', onPin(n))
      .children(
        sourceTile(h, n, active === n),
        h.span
          .class(css(web.sourceRowCopy))
          .children(
            h.span.class(css(web.sourceRowTitle, blockChromeWeb.truncate)).children(s.title),
            h.span.class(css(web.sourceRowKind)).children(s.kind),
          ),
      ),
  );
}

function stepsPanelView<M>(
  h: Html.H<M>,
  steps: ReadonlyArray<ResearchStep>,
  read: ReadonlyArray<number>,
  finished: number,
  done: boolean,
  running: boolean,
  active: number,
) {
  return h.div
    .key('steps')
    .attr('id', 'research-steps')
    .class(css(web.stepsBox))
    .children(
      h.ol
        .attr('aria-label', 'Searches')
        .class(css(web.stepsList))
        .children(steps.map((s, i) => stepRowView(h, s, i, finished, done, running))),
      h.div.class(css(web.sourcesPanel)).children(
        h.p
          .class(css(web.sourcesCountRow))
          .children(
            h.span
              .class(css(web.sourcesCountNum, blockChromeWeb.tabular))
              .children(String(read.length)),
            h.span
              .class(css(web.sourcesCountLabel))
              .children(read.length === 1 ? 'source read' : 'sources read'),
          ),
        h.ul
          .attr('aria-label', 'Sources read')
          .class(css(web.sourcesTiles))
          .children(
            read.map((n) =>
              h.li
                .key(`read-${n}`)
                .children(
                  sourceTile(h, n, active === n).attr('title', SOURCES[n - 1]?.title ?? ''),
                ),
            ),
          ),
      ),
    );
}

const Control = Html.component(blockResearchRunSpec).make({
  ...blockResearchRunState,
  view: (h, model) => {
    const {
      run,
      running,
      done,
      stopped,
      finished,
      read,
      pieces,
      writing,
      active,
      hasDraft,
      statusText,
    } = blockResearchRunView(model);

    const stepsPanel = stepsPanelView(h, run.steps, read, finished, done, running, active);

    const chip = (n: number) =>
      h.button
        .key(`cite-${n}`)
        .attr('type', 'button')
        .attr('aria-label', `Source ${n}: ${SOURCES[n - 1]?.title ?? ''}`)
        .attr('aria-pressed', model.pinned === n ? 'true' : 'false')
        .class(css(web.citeChip, blockChromeWeb.tabular, active === n && web.citeChipActive))
        .on('pointerenter', Message.Peek({ n }))
        .on('pointerleave', Message.Unpeek())
        .on('focus', Message.Peek({ n }))
        .on('blur', Message.Unpeek())
        .on('click', Message.Pinned({ n }))
        .children(String(n));

    const answerNodes: Array<View.Content<typeof Message.Type> | string> = [];
    for (const [i, p] of pieces.entries()) {
      if ('t' in p) {
        answerNodes.push(p.t);
      } else {
        answerNodes.push(
          h.span.key(`cites-${i}`).class(css(blockChromeWeb.nowrap)).children(p.c.map(chip)),
          ' ',
        );
      }
    }
    if (writing) {
      answerNodes.push(h.span.key('caret').attr('aria-hidden', 'true').class(css(web.caret)));
    }

    const sourceRow = (n: number) =>
      sourceRowView(
        h,
        n,
        model.pinned,
        active,
        (num) => Message.Peek({ n: num }),
        () => Message.Unpeek(),
        (num) => Message.Pinned({ n: num }),
      );

    const sendBtn = Button(h, {
      variant: running ? 'outline' : 'default',
      size: 'icon',
      disabled: !running && !hasDraft,
      onPress: running ? Message.Stopped() : Message.Submitted(),
    })
      .key('send')
      .attr('type', 'button')
      .attr('aria-label', running ? 'Stop the research' : 'Send the question')
      .children(Icon(h, { icon: running ? Square : ArrowUp, size: running ? 12 : 16 }));

    return h.section
      .class(css(blockChrome.card, web.card), h.props.className)
      .attr('aria-label', 'Research run')
      .on(
        'keydown',
        ({ key }: { readonly key: string }) =>
          key === 'Escape' && running ? Message.Stopped() : undefined,
        { preventDefault: false },
      )
      .children(
        h.h2.class(css(web.question)).children(run.question),
        h.div.class(css(web.statusRow)).children(
          h.p
            .attr('role', 'status')
            .class(css(web.statusTextWrap))
            .children(
              statusIconView(h, done, running),
              h.span.class(css(blockChromeWeb.truncate)).children(statusText),
            ),
          h.div.class(css(web.statusControls)).children(
            Button(h, {
              variant: 'ghost',
              size: 'sm',
              onPress: Message.ToggledSteps(),
            })
              .key('steps-toggle')
              .attr('type', 'button')
              .attr('aria-expanded', model.stepsOpen ? 'true' : 'false')
              .attr('aria-controls', 'research-steps')
              .children(
                model.stepsOpen ? 'Hide steps' : 'Show steps',
                Icon(h, { icon: model.stepsOpen ? ChevronUp : ChevronDown, size: 14 }),
              ),
            running
              ? Button(h, {
                  variant: 'outline',
                  size: 'sm',
                  onPress: Message.Stopped(),
                })
                  .key('stop')
                  .attr('type', 'button')
                  .attr('aria-label', 'Stop')
                  .children(Icon(h, { icon: Square, size: 12 }), 'Stop')
              : null,
          ),
        ),
        model.stepsOpen ? stepsPanel : null,
        h.div.class(css(web.answerSection)).children(
          pieces.length > 0
            ? h.p.key('answer').class(css(web.answerText)).children(answerNodes)
            : null,
          stopped
            ? h.div
                .key('again')
                .class(css(web.actionsRow))
                .children(
                  Button(h, {
                    variant: 'outline',
                    size: 'sm',
                    onPress: Message.Restarted(),
                  })
                    .attr('type', 'button')
                    .children(Icon(h, { icon: RotateCcw, size: 14 }), 'Start again'),
                )
            : null,
          done
            ? h.div
                .key('actions')
                .class(css(web.actionsRow))
                .children(
                  CopyButton(h, {
                    key: 'copy-answer',
                    value: plainAnswer(run),
                    label: 'Copy the answer',
                  }),
                  Button(h, {
                    variant: 'outline',
                    size: 'sm',
                    onPress: Message.Restarted(),
                  })
                    .attr('type', 'button')
                    .children(Icon(h, { icon: RotateCcw, size: 14 }), 'Research again'),
                )
            : null,
          done
            ? h.div
                .key('sources')
                .class(css(web.sourcesSection))
                .children(
                  h.p.class(css(web.sourcesHeading)).children('Sources'),
                  h.ul.class(css(web.sourcesGrid)).children(citedSources(run).map(sourceRow)),
                )
            : null,
          done
            ? h.div
                .key('chips')
                .class(css(web.chipsRow))
                .children(
                  FOLLOW_UPS.map((f, i) => ({ f, i }))
                    .filter(({ i }) => i !== model.which)
                    .map(({ f, i }) =>
                      Button(h, {
                        variant: 'secondary',
                        size: 'sm',
                        onPress: Message.Asked({ index: i }),
                      })
                        .key(`chip-${i}`)
                        .attr('type', 'button')
                        .children(f.question),
                    ),
                )
            : null,
        ),
        h.div.class(css(web.boxRow)).children(
          Input(h, { className: css(web.boxInput) })
            .attr('aria-label', 'Ask a follow-up')
            .attr('aria-describedby', 'research-hint')
            .attr('placeholder', 'Ask a follow-up')
            .attr('autocomplete', 'off')
            .value(model.draft)
            .on('input', ({ value }: { readonly value: string }) => Message.Typed({ value }))
            .on(
              'keydown',
              ({ key }: { readonly key: string }) => {
                if (key === 'Enter') {
                  return Message.Submitted();
                }
                return key === 'Escape' && running ? Message.Stopped() : undefined;
              },
              { preventDefault: false },
            ),
          sendBtn,
          h.span
            .attr('id', 'research-hint')
            .class(css(blockChromeWeb.srOnly))
            .children('Enter sends. Escape stops the research.'),
        ),
      );
  },
});

export function BlockResearchRun<M>(h: Html.H<M>, options: BlockResearchRunOptions = {}) {
  const props = options.className === undefined ? {} : { className: options.className };
  return Control(h, { key: options.key, props });
}
