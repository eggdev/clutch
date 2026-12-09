import { statCardLabels, statCardValue } from '@repo/design-system/ui/stat-card-options';
import type { StatCardOptions } from '@repo/design-system/ui/stat-card-options';
import { statCard } from '@repo/design-system/ui/styles/stat-card';
import { Icon } from '@repo/design-system/ui/web/icon';
import { dataError } from '@repo/design-system/ui/web/internal/data-state';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import { Skeleton } from '@repo/design-system/ui/web/skeleton';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide';

const trendIcons = { up: ArrowUpRight, down: ArrowDownRight, neutral: Minus } as const;

/**
 * One metric: its label, its value, and an optional change with an arrow and
 * a spoken trend, so the direction is not told by color alone. A number
 * prints in `locale`; `loading` holds the value's place with a placeholder,
 * and `error` says why the value is missing, with Retry when `onRetry` is passed.
 */
export function StatCard<M>(h: Html.H<M>, options: StatCardOptions<M>) {
  const labels = { ...statCardLabels, ...options.labels };
  const loading = options.status === 'loading';
  const failed = options.status === 'error';
  const value = () => {
    if (loading) {
      return h.span.children(
        Skeleton(h, { className: stylex.props(statCard.valueSkeleton).className }),
        h.span.class(stylex.props(a11y.hidden).className).children(labels.loading),
      );
    }
    return failed
      ? dataError(h, {
          message: options.errorMessage ?? labels.error,
          retryLabel: labels.retry,
          onRetry: options.onRetry?.(),
        })
      : h.span
          .class(stylex.props(statCard.value).className)
          .children(statCardValue(options.value, options.locale));
  };
  return h.div
    .attr('aria-busy', loading ? 'true' : undefined)
    .class(stylex.props(statCard.root).className, options.className)
    .children(
      h.div
        .class(stylex.props(statCard.content).className)
        .children(
          h.div
            .class(stylex.props(statCard.row).className)
            .children(
              h.div
                .class(stylex.props(statCard.text).className)
                .children(
                  h.span.class(stylex.props(statCard.label).className).children(options.label),
                  value(),
                ),
              options.icon
                ? h.div
                    .class(stylex.props(statCard.icon).className)
                    .children(Icon(h, { icon: options.icon, size: 16 }))
                : null,
            ),
          !loading && !failed && (options.change || options.description)
            ? h.div
                .class(stylex.props(statCard.details).className)
                .children(
                  options.change
                    ? h.span
                        .class(
                          stylex.props(statCard.change, statCard[options.change.trend]).className,
                        )
                        .children(
                          Icon(h, { icon: trendIcons[options.change.trend], size: 12 }),
                          h.span
                            .class(stylex.props(a11y.hidden).className)
                            .children(`${labels[options.change.trend]} `),
                          statCardValue(options.change.value, options.locale),
                        )
                    : null,
                  options.description
                    ? h.span
                        .class(stylex.props(statCard.description).className)
                        .children(options.description)
                    : null,
                )
            : null,
        ),
    );
}
