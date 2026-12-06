import type {
  IxActivityPhase,
  IxLiveActivityOptions,
} from '@repo/design-system/ui/ix-live-activity-options';
import {
  activityCompactLabel,
  activityPercent,
  currentIxLiveActivityExpanded,
  describeActivityPhase,
  ixActivityAlertIcon,
  ixActivityCheckIcon,
  ixActivityChevronIcon,
  ixActivityCloseIcon,
  ixActivitySpinnerIcon,
  ixLiveActivityEvents,
  ixLiveActivityMessage,
  ixLiveActivitySpec,
} from '@repo/design-system/ui/ix-live-activity-state';
import { ixLiveActivity } from '@repo/design-system/ui/styles/ix-live-activity';
import { Icon } from '@repo/design-system/ui/web/icon';
import { ixLiveWeb } from '@repo/design-system/ui/web/internal/ix-live.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';

const escapeRegion = Mount.makeStream(
  'IxLiveActivityEscape',
  { args: { active: Schema.Boolean } },
  (node: unknown, args, changes) =>
    Stream.callback<typeof ixLiveActivityMessage.Type>((queue) =>
      Effect.acquireRelease(
        Effect.gen(function* () {
          if (!(node instanceof HTMLElement)) {
            return null;
          }
          let isActive = args.active;
          const onKeyDown = (event: KeyboardEvent) => {
            if (event.key !== 'Escape' || !isActive) {
              return;
            }
            event.preventDefault();
            Queue.offerUnsafe(queue, ixLiveActivityMessage.Escaped());
          };
          node.addEventListener('keydown', onKeyDown);
          yield* Effect.forkScoped(
            Stream.runForEach(changes, (next) =>
              Effect.sync(() => {
                isActive = next.active;
              }),
            ),
          );
          return () => node.removeEventListener('keydown', onKeyDown);
        }),
        (cleanup) => Effect.sync(() => cleanup?.()),
      ),
    ),
);

const IxLiveActivityControl = Html.component(ixLiveActivitySpec).make({
  init: ($) => ({ internalExpanded: $.props.defaultExpanded }),
  update: {
    Toggled: ($) => {
      const next = !currentIxLiveActivityExpanded($.props, $.model);
      return ($.props.expanded === undefined ? $.evolve({ internalExpanded: next }) : $).emit(
        ixLiveActivityEvents.ExpandedChanged({ expanded: next }),
      );
    },
    Collapsed: ($) =>
      ($.props.expanded === undefined ? $.evolve({ internalExpanded: false }) : $).emit(
        ixLiveActivityEvents.ExpandedChanged({ expanded: false }),
      ),
    Escaped: ($) => {
      const phase = $.props.activity?.phase ?? 'running';
      if (phase === 'running') {
        return ($.props.expanded === undefined ? $.evolve({ internalExpanded: false }) : $).emit(
          ixLiveActivityEvents.ExpandedChanged({ expanded: false }),
        );
      }
      return $.props.dismissible ? $.emit(ixLiveActivityEvents.Dismissed()) : $;
    },
    ClickedAction: ($) => $.emit(ixLiveActivityEvents.ActionClicked()),
    ClickedDismiss: ($) => $.emit(ixLiveActivityEvents.Dismissed()),
  },
  parts: (p, model) => {
    const expanded = currentIxLiveActivityExpanded(p.props, model);
    return {
      expanded,
      region: p.part((el) => el.onMount(escapeRegion({ active: p.props.activity !== null }))),
      toggle: p.part('button', (button) => button.on('click', ixLiveActivityMessage.Toggled())),
      action: p.part('button', (button) =>
        button.on('click', ixLiveActivityMessage.ClickedAction()),
      ),
      dismiss: p.part('button', (button) =>
        button.on('click', ixLiveActivityMessage.ClickedDismiss()),
      ),
    };
  },
});

function phaseGlyph<M>(h: Html.H<M>, phase: IxActivityPhase) {
  const tones = {
    running: ixLiveActivity.glyphRunning,
    success: ixLiveActivity.glyphSuccess,
    error: ixLiveActivity.glyphError,
  } as const;
  const icons = {
    running: ixActivitySpinnerIcon,
    success: ixActivityCheckIcon,
    error: ixActivityAlertIcon,
  } as const;
  return h.span
    .attr('aria-hidden', 'true')
    .class(
      stylex.props(ixLiveActivity.glyphBox, tones[phase], phase === 'running' && ixLiveWeb.spinner)
        .className,
    )
    .children(Icon(h, { icon: icons[phase], size: 13, strokeWidth: 2 }));
}

