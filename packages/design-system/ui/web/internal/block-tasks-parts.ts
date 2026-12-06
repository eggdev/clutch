import { DIFF } from '@repo/design-system/ui/block-agent-run-data';
import { STAGES, stageOf, stepStatus } from '@repo/design-system/ui/block-agent-tasks-data';
import type { Task } from '@repo/design-system/ui/block-agent-tasks-data';
import { TasksMessage as Message } from '@repo/design-system/ui/block-agent-tasks-state';
import type { TasksModel } from '@repo/design-system/ui/block-agent-tasks-state';
import { menuLabel, menuRadioGroup, menuRadioItem } from '@repo/design-system/ui/menu-nodes';
import { blockAgentTasks as styles } from '@repo/design-system/ui/styles/block-agent-tasks';
import { textField } from '@repo/design-system/ui/styles/text-field';
import { DropdownMenu } from '@repo/design-system/ui/web/dropdown-menu';
import { Icon } from '@repo/design-system/ui/web/icon';
import { Spinner, agentButton, css, srOnly } from '@repo/design-system/ui/web/internal/agent-kit';
import { agentKitWeb as kitWeb } from '@repo/design-system/ui/web/internal/agent-kit.stylex';
import { blockAgentTasksWeb as web } from '@repo/design-system/ui/web/internal/block-agent-tasks.stylex';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';
import {
  Check,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  CodeXml,
  GitBranch,
  GitMerge,
  GitPullRequest,
  Play,
  Sparkles,
} from 'lucide';

type H = Html.H<typeof Message.Type>;
type Pick = (value: string) => typeof Message.Type;

const chip = (
  h: H,
  o: {
    readonly key: string;
    readonly label: string;
    readonly icon: typeof CodeXml;
    readonly current: string;
    readonly values: ReadonlyArray<string>;
    readonly onPick: Pick;
    readonly width: stylex.StyleXStyles;
  },
) =>
  DropdownMenu(h, {
    key: o.key,
    className: css(o.width),
    trigger: h.button
      .attr('type', 'button')
      .attr('aria-label', `${o.label}: ${o.current}`)
      .class(css(web.chip))
      .children(
        Icon(h, { icon: o.icon, size: 14, color: 'var(--fg-muted)' }),
        o.current,
        Icon(h, { icon: ChevronDown, size: 14, color: 'var(--fg-muted)' }),
      ),
    nodes: [
      menuLabel({}, o.label),
      menuRadioGroup(
        { value: o.current, onValueChange: (v: string) => o.onPick(v) },
        ...o.values.map((v) => menuRadioItem({ value: v, label: v }, v)),
      ),
    ],
  });

type Lists = {
  readonly repos: ReadonlyArray<string>;
  readonly branches: ReadonlyArray<string>;
  readonly models: ReadonlyArray<string>;
};

export const composer = (h: H, model: TasksModel, lists: Lists) => {
  const submit = ({
    key,
    meta,
    ctrl,
  }: {
    readonly key: string;
    readonly meta: boolean;
    readonly ctrl: boolean;
  }) => {
    if (key === 'Enter' && (meta || ctrl)) {
      return Message.Start();
    }
    return key === 'Escape' && model.draft !== '' ? Message.Typed({ value: '' }) : undefined;
  };
  return h.div.class(css(styles.composer)).children(
    h.textarea
      .class(
        stylex.props(textField.field, textField['multiline'], styles.draft, web.draft).className ??
          '',
      )
      .attr('aria-label', 'Describe a task for the agent')
      .attr('placeholder', 'Describe a task, such as: add a cancel link to the booking email')
      .value(model.draft)
      .on('input', ({ value }: { readonly value: string }) => Message.Typed({ value }))
      .on('keydown', submit, { preventDefault: true }),
    h.div.class(css(styles.composerRow)).children(
      h.div.class(css(styles.chips)).children(
        chip(h, {
          key: 'tasks-repo',
          label: 'Repository',
          icon: CodeXml,
          current: model.repo,
          values: lists.repos,
          onPick: (value) => Message.Repo({ value }),
          width: web.menuRepo,
        }),
        chip(h, {
          key: 'tasks-branch',
          label: 'Branch',
          icon: GitBranch,
          current: model.branch,
          values: lists.branches,
          onPick: (value) => Message.Branch({ value }),
          width: web.menuBranch,
        }),
        chip(h, {
          key: 'tasks-model',
          label: 'Model',
          icon: Sparkles,
          current: model.model,
          values: lists.models,
          onPick: (value) => Message.Model({ value }),
          width: web.menuModel,
        }),
      ),
      h.div.class(css(styles.startGroup)).children(
        h.kbd
          .class(css(web.kbd))
          .children(h.span.attr('aria-hidden', 'true').children('⌘'), 'Enter'),
        agentButton(h, {
          variant: 'primary',
          height: 9,
          pad: 3.5,
          disabled: model.draft.trim() === '',
          extra: [styles.square],
        })
          .key('start')
          .attr('disabled', model.draft.trim() === '' ? '' : undefined)
          .attr('aria-keyshortcuts', 'Control+Enter Meta+Enter')
          .on('click', Message.Start())
          .children(Icon(h, { icon: Play, size: 14 }), 'Start'),
      ),
    ),
  );
};

const line = (h: H, ...children: ReadonlyArray<View.Content<typeof Message.Type> | string>) =>
  h.p.class(css(styles.status, styles.statusTight)).children(...children);

