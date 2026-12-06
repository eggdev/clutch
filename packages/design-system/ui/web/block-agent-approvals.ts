import { KBD_ON_ACCENT, RISK } from '@repo/design-system/ui/block-agent-approvals-data';
import type { Request } from '@repo/design-system/ui/block-agent-approvals-data';
import type { BlockAgentApprovalsOptions } from '@repo/design-system/ui/block-agent-approvals-options';
import {
  BlockAgentApprovalsMessage as Message,
  blockAgentApprovalsSpec,
  blockAgentApprovalsState,
  approvalsKeyMessage,
  blockAgentApprovalsView,
} from '@repo/design-system/ui/block-agent-approvals-state';
import { menuItem, menuLabel } from '@repo/design-system/ui/menu-nodes';
import { blockAgentApprovals as styles } from '@repo/design-system/ui/styles/block-agent-approvals';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { DropdownMenu } from '@repo/design-system/ui/web/dropdown-menu';
import { Icon } from '@repo/design-system/ui/web/icon';
import { Input } from '@repo/design-system/ui/web/input';
import { blockAgentApprovalsWeb as web } from '@repo/design-system/ui/web/internal/block-agent-approvals.stylex';
import { focusFollows, focusSelf } from '@repo/design-system/ui/web/internal/block-approvals-focus';
import {
  answeredList,
  css,
  footer,
  kbd,
  queueList,
  rulesList,
  rulesToggle,
} from '@repo/design-system/ui/web/internal/block-approvals-parts';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { Html } from 'effect/ui/html';
import { Check, ChevronDown, CircleCheck, Pencil, Sparkles, SquareTerminal } from 'lucide';

const KBD_ON_ACCENT_WEB = {
  backgroundColor: KBD_ON_ACCENT.background,
  borderColor: KBD_ON_ACCENT.border,
  color: 'var(--on-accent)',
};

