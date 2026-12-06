import {
  EVAL_BASES,
  EVAL_BEAT_MS,
  EVAL_CANDS,
  EVAL_CATEGORIES,
  EVAL_COST,
  EVAL_JUDGES,
  EVAL_SECONDS_PER_CASE,
  EVAL_TONE_COLOR,
  EVAL_TOTAL,
  fmtEvalCount,
} from '@repo/design-system/ui/block-eval-suite-data';
import type { BlockEvalSuiteOptions } from '@repo/design-system/ui/block-eval-suite-options';
import {
  BlockEvalSuiteMessage as Message,
  blockEvalSuiteSpec,
  blockEvalSuiteState,
  blockEvalSuiteView,
  evalSuiteClock,
} from '@repo/design-system/ui/block-eval-suite-state';
import { menuLabel, menuRadioGroup, menuRadioItem } from '@repo/design-system/ui/menu-nodes';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { Button } from '@repo/design-system/ui/web/button';
import { DropdownMenu } from '@repo/design-system/ui/web/dropdown-menu';
import { Icon } from '@repo/design-system/ui/web/icon';
import { PillTabs, StopGlyph } from '@repo/design-system/ui/web/internal/agent-kit';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import {
  evalChangeRowWeb,
  evalSparkSvg,
} from '@repo/design-system/ui/web/internal/block-eval-suite-parts';
import { blockEvalSuiteWeb as web } from '@repo/design-system/ui/web/internal/block-eval-suite.stylex';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Play, X } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

function emptyChangesText(started: boolean, running: boolean): string {
  if (!started) {
    return 'Run the suite to see which cases changed.';
  }
  if (running) {
    return 'No cases have changed yet.';
  }
  return 'No cases changed in this view.';
}

function squareStyle(f: boolean, passed: boolean, bg: string) {
  if (!f) {
    return {};
  }
  if (passed) {
    return { borderColor: 'transparent', backgroundColor: bg, opacity: '0.9' };
  }
  return { borderColor: '#fdba74', backgroundColor: 'transparent', color: '#fdba74' };
}