const statusLine = (h: H, t: Task) => {
  if (t.op === 'opening') {
    return h.p
      .class(css(styles.status))
      .children(Spinner(h, 14, 'muted'), 'Opening a pull request');
  }
  if (t.op === 'merging') {
    return h.p
      .class(css(styles.status))
      .children(Spinner(h, 14, 'muted'), `Merging pull request ${t.pr}`);
  }
  if (t.state === 'running') {
    return h.p
      .class(css(styles.status, styles.statusInk))
      .attr('aria-live', 'off')
      .children(STAGES[stageOf(t.age)]?.label ?? '');
  }
  if (t.state === 'canceled') {
    return h.p.class(css(styles.status)).children('Cancelled before it finished');
  }
  if (t.state === 'merged') {
    return line(
      h,
      Icon(h, { icon: GitMerge, size: 14, color: DIFF.pr }),
      `Merged as pull request ${t.pr}`,
    );
  }
  const opened = t.state === 'pr';
  return h.p
    .class(css(styles.ready))
    .children(
      h.span
        .class(css(styles.readyMark))
        .children(
          Icon(h, { icon: opened ? GitPullRequest : CircleCheck, size: 14 }),
          opened ? `Pull request ${t.pr} open` : 'Ready for review',
        ),
      h.span
        .class(css(styles.counts, kitWeb.tabular))
        .children(
          h.span.style({ color: 'var(--success-fg)' }).children(`+${t.adds}`),
          h.span.style({ color: DIFF.delInk }).children(`-${t.dels}`),
        ),
      h.span.class(css(styles.quiet)).children(`${t.files} files`),
      h.span.class(css(styles.quiet)).children(`${t.checks} of ${t.checks} checks passed`),
    );
};

const action = (h: H, t: Task) => {
  if (t.state === 'running') {
    return agentButton(h, {
      variant: 'outline',
      height: 9,
      pad: 3,
      ink: true,
      extra: [styles.square],
    })
      .key(`cancel-${t.id}`)
      .attr('aria-label', `Cancel: ${t.title}`)
      .on('click', Message.Cancel({ id: t.id }))
      .children('Cancel');
  }
  if (t.state === 'ready') {
    return agentButton(h, {
      variant: 'primary',
      height: 9,
      pad: 3,
      disabled: t.op !== '',
      extra: [styles.square],
    })
      .key(`pr-${t.id}`)
      .attr('disabled', t.op === '' ? undefined : '')
      .attr('aria-label', `Create pull request: ${t.title}`)
      .on('click', Message.OpenPr({ id: t.id }))
      .children(Icon(h, { icon: GitPullRequest, size: 16 }), 'Create pull request');
  }
  if (t.state === 'pr') {
    return agentButton(h, {
      variant: 'outline',
      height: 9,
      pad: 3,
      ink: true,
      disabled: t.op !== '',
      extra: [styles.square],
    })
      .key(`merge-${t.id}`)
      .attr('disabled', t.op === '' ? undefined : '')
      .attr('aria-label', `Merge pull request ${t.pr}`)
      .on('click', Message.Merge({ id: t.id }))
      .children(Icon(h, { icon: GitMerge, size: 16 }), 'Merge');
  }
  return null;
};

const steps = (h: H, t: Task) =>
  h.ul
    .attr('aria-label', `Steps for ${t.title}`)
    .class(css(styles.steps))
    .children(
      STAGES.slice(1).map((s, i) => {
        const { done, current, todo } = stepStatus(t, i);
        let mark;
        if (done && t.state !== 'canceled') {
          mark = Icon(h, { icon: Check, size: 14, color: 'var(--success-fg)' });
        } else if (current) {
          mark = Spinner(h, 14);
        } else {
          mark = h.span.attr('aria-hidden', 'true').class(css(styles.stepDot)).children('·');
        }
        let spoken = ', not started';
        if (done) {
          spoken = ', done';
        } else if (current) {
          spoken = ', in progress';
        }
        return h.li
          .key(`step-${t.id}-${i}`)
          .class(css(styles.step, todo && styles.stepTodo, todo && web.stepTodo))
          .children(mark, s.step, h.span.class(srOnly).children(spoken));
      }),
    );

export const taskRow = (h: H, t: Task, expanded: boolean) =>
  h.li
    .key(`task-${t.id}`)
    .class(css(styles.card))
    .children(
      h.div.class(css(styles.cardRow)).children(
        h.button
          .attr('type', 'button')
          .attr('aria-expanded', expanded ? 'true' : 'false')
          .attr('aria-label', `Steps for ${t.title}`)
          .class(css(styles.toggle, web.toggle))
          .on('click', Message.Toggle({ id: t.id }))
          .children(Icon(h, { icon: expanded ? ChevronDown : ChevronRight, size: 16 })),
        h.div
          .class(css(styles.copy))
          .children(
            h.p.class(css(styles.title)).children(t.title),
            h.p
              .class(css(styles.meta))
              .children(
                h.span.class(css(styles.mono)).children(t.repo),
                h.span
                  .class(css(styles.branch))
                  .children(Icon(h, { icon: GitBranch, size: 12 }), t.branch),
                h.span.children(t.model),
                h.span.class(css(kitWeb.tabular)).children(`${t.age}s`),
              ),
            statusLine(h, t),
          ),
        h.div.class(css(styles.action)).children(action(h, t)),
      ),
      expanded ? steps(h, t) : null,
    );