const Control = Html.component(blockAgentApprovalsSpec).make({
  ...blockAgentApprovalsState,
  view: (h, model) => {
    const { current, others, busy, editedValue } = blockAgentApprovalsView(model);

    const detail = (r: Request) => {
      const risk = RISK[r.risk];
      return h.section
        .key(`detail-${r.id}`)
        .attr('aria-label', `Request: ${r.title}`)
        .attr('data-focus', 'detail')
        .attr('tabindex', '-1')
        .class(css(styles.detail, web.detail))
        .children(
          h.div.class(css(styles.topRow)).children(
            h.p
              .class(css(styles.who))
              .children(
                h.span.class(css(styles.whoName)).children(r.agent),
                ` on ${r.model}, ${r.ago}`,
              ),
            h.span
              .class(css(styles.pill, styles.pillText))
              .style({ backgroundColor: risk.pill, borderColor: risk.ring, color: risk.ink })
              .children(Icon(h, { icon: risk.icon, size: 12 }), risk.label),
          ),
          h.h3.class(css(styles.request, web.tight)).children(r.title),
          h.p
            .class(css(styles.tool))
            .children(
              Icon(h, { icon: SquareTerminal, size: 14, className: css(styles.count) }),
              h.span.class(css(blockChromeWeb.srOnly)).children('Tool: '),
              h.span.class(css(styles.toolText)).children(r.tool),
            ),
          h.p
            .class(css(styles.why))
            .children(
              Icon(h, { icon: Sparkles, size: 14, className: css(styles.sparkle) }),
              h.span
                .class(css(styles.whyText))
                .children(
                  h.span.class(css(blockChromeWeb.srOnly)).children('Why the agent asks: '),
                  r.why,
                ),
            ),
          h.dl
            .attr('aria-label', `Arguments for ${r.tool}`)
            .class(css(styles.args))
            .children(
              r.args.map((a) => {
                const key = `${r.id}:${a.label}`;
                const value = editedValue(r, a.label, a.value);
                return h.div
                  .key(key)
                  .class(css(styles.arg))
                  .children(
                    h.dt.class(css(styles.argLabel)).children(a.label),
                    model.editing === key
                      ? h.dd.class(css(styles.field)).children(
                          Input(h, { size: 'sm', className: css(styles.input) })
                            .key(`input-${key}`)
                            .attr('aria-label', `${a.label} for ${r.tool}`)
                            .attr('autocomplete', 'off')
                            .value(model.draft)
                            .onMount(focusSelf({}))
                            .on('input', ({ value: typed }: { readonly value: string }) =>
                              Message.Typed({ value: typed }),
                            )
                            .on('blur', Message.Commit())
                            .on(
                              'keydown',
                              ({ key: k }: { readonly key: string }) => {
                                if (k === 'Enter') {
                                  return Message.Commit();
                                }
                                return k === 'Escape' ? Message.Cancel() : undefined;
                              },
                              { preventDefault: true },
                            ),
                        )
                      : h.dd.class(css(styles.argValue)).children(
                          h.span
                            .class(
                              css(
                                styles.argText,
                                web.truncate,
                                model.edits[key] !== undefined && styles.argEdited,
                              ),
                            )
                            .children(value),
                          a.editable
                            ? h.button
                                .attr('type', 'button')
                                .attr('aria-label', `Edit ${a.label.toLowerCase()}`)
                                .class(css(web.press, styles.smallButton))
                                .on('click', Message.Edit({ key, value }))
                                .children(Icon(h, { icon: Pencil, size: 14 }), 'Edit')
                            : '',
                        ),
                  );
              }),
            ),
          h.div.class(css(styles.actions)).children(
            h.button
              .key('deny')
              .attr('type', 'button')
              .attr('aria-keyshortcuts', 'D')
              .class(
                css(
                  blockChrome.button,
                  blockChrome.h9,
                  blockChrome.ghostOnFg,
                  blockChrome.semibold,
                  web.press,
                ),
              )
              .on('click', Message.Answer({ decision: 'denied' }))
              .children('Deny', kbd(h, 'D', true)),
            h.div.class(css(styles.group)).children(
              DropdownMenu(h, {
                key: 'approvals-always',
                align: 'end',
                className: css(styles.menu),
                trigger: h.button
                  .attr('type', 'button')
                  .class(
                    css(
                      web.press,
                      blockChrome.button,
                      blockChrome.h9,
                      blockChrome.roundedLg,
                      blockChrome.outline,
                      blockChrome.semibold,
                      blockChromeWeb.nowrap,
                    ),
                  )
                  .children(
                    'Always allow',
                    Icon(h, { icon: ChevronDown, size: 14, className: css(styles.count) }),
                  ),
                nodes: [
                  menuLabel({}, `Approve and stop asking about ${r.tool}`),
                  menuItem(
                    { value: 'agent', onSelect: () => Message.Always({ scope: 'agent' }) },
                    `For ${r.agent}`,
                  ),
                  menuItem(
                    { value: 'all', onSelect: () => Message.Always({ scope: 'all' }) },
                    'For every agent',
                  ),
                ],
              }),
              h.button
                .key('approve')
                .attr('type', 'button')
                .attr('aria-keyshortcuts', 'A')
                .class(
                  css(
                    web.press,
                    blockChrome.button,
                    blockChrome.h9,
                    blockChrome.primary,
                    blockChrome.semibold,
                    blockChromeWeb.nowrap,
                  ),
                )
                .on('click', Message.Answer({ decision: 'approved' }))
                .children(
                  Icon(h, { icon: Check, size: 16 }),
                  'Approve',
                  kbd(h, 'A', true, KBD_ON_ACCENT_WEB),
                ),
            ),
          ),
        );
    };

    const empty = h.section
      .key('empty')
      .attr('data-focus', 'detail')
      .attr('tabindex', '-1')
      .class(css(styles.empty, web.empty))
      .children(
        Icon(h, { icon: CircleCheck, size: 24, className: css(styles.shield) }),
        h.p.class(css(styles.emptyTitle)).children('Nothing is waiting'),
        h.p
          .class(css(styles.emptyText))
          .children('Every request has an answer. Undo one below to see it again.'),
      );

    return h.section
      .attr('aria-label', 'Approval queue')
      .class(css(blockChrome.card), h.props.className)
      .on(
        'keydown',
        ({
          key,
          editable,
          meta,
          ctrl,
          alt,
        }: {
          readonly key: string;
          readonly editable: boolean;
          readonly meta: boolean;
          readonly ctrl: boolean;
          readonly alt: boolean;
        }) => approvalsKeyMessage(key, current !== undefined, editable || meta || ctrl || alt),
        { preventDefault: false },
      )
      .children(
        h.div
          .class(css(styles.header))
          .children(
            h.div
              .class(css(styles.headerText))
              .children(
                h.h2.class(css(styles.title, web.tight)).children('Approvals'),
                h.p.class(css(styles.sub)).children(`${model.order.length} waiting for a decision`),
              ),
            rulesToggle(h, model.rules.length, model.rulesOpen),
          ),
        model.rulesOpen ? rulesList(h, model.rules) : '',
        h.div
          .onMount(focusFollows({ seq: model.seq }))
          .children(
            current === undefined ? empty : detail(current),
            others.length === 0 ? '' : queueList(h, others),
            model.answered.length === 0 ? '' : answeredList(h, model.answered),
          ),
        footer(h, busy),
        h.p.attr('role', 'status').class(css(blockChromeWeb.srOnly)).children(model.note),
      );
  },
});

/**
 * An approval queue: read what an agent wants to do and why, edit its
 * arguments, then approve or deny each request. J and K move through the
 * queue, A approves and D denies. Undo takes an answer back, even while it is
 * still being sent, and the request returns to its place in the queue.
 */
export function BlockAgentApprovals<M>(h: Html.H<M>, options: BlockAgentApprovalsOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.className === undefined ? {} : { className: options.className }),
      ...(options.beatMs === undefined ? {} : { beatMs: options.beatMs }),
    },
  });
}
