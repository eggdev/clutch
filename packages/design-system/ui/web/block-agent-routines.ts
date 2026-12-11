import { app } from '@repo/design-system/fixtures/agent-apps';
import {
  BAR_COLORS,
  STEP_COUNT,
  historyLabel,
  idleText,
} from '@repo/design-system/ui/block-agent-routines-data';
import type { Routine } from '@repo/design-system/ui/block-agent-routines-data';
import { defaultRoutinesBeatMs } from '@repo/design-system/ui/block-agent-routines-options';
import type { AgentRoutinesOptions } from '@repo/design-system/ui/block-agent-routines-options';
import {
  RoutinesMessage as Message,
  routinesSpec,
  routinesState,
} from '@repo/design-system/ui/block-agent-routines-state';
import { agentKit as kit } from '@repo/design-system/ui/styles/agent-kit';
import { blockAgentRoutines as styles } from '@repo/design-system/ui/styles/block-agent-routines';
import { icon } from '@repo/design-system/ui/web/icon';
import {
  appTile,
  stopGlyph,
  agentButton,
  css,
  srOnly,
} from '@repo/design-system/ui/web/internal/agent-kit';
import { agentKitWeb as kitWeb } from '@repo/design-system/ui/web/internal/agent-kit.stylex';
import { blockAgentRoutinesWeb as web } from '@repo/design-system/ui/web/internal/block-agent-routines.stylex';
import { routineEditor } from '@repo/design-system/ui/web/internal/block-routines-editor';
import { switchControl } from '@repo/design-system/ui/web/switch';
import { Html } from 'effect/ui/html';
import { ChevronDown, ChevronUp, CircleCheck, Play, Plus } from 'lucide';

type H = Html.H<typeof Message.Type>;

const status = (h: H, r: Routine) =>
  r.step > 0
    ? h.p
        .class(css(styles.status))
        .children(
          h.span.class(css(styles.stepName)).children(r.steps[r.step - 1] ?? ''),
          h.span
            .class(css(styles.stepCount, kitWeb.tabular))
            .children(`Step ${r.step} of ${STEP_COUNT}`),
        )
    : h.p.class(css(styles.status, styles.statusIdle)).children(idleText(r));

const apps = (h: H, r: Routine) =>
  h.p.class(css(styles.apps)).children(
    h.span
      .class(srOnly)
      .children(`Reads from ${r.reads.map((a) => app(a).name).join(' and ')}, posts to `),
    r.reads.map((a) => appTile(h, app(a), 5).key(`read-${r.id}-${a}`)),
    h.span.attr('aria-hidden', 'true').class(css(styles.to)).children('to'),
    appTile(h, app(r.posts), 5).key(`post-${r.id}`),
    h.span.children(r.dest),
  );

const history = (h: H, r: Routine) =>
  r.history === ''
    ? h.p.class(css(styles.noRuns)).children('No runs yet')
    : h.div
        .attr('role', 'img')
        .attr('aria-label', historyLabel(r.history))
        .class(css(styles.history))
        .children(
          r.history.split('').map((c, i) =>
            h.span
              .key(`bar-${r.id}-${i}`)
              .class(css(styles.bar, web.square))
              .style({ backgroundColor: BAR_COLORS[c] ?? BAR_COLORS['g'] }),
          ),
        );

const runButton = (h: H, r: Routine) =>
  r.step > 0
    ? agentButton(h, { variant: 'outline', height: 9, pad: 3.5, ink: true })
        .key(`stop-${r.id}`)
        .attr('aria-label', `Stop: ${r.name}`)
        .attr('title', 'Stop')
        .on('click', Message.Stop({ id: r.id }))
        .children(stopGlyph(h, 10), 'Stop')
    : agentButton(h, { variant: 'outline', height: 9, pad: 3.5, ink: true })
        .key(`run-${r.id}`)
        .attr('aria-label', `Run now: ${r.name}`)
        .on('click', Message.RunNow({ id: r.id }))
        .children(icon(h, { icon: Play, size: 14 }), 'Run now');

const routineRow = (h: H, r: Routine, open: boolean) =>
  h.li
    .key(`routine-${r.id}`)
    .class(css(styles.item))
    .children(
      h.div.class(css(styles.row)).children(
        h.div.class(css(styles.left)).children(
          h.button
            .attr('type', 'button')
            .attr('aria-expanded', open ? 'true' : 'false')
            .class(css(styles.nameButton, web.nameButton))
            .on('click', Message.Open({ id: r.id }))
            .children(
              r.name,
              icon(h, {
                icon: open ? ChevronUp : ChevronDown,
                size: 14,
                color: 'var(--fg-muted)',
              }),
            ),
          status(h, r),
          apps(h, r),
        ),
        h.div.class(css(styles.right)).children(
          h.div.class(css(styles.actions)).children(
            runButton(h, r),
            switchControl(h, {
              key: `routine-switch-${r.id}`,
              checked: r.on,
              onCheckedChange: (on) => Message.Toggle({ id: r.id, on }),
              attrs: { 'aria-label': `${r.name} on schedule` },
            }),
          ),
          h.p
            .class(css(styles.last))
            .children(
              r.last === ''
                ? 'Never run'
                : [
                    icon(h, { icon: CircleCheck, size: 14, color: 'var(--success-fg)' }),
                    `Last run ${r.last}`,
                  ],
            ),
          history(h, r),
        ),
      ),
      open && routineEditor(h, r),
    );

const Control = Html.component(routinesSpec).make({
  ...routinesState,
  view: (h, model) => {
    const { routines } = model;
    const active = routines.filter((r) => r.on).length;
    const going = routines.find((r) => r.step > 0);
    return h.section
      .class(css(kit.surface), h.props.className)
      .attr('aria-label', 'Scheduled routines')
      .on(
        'keydown',
        ({ key }: { readonly key: string }) =>
          key === 'Escape' && going !== undefined ? Message.Stop({ id: going.id }) : undefined,
        { preventDefault: false },
      )
      .children(
        h.div.class(css(kit.header)).children(
          h.div
            .class(css(kit.headerText))
            .children(
              h.h2.class(css(kit.title, kitWeb.title)).children('Routines'),
              h.p.class(css(kit.sub)).children(`${active} of ${routines.length} on schedule`),
            ),
          agentButton(h, { variant: 'outline', height: 9, pad: 3, ink: true })
            .key('new')
            .on('click', Message.Add())
            .children(icon(h, { icon: Plus, size: 16 }), 'New routine'),
        ),
        h.ul
          .class(css(styles.list))
          .children(routines.map((r) => routineRow(h, r, model.open === r.id))),
        h.p.attr('role', 'status').class(srOnly).children(model.note),
      );
  },
});

/**
 * Scheduled routines: turn scheduled agents on or off, change when they run,
 * and start a run by hand. "Now" is a fixed sample moment (Tue 10 Nov, 07:42),
 * so each next run is arithmetic on its schedule and reads the same every day.
 * A run by hand steps through four canned actions on Effect sleeps, not timers.
 */
export function agentRoutines<M>(h: Html.H<M>, options: AgentRoutinesOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      beatMs: options.beatMs ?? defaultRoutinesBeatMs,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
}
