import type { GithubStarsOptions } from '@repo/design-system/ui/github-stars-options';
import {
  deriveGithubStars,
  githubMarkIcon,
  githubStarsEvents,
  githubStarsInit,
  githubStarsMessage,
  githubStarsSpec,
  starIcon,
  toggleGithubStars,
} from '@repo/design-system/ui/github-stars-state';
import { githubStars } from '@repo/design-system/ui/styles/micro-craft';
import { Icon } from '@repo/design-system/ui/web/icon';
import { microCraftWeb } from '@repo/design-system/ui/web/internal/micro-craft.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const GithubStarsControl = Html.component(githubStarsSpec).make({
  init: ($) => githubStarsInit($.props),
  update: {
    Pressed: ($) => {
      const next = toggleGithubStars($.model);
      return $.evolve(next).emit(githubStarsEvents.Toggled({ starred: next.starred }));
    },
  },
  parts: (p, model) => ({
    ...deriveGithubStars(p.props, model),
    button: p.part('button', (button) => button.on('click', () => githubStarsMessage.Pressed())),
  }),
});

export function GithubStars<M>(h: Html.H<M>, options: GithubStarsOptions<M>) {
  return GithubStarsControl(h, {
    key: options.key,
    props: {
      repo: options.repo,
      initialCount: options.count ?? 0,
      initialStarred: options.starred ?? false,
      label: options.label ?? 'Star',
      activeLabel: options.activeLabel ?? 'Starred',
    },
    onEmit: {
      Toggled: ({ starred }) => options.onToggle?.(starred),
    },
    view: (parts) =>
      h.span
        .attr('data-slot', 'github-stars')
        .class(stylex.props(githubStars.root).className, options.className)
        .children(
          parts
            .button(
              h.button
                .attrs({
                  type: 'button',
                  'aria-pressed': parts.starred ? 'true' : 'false',
                  'aria-label': parts.name,
                })
                .class(
                  stylex.props(
                    githubStars.button,
                    microCraftWeb.interactive,
                    parts.starred && githubStars.buttonStarred,
                  ).className,
                ),
            )
            .children(
              h.span
                .key('mark')
                .attr('aria-hidden', 'true')
                .class(stylex.props(githubStars.iconBox).className)
                .children(Icon(h, { icon: githubMarkIcon, size: 16 })),
              h.span
                .key('label')
                .attr('aria-hidden', 'true')
                .class(stylex.props(githubStars.label).className)
                .children(parts.visibleLabel),
              h.span
                .key('star')
                .attr('aria-hidden', 'true')
                .class(
                  stylex.props(
                    githubStars.iconBox,
                    githubStars.star,
                    microCraftWeb.starSpring,
                    parts.starred && githubStars.starActive,
                    parts.starred && microCraftWeb.starPressed,
                  ).className,
                )
                .children(Icon(h, { icon: starIcon(parts.starred), size: 16 })),
            ),
          h.span
            .key('count')
            .attr('aria-hidden', 'true')
            .class(
              stylex.props(
                githubStars.count,
                microCraftWeb.tabular,
                parts.starred && githubStars.countStarred,
              ).className,
            )
            .children(parts.short),
          h.span
            .key('status')
            .attrs({ role: 'status', 'aria-live': 'polite' })
            .class(stylex.props(microCraftWeb.srOnly).className)
            .children(parts.status),
        ),
  });
}