const Control = Html.component(blockEvalSuiteSpec).make({
  ...blockEvalSuiteState,
  view: (h, model) => {
    const {
      phase,
      running,
      started,
      cases,
      finished,
      seen,
      score,
      baseScore,
      delta,
      changes,
      worse,
      fixed,
      shown,
      visible,
      sparkValues,
    } = blockEvalSuiteView(model);

    const escape = ({ key }: { readonly key: string }) => {
      let msg: typeof Message.Type | undefined;
      if (key === 'Escape' && running) {
        msg = Message.Stop();
      }
      return msg;
    };

    const chip = (
      key: string,
      label: string,
      value: string,
      options: ReadonlyArray<string>,
      group: string,
      pick: (v: string) => typeof Message.Type,
    ) =>
      running
        ? h.span.key(key).class(css(web.chipStatic)).children(value)
        : DropdownMenu(h, {
            key,
            className: css(web.menuWidth),
            trigger: h.button
              .attrs({ type: 'button', 'aria-label': `${label}: ${value}` })
              .class(css(web.chipBtn))
              .children(value),
            nodes: [
              menuLabel({}, group),
              menuRadioGroup(
                { value, onValueChange: (v) => pick(v) },
                ...options.map((o) => menuRadioItem({ value: o }, o)),
              ),
            ],
          });

    const action = running
      ? Button(h, {
          variant: 'outline',
          onPress: Message.Stop(),
        })
          .key('action')
          .attrs({ type: 'button', title: 'Stop (Escape)' })
          .on('keydown', escape, { preventDefault: false })
          .children(StopGlyph(h, 10), 'Stop')
      : Button(h, {
          variant: 'default',
          onPress: Message.Start(),
        })
          .key('action')
          .attr('type', 'button')
          .children(
            Icon(h, { icon: Play, size: 14 }),
            phase === 'idle' ? 'Run suite' : 'Run again',
          );

    const header = h.div.class(css(web.header)).children(
      h.div.class(css(web.headerLead)).children(
        h.h2.class(css(web.title)).children('Booking assistant'),
        h.p.class(css(web.subtitle)).children(`v14 against v13, ${EVAL_TOTAL} test cases`),
        h.div.class(css(web.chipsRow)).children(
          chip(
            'eval-cand',
            'Version under test',
            model.cand,
            EVAL_CANDS,
            'Version under test',
            (v) => Message.Cand({ value: v }),
          ),
          'against',
          chip('eval-base', 'Compared with', model.base, EVAL_BASES, 'Compared with', (v) =>
            Message.Base({ value: v }),
          ),
          'graded by',
          chip('eval-judge', 'Graded by', model.judge, EVAL_JUDGES, 'Graded by', (v) =>
            Message.Judge({ value: v }),
          ),
        ),
      ),
      action,
    );

    const spark = evalSparkSvg(h, sparkValues);

    const stats = h.div.class(css(web.statsGrid)).children(
      h.div
        .class(css(web.statCell))
        .children(
          h.p.class(css(web.label)).children('Score'),
          started && seen.length > 0
            ? h.p
                .class(css(web.scoreVal))
                .children(RollingNumber(h, { key: 'score', text: `${score.toFixed(1)}%` }))
            : h.p.class(css(web.scoreVal)).children('Not run yet'),
          h.p
            .class(css(web.scoreSub))
            .children(
              `${model.base} scored ${baseScore.toFixed(1)}%`,
              started && seen.length > 0
                ? [
                    ' ',
                    h.span
                      .style({ color: delta >= 0 ? '#4ade80' : '#fdba74' })
                      .children(
                        `${delta >= 0 ? 'up' : 'down'} ${Math.abs(delta).toFixed(1)} points`,
                      ),
                  ]
                : '',
            ),
        ),
      h.div
        .class(css(web.statCellBorder))
        .children(
          h.p.class(css(web.label)).children('Last 6 runs'),
          h.div.class(css(web.sparkWrap)).children(spark),
          h.div
            .class(css(web.sparkLabels))
            .children(
              h.span.children(model.ran ? 'v9' : 'v8'),
              h.span.children(model.ran ? 'v14' : 'v13'),
            ),
        ),
      h.div.class(css(web.statRight)).children(
        h.div.children(
          h.p.class(css(web.label)).children('Cost'),
          h.p.class(css(web.metaVal)).children(
            started
              ? RollingNumber(h, {
                  key: 'cost',
                  text: `$${((EVAL_COST * model.n) / EVAL_TOTAL).toFixed(2)}`,
                })
              : `About $${EVAL_COST.toFixed(2)}`,
          ),
        ),
        h.div.children(
          h.p.class(css(web.label)).children('Time'),
          h.p
            .class(css(web.metaVal))
            .children(started ? `${Math.round(model.n * EVAL_SECONDS_PER_CASE)}s` : 'About 2m 14s'),
        ),
      ),
    );

    const row = (cat: number) => {
      const c = EVAL_CATEGORIES[cat];
      if (c === undefined) {
        return '';
      }
      const mine = cases.filter((x) => x.cat === cat);
      const done = mine.filter(finished);
      const ok = done.filter((x) => x.cand).length;
      const pct = done.length === 0 ? 0 : Math.round((ok / done.length) * 100);
      const tone = EVAL_TONE_COLOR[c.tone];
      return h.li
        .key(`cat-${cat}`)
        .class(css(web.catRow))
        .children(
          h.span.class(css(web.catName)).children(c.name),
          h.span
            .attr('aria-hidden', 'true')
            .class(css(web.squares))
            .children(
              mine.map((x) => {
                const f = finished(x);
                return h.span
                  .key(`sq-${x.id}`)
                  .class(css(web.square))
                  .style(squareStyle(f, x.cand, tone.bg))
                  .children(f && !x.cand ? Icon(h, { icon: X, size: 10 }) : '');
              }),
            ),
          h.span.class(css(web.catRight)).children(
            h.span
              .class(css(blockChromeWeb.srOnly))
              .children(
                done.length === 0
                  ? 'Not run'
                  : `${ok} of ${done.length} finished cases passed, ${mine.length - done.length} to go`,
              ),
            done.length === 0
              ? h.span
                  .attr('aria-hidden', 'true')
                  .children(started && running ? 'Waiting' : 'Not run')
              : h.span
                  .attr('aria-hidden', 'true')
                  .class(css(web.catBarWrap))
                  .children(
                    h.span.class(css(web.catBar)).style({ backgroundColor: tone.bar }),
                    h.span
                      .class(css(web.catPct))
                      .children(RollingNumber(h, { key: `pct-${cat}`, text: `${pct}%` })),
                  ),
          ),
        );
    };

    const matrix = h.div.class(css(web.matrixWrap)).children(
      h.div.class(css(web.matrixHead)).children(
        h.p.children(
          RollingNumber(h, { key: 'seen', text: String(seen.length) }),
          ` of ${EVAL_TOTAL} cases`,
        ),
        h.p.class(css(web.legend)).children(
          h.span.class(css(web.legendItem)).children(
            h.span
              .attr('aria-hidden', 'true')
              .class(css(web.dotsStack))
              .children(
                h.span.class(css(web.dot)).style({ backgroundColor: EVAL_TONE_COLOR.blue.dot }),
                h.span
                  .class(css(web.dot, web.dotOverlap))
                  .style({ backgroundColor: EVAL_TONE_COLOR.orange.dot }),
                h.span
                  .class(css(web.dot, web.dotOverlap))
                  .style({ backgroundColor: EVAL_TONE_COLOR.pink.dot }),
              ),
            'Passed',
          ),
          h.span
            .class(css(web.legendItem))
            .children(h.span.attr('aria-hidden', 'true').class(css(web.dotFail)), 'Failed'),
        ),
      ),
      h.ol
        .attr('aria-label', 'Results by group of cases')
        .class(css(web.catList))
        .children(EVAL_CATEGORIES.map((_, i) => row(i))),
    );

    const changesBlock = h.div.class(css(web.changesWrap)).children(
      h.div.class(css(web.changesHeader)).children(
        h.h3.class(css(web.changesTitle)).children(`Changes against ${model.base}`),
        PillTabs(h, {
          key: 'eval-changes-tabs',
          label: 'Changes to show',
          value: model.tab,
          tabs: [
            { value: 'all', label: 'All', count: changes.length },
            { value: 'worse', label: 'Worse', count: worse },
            { value: 'fixed', label: 'Fixed', count: fixed },
          ],
          onChange: (v) => Message.Tab({ value: v }),
        }),
      ),
      shown.length === 0
        ? h.p.class(css(web.emptyChanges)).children(emptyChangesText(started, running))
        : h.div.class(css(web.changesListWrap)).children(
            h.ul
              .attr('aria-label', 'Changed cases')
              .class(css(web.changesList))
              .children(
                visible.map((x, i) =>
                  evalChangeRowWeb(h, x, i, model.open.includes(x.c.id), model.cand, model.base),
                ),
              ),
            shown.length > 4
              ? Button(h, {
                  variant: 'ghost',
                  onPress: Message.More(),
                })
                  .key('more')
                  .attrs({ type: 'button', 'aria-expanded': model.more ? 'true' : 'false' })
                  .children(model.more ? 'Show fewer' : `Show ${shown.length - 4} more`)
              : '',
          ),
    );

    return h.section
      .attr('aria-label', 'Evaluation run')
      .class(css(blockChrome.card))
      .onMount(evalSuiteClock({ running, ms: EVAL_BEAT_MS }))
      .on('keydown', escape, { preventDefault: false })
      .children(
        header,
        stats,
        matrix,
        changesBlock,
        h.p
          .attr('role', 'status')
          .class(css(blockChromeWeb.srOnly))
          .children(
            phase === 'done'
              ? `Finished. ${fmtEvalCount(EVAL_TOTAL)} of ${EVAL_TOTAL} cases, score ${score.toFixed(1)}%, ${changes.length} changed cases.`
              : model.note,
          ),
      );
  },
});

export function BlockEvalSuite<M>(h: Html.H<M>, options: BlockEvalSuiteOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