export function IxLiveActivity<M>(h: Html.H<M>, options: IxLiveActivityOptions<M>) {
  const width = options.width ?? 300;
  const dismissLabel = options.dismissLabel ?? 'Dismiss activity';
  const label = options.label ?? 'Activity';
  const dismissible = options.onDismiss !== undefined;

  return IxLiveActivityControl(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      activity: options.activity,
      ...(options.expanded === undefined ? {} : { expanded: options.expanded }),
      defaultExpanded: options.defaultExpanded ?? false,
      dismissible,
    },
    onEmit: {
      ExpandedChanged: ({ expanded }) => options.onExpandedChange?.(expanded),
      Dismissed: () => options.onDismiss?.(),
      ActionClicked: () => options.onAction?.(),
    },
    view: (parts) => {
      const { activity } = options;
      const expanded = activity !== null && parts.expanded;
      const percent = activityPercent(activity);
      const spoken = describeActivityPhase(activity);
      let dataState: 'idle' | 'expanded' | 'compact' = 'idle';
      if (activity !== null) {
        dataState = expanded ? 'expanded' : 'compact';
      }

      return parts
        .region(
          h.div
            .attrs({
              role: 'region',
              'aria-label': label,
              'data-state': dataState,
            })
            .class(stylex.props(ixLiveActivity.region).className, options.className),
        )
        .children(
          activity === null
            ? null
            : h.div
                .class(stylex.props(ixLiveActivity.card, ixLiveWeb.cardShadow).className)
                .style(expanded ? { width: `${width}px` } : {})
                .children(
                  expanded
                    ? h.div.class(stylex.props(ixLiveActivity.expandedBody).className).children(
                        h.div.class(stylex.props(ixLiveActivity.expandedHeader).className).children(
                          parts
                            .toggle(
                              h.button
                                .attrs({
                                  type: 'button',
                                  'aria-expanded': 'true',
                                  'aria-label': `Collapse ${activity.title}`,
                                })
                                .class(
                                  stylex.props(
                                    ixLiveActivity.headerToggle,
                                    ixLiveWeb.interactive,
                                    ixLiveWeb.focusRing,
                                  ).className,
                                ),
                            )
                            .children(
                              phaseGlyph(h, activity.phase),
                              h.span
                                .class(
                                  stylex.props(ixLiveActivity.title, ixLiveWeb.truncate).className,
                                )
                                .children(activity.title),
                              h.span
                                .attr('aria-hidden', 'true')
                                .class(
                                  stylex.props(ixLiveActivity.caret, ixLiveWeb.caretExpanded)
                                    .className,
                                )
                                .children(
                                  Icon(h, {
                                    icon: ixActivityChevronIcon,
                                    size: 12,
                                    strokeWidth: 2,
                                  }),
                                ),
                            ),
                          activity.action
                            ? parts
                                .action(
                                  h.button
                                    .attrs({ type: 'button' })
                                    .class(
                                      stylex.props(
                                        ixLiveActivity.actionButton,
                                        ixLiveWeb.interactive,
                                        ixLiveWeb.actionHover,
                                      ).className,
                                    ),
                                )
                                .children(activity.action.label)
                            : null,
                          dismissible && activity.phase !== 'running'
                            ? parts
                                .dismiss(
                                  h.button
                                    .attrs({ type: 'button', 'aria-label': dismissLabel })
                                    .class(
                                      stylex.props(
                                        ixLiveActivity.dismissButton,
                                        ixLiveWeb.interactive,
                                        ixLiveWeb.dismissHover,
                                      ).className,
                                    ),
                                )
                                .children(
                                  Icon(h, { icon: ixActivityCloseIcon, size: 11, strokeWidth: 2 }),
                                )
                            : null,
                        ),
                        activity.detail
                          ? h.p
                              .class(
                                stylex.props(ixLiveActivity.detail, ixLiveWeb.truncate).className,
                              )
                              .children(activity.detail)
                          : null,
                        percent !== null && activity.phase !== 'error'
                          ? h.div
                              .class(stylex.props(ixLiveActivity.progressRow).className)
                              .children(
                                h.div
                                  .attrs({
                                    role: 'progressbar',
                                    'aria-valuenow': String(percent),
                                    'aria-valuemin': '0',
                                    'aria-valuemax': '100',
                                  })
                                  .class(stylex.props(ixLiveActivity.progressTrack).className)
                                  .children(
                                    h.span
                                      .attr('aria-hidden', 'true')
                                      .class(
                                        stylex.props(
                                          ixLiveActivity.progressFill,
                                          ixLiveWeb.progressFillMotion,
                                        ).className,
                                      )
                                      .style({ width: `${percent}%` }),
                                  ),
                                h.span
                                  .class(
                                    stylex.props(ixLiveActivity.progressValue, ixLiveWeb.tabular)
                                      .className,
                                  )
                                  .children(`${percent}%`),
                              )
                          : null,
                      )
                    : parts
                        .toggle(
                          h.button
                            .attrs({
                              type: 'button',
                              'aria-expanded': 'false',
                              'aria-label': `Expand ${activity.title}`,
                            })
                            .class(
                              stylex.props(
                                ixLiveActivity.compactButton,
                                ixLiveWeb.interactive,
                                ixLiveWeb.hoverSurface,
                                ixLiveWeb.focusRing,
                              ).className,
                            ),
                        )
                        .children(
                          phaseGlyph(h, activity.phase),
                          percent !== null && activity.phase === 'running'
                            ? h.span
                                .class(
                                  stylex.props(ixLiveActivity.compactPercent, ixLiveWeb.tabular)
                                    .className,
                                )
                                .children(activityCompactLabel(activity))
                            : h.span
                                .class(
                                  stylex.props(ixLiveActivity.compactTitle, ixLiveWeb.truncate)
                                    .className,
                                )
                                .children(activityCompactLabel(activity)),
                          h.span
                            .attr('aria-hidden', 'true')
                            .class(stylex.props(ixLiveActivity.caret).className)
                            .children(
                              Icon(h, { icon: ixActivityChevronIcon, size: 12, strokeWidth: 2 }),
                            ),
                        ),
                ),
          h.span
            .attrs({ role: 'status', 'aria-live': 'polite' })
            .class(stylex.props(ixLiveWeb.srOnly).className)
            .children(spoken),
        );
    },
  });
}
