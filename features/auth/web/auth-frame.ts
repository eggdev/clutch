import type { AuthMode } from '@features/auth/model/auth';
import { Card, CardContent, CardHeader } from '@repo/design-system/ui/web/card';
import { Skeleton } from '@repo/design-system/ui/web/skeleton';
import { H1 } from '@repo/design-system/ui/web/typography';
import type { Html } from 'effect/ui/html';

/** The title of an auth screen. */
export const authTitle = (mode: AuthMode) => (mode === 'sign-up' ? 'Create account' : 'Sign in');

export const brandMark = <M>(h: Html.H<M>) =>
  h.a
    .attr('href', '/')
    .class(
      'inline-flex items-center gap-2 rounded-control text-label font-semibold text-fg focus-visible:shadow-focus',
    )
    .children(
      h.span.attr('aria-hidden', 'true').class('inline-block size-2.5 rounded-pill bg-accent'),
      'Clutch',
    );

/** The canvas of a focused auth flow: the brand mark over one centered column. */
export const authCanvas = <M>(h: Html.H<M>) =>
  h.main.class('flex min-h-dvh flex-col items-center justify-center bg-bg px-4 py-12');

/** A skeleton block: `height` on its row, `width` on the block, so the block stays a layout child. */
const block = <M>(h: Html.H<M>, height: string, width: string) =>
  h.div.class(`flex ${height}`).children(Skeleton(h, { className: width }));

/**
 * The auth card in the shape of its form, while the screen's code or the
 * session check loads, so the form replaces it without a shift.
 */
export const authLoading = <M>(h: Html.H<M>, mode: AuthMode) =>
  authCanvas(h).children(
    h.div
      .attr('role', 'status')
      .class('flex w-full max-w-md flex-col items-center gap-6')
      .children(
        h.span.class('sr-only').children('Loading…'),
        brandMark(h),
        Card(h, { className: 'w-full' }).children(
          CardHeader(h).children(
            H1(h).children(authTitle(mode)),
            block(h, 'h-5', 'w-64 max-w-full'),
          ),
          CardContent(h).children(
            h.div
              .class('flex flex-col gap-4')
              .children(
                mode === 'sign-up' && block(h, 'h-16', 'flex-1'),
                block(h, 'h-16', 'flex-1'),
                block(h, 'h-16', 'flex-1'),
                block(h, 'h-9', 'flex-1'),
              ),
          ),
        ),
      ),
  );
