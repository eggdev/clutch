import { fmt, plural, toneColors, usd } from '@repo/design-system/ui/agent-kit';
import {
  GOAL,
  LEAD_RATE,
  SUMMARY_WORDS,
  WORKERS,
  WORKER_RATE,
  isLive,
  leadStatus,
  stepWord,
  workerView,
} from '@repo/design-system/ui/block-agent-orchestrator-data';
import type {
  StepState,
  Work,
  WorkerDef,
} from '@repo/design-system/ui/block-agent-orchestrator-data';
import { defaultOrchestratorBeatMs } from '@repo/design-system/ui/block-agent-orchestrator-options';
import type { AgentOrchestratorOptions } from '@repo/design-system/ui/block-agent-orchestrator-options';
import {
  OrchestratorMessage as Message,
  orchestratorSpec,
  orchestratorState,
} from '@repo/design-system/ui/block-agent-orchestrator-state';
import { agentKit as kit } from '@repo/design-system/ui/styles/agent-kit';
import { blockAgentOrchestrator as styles } from '@repo/design-system/ui/styles/block-agent-orchestrator';
import { Icon } from '@repo/design-system/ui/web/icon';
import {
  PillTabs,
  StopGlyph,
  agentButton,
  css,
  srOnly,
} from '@repo/design-system/ui/web/internal/agent-kit';
import { agentKitWeb as kitWeb } from '@repo/design-system/ui/web/internal/agent-kit.stylex';
import { blockAgentOrchestratorWeb as web } from '@repo/design-system/ui/web/internal/block-agent-orchestrator.stylex';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { Html } from 'effect/ui/html';
import { Check, ChevronDown, LoaderCircle, Play, RotateCw, Sparkles } from 'lucide';

const spinClass = css(kitWeb.spin);

const statusMark = <M>(h: Html.H<M>, state: Work['state'], color: string) => {
  if (state === 'done') {
    return Icon(h, { icon: Check, size: 16, color });
  }
  return state === 'working'
    ? Icon(h, { icon: RotateCw, size: 16, color, className: spinClass })
    : null;
};

const stepMark = <M>(h: Html.H<M>, state: StepState, color: string) => {
  if (state === 'done') {
    return Icon(h, { icon: Check, size: 14, color });
  }
  return state === 'now'
    ? Icon(h, { icon: LoaderCircle, size: 14, color: 'var(--fg-muted)', className: spinClass })
    : h.span.attr('aria-hidden', 'true').class(css(styles.stepRing));
};

const Control = Html.component(orchestratorSpec).make({
  ...orchestratorState,
  view: (h, model) => {
    const { phase, works, t } = model;
    const running = isLive(phase);
    const planRows =
      phase === 'planning' ? Math.min(WORKERS.length, Math.round(model.t * 1.25)) : WORKERS.length;
    const escape = ({ key }: { readonly key: string }) =>
      key === 'Escape' && running ? Message.Stop() : undefined;

    const status = () => {
      const label = leadStatus(phase, works, t);
      if (phase === 'idle' || phase === 'stopped') {
        return h.span.class(css(styles.statusText)).children(label);
      }
      if (phase === 'done') {
        return h.span
          .class(css(styles.status, styles.statusText, styles.statusDone))
          .children(Icon(h, { icon: Check, size: 16, color: 'var(--success-fg)' }), label);
      }
      return h.span.class(css(styles.status, styles.statusText)).children(
        Icon(h, {
          icon: phase === 'merging' ? LoaderCircle : RotateCw,
          size: 16,
          color: 'currentColor',
          className: spinClass,
        }),
        label,
      );
    };

    const planList = h.ol
      .key('plan')
      .attr('aria-label', 'Plan')
      .class(css(styles.plan))
      .children(
        WORKERS.slice(0, planRows).map((w, i) => {
          const st = works[i];
          return h.li
            .key(`plan-${i}`)
            .class(css(styles.planRow))
            .children(
              h.span
                .attr('aria-hidden', 'true')
                .class(css(styles.planNumber, kitWeb.tabular))
                .children(String(i + 1)),
              h.span
                .attr('aria-hidden', 'true')
                .class(css(kit.dot, kit.dot2))
                .style({ backgroundColor: toneColors[w.tone].solid }),
              h.span.class(css(styles.planName, kitWeb.truncate)).children(w.name),
              st?.state === 'done'
                ? Icon(h, {
                    icon: Check,
                    size: 14,
                    color: toneColors[w.tone].solid,
                    className: css(styles.planDone),
                  }).key(`plan-done-${i}`)
                : null,
            );
        }),
      );

    const workerRow = (def: WorkerDef, i: number) => {
      const st = works[i];
      if (st === undefined) {
        return null;
      }
      const tone = toneColors[def.tone];
      const open = model.open.includes(i);
      const view = workerView(def, st);
      const last = i === WORKERS.length - 1;
      const waiting = st.state === 'waiting';
      return h.li
        .key(`worker-${i}`)
        .class(css(styles.worker, i > 0 && styles.workerGap))
        .children(
          h.span
            .attr('aria-hidden', 'true')
            .class(
              css(
                styles.rail,
                i === 0 ? styles.railFirst : styles.railNext,
                last ? styles.railLast : styles.railMid,
              ),
            ),
          h.span
            .attr('aria-hidden', 'true')
            .class(css(styles.branch, web.branch))
            .style(waiting ? {} : { backgroundColor: tone.solid }),
          st.state === 'working'
            ? h.span
                .key(`dot-${i}`)
                .attr('aria-hidden', 'true')
                .class(css(styles.pulse, kit.dot, kitWeb.pulse))
                .style({ backgroundColor: tone.solid })
            : null,
          h.div.class(css(styles.card, web.card)).children(
            h.button
              .attr('type', 'button')
              .attr('aria-expanded', open ? 'true' : 'false')
              .attr('aria-controls', `worker-detail-${i}`)
              .class(css(styles.toggle, web.toggle))
              .on('click', Message.Toggle({ index: i }))
              .on('keydown', escape, { preventDefault: false })
              .children(
                h.span
                  .attr('aria-hidden', 'true')
                  .class(
                    css(
                      styles.badge,
                      web.badge,
                      waiting && styles.badgeIdle,
                      waiting && web.badgeIdle,
                    ),
                  )
                  .style({
                    backgroundColor: waiting ? tone.dim : tone.solid,
                    ...(waiting ? {} : { color: '#000000b3' }),
                  })
                  .children(Icon(h, { icon: def.icon, size: 16 })),
                h.span
                  .class(css(styles.copy))
                  .children(
                    h.span
                      .class(css(styles.name, web.block, kitWeb.truncate))
                      .children(def.name, h.span.class(srOnly).children(`, ${view.status}`)),
                    h.span.class(css(styles.sub, web.block, kitWeb.truncate)).children(view.sub),
                  ),
                h.span
                  .class(css(styles.figures))
                  .children(
                    h.span.class(css(web.block)).children('Larch 2 mini'),
                    h.span
                      .class(css(web.block, styles.figureGap))
                      .children(
                        RollingNumber(h, { key: `w${i}-tok`, text: fmt(st.tokens) }),
                        ' tokens, ',
                        RollingNumber(h, { key: `w${i}-cost`, text: usd(st.tokens * WORKER_RATE) }),
                      ),
                  ),
                h.span
                  .attr('aria-hidden', 'true')
                  .class(css(styles.mark))
                  .children(statusMark(h, st.state, tone.solid)),
                Icon(h, {
                  icon: ChevronDown,
                  size: 16,
                  color: 'var(--fg-muted)',
                  className: css(web.chevron, open && web.chevronOpen),
                }),
              ),
            open
              ? h.ol
                  .attr('id', `worker-detail-${i}`)
                  .attr('aria-label', `Steps for ${def.name}`)
                  .class(css(styles.steps))
                  .children(
                    def.steps.map((label, s) => {
                      const state = view.stepState(s);
                      return h.li
                        .key(`step-${i}-${s}`)
                        .class(css(styles.step, state === 'next' && styles.stepNext))
                        .children(
                          stepMark(h, state, tone.solid),
                          label,
                          h.span.class(srOnly).children(`, ${stepWord[state]}`),
                        );
                    }),
                  )
              : null,
          ),
        );
    };

    const summary =
      phase === 'merging' || phase === 'done'
        ? h.section
            .key('summary')
            .attr('aria-label', 'Merged summary')
            .class(css(styles.summary))
            .children(
              h.h3
                .class(css(styles.summaryTitle))
                .children(
                  Icon(h, { icon: Sparkles, size: 16, color: 'var(--accent)' }),
                  'Merged summary',
                ),
              h.p
                .class(css(styles.summaryText))
                .children(
                  SUMMARY_WORDS.slice(0, model.words).join(''),
                  phase === 'merging' && model.words === 0
                    ? h.span
                        .class(css(styles.summaryWait))
                        .children('Every worker is done. The lead is merging the results.')
                    : null,
                ),
            )
        : null;

    return h.section
      .class(css(kit.surface), h.props.className)
      .attr('aria-label', 'Lead and workers')
      .on('keydown', escape, { preventDefault: false })
      .children(
        h.div.class(css(styles.header)).children(
          h.div
            .class(css(kit.headerText))
            .children(
              h.h2.class(css(kit.title, kitWeb.title)).children(GOAL),
              h.p
                .class(css(kit.sub))
                .children(
                  `${plural(WORKERS.length, 'sub-task')}, up to ${model.limit} ${model.limit === 1 ? 'worker' : 'workers'} at once`,
                ),
            ),
          h.div.class(css(styles.controls)).children(
            h.div.class(css(styles.limit)).children(
              h.span.class(css(styles.limitLabel)).children('Workers'),
              PillTabs(h, {
                key: 'orchestrator-workers',
                label: 'Workers at once',
                value: String(model.limit),
                tabs: [1, 2, 3, 4].map((n) => ({ value: String(n), label: String(n) })),
                onChange: (v) => Message.Limit({ value: Number(v) }),
                bar: styles.tabGap,
                pill: [kit.pillSquare],
                disabled: running,
              }),
            ),
            running
              ? agentButton(h, { variant: 'outline', height: 9, pad: 4, extra: [] })
                  .key('action')
                  .attr('title', 'Stop (Escape)')
                  .on('click', Message.Stop())
                  .on('keydown', escape, { preventDefault: false })
                  .children(StopGlyph(h, 10), 'Stop')
              : agentButton(h, { variant: 'primary', height: 9, pad: 4 })
                  .key('action')
                  .on('click', Message.Start())
                  .children(
                    Icon(h, { icon: Play, size: 14 }),
                    phase === 'idle' ? 'Run' : 'Run again',
                  ),
          ),
        ),
        h.div.class(css(styles.body)).children(
          h.div.class(css(styles.leadRow)).children(
            h.div.class(css(styles.lead)).children(
              h.span
                .attr('aria-hidden', 'true')
                .class(css(styles.leadTile))
                .children(Icon(h, { icon: Sparkles, size: 16 })),
              h.span.class(css(styles.leadName)).children('Lead agent'),
              h.span.class(css(styles.chip)).children('Larch 2'),
              status(),
            ),
            h.div
              .class(css(styles.meters))
              .children(
                h.span.class(css(styles.meter)).children(`${model.t}s`),
                h.span
                  .class(css(styles.meter, styles.meterTokens))
                  .children(
                    RollingNumber(h, { key: 'lead-tok', text: fmt(model.leadTokens) }),
                    ' tokens',
                  ),
                h.span
                  .class(css(styles.meter))
                  .children(
                    RollingNumber(h, { key: 'lead-cost', text: usd(model.leadTokens * LEAD_RATE) }),
                  ),
              ),
          ),
          phase === 'idle'
            ? h.p
                .key('intro')
                .class(css(styles.intro))
                .children(
                  'Run the goal and the lead writes a plan, then hands each item to a worker.',
                )
            : planList,
          h.ol
            .attr('aria-label', 'Workers')
            .class(css(styles.workers))
            .children(WORKERS.map(workerRow)),
          summary,
        ),
        h.p.attr('role', 'status').class(srOnly).children(model.note),
      );
  },
});

/**
 * A lead agent writes a plan, hands each item to a worker, follows up to four
 * workers at once and merges what they return. Every plan, step, token count
 * and the merged summary are canned and advance on Effect sleeps, not timers.
 */
export function AgentOrchestrator<M>(h: Html.H<M>, options: AgentOrchestratorOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      beatMs: options.beatMs ?? defaultOrchestratorBeatMs,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
}
