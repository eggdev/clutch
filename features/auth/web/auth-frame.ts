import type { AuthMode } from '@features/auth/model/auth';
import { AppRoute } from '@repo/application/ui/routes';
import { Button } from '@repo/design-system/ui/web/button';
import { Card, CardContent, CardDescription, CardHeader } from '@repo/design-system/ui/web/card';
import { Skeleton } from '@repo/design-system/ui/web/skeleton';
import { H1 } from '@repo/design-system/ui/web/typography';
import type { Html } from 'effect/ui/html';

/** The title of an auth screen. */
export const authTitle = (mode: AuthMode) => (mode === 'sign-up' ? 'Create account' : 'Sign in');

/** The line under the title of an auth screen. */
export const authDescription = (mode: AuthMode) =>
  mode === 'sign-up'
    ? 'Create an account to sync your workspace across devices.'
    : 'Sign in with your email and password to continue.';

/** The link under the card to the other auth screen. */
export const authSwitch = <M>(h: Html.H<M>, mode: AuthMode) =>
  h.div.class('flex items-center gap-1 text-caption text-fg-muted').children(
    mode === 'sign-up' ? 'Already have an account?' : 'Need an account?',
    Button(h, {
      label: mode === 'sign-up' ? 'Sign in' : 'Sign up',
      variant: 'link',
      size: 'sm',
      element: h.a.attr(
        'href',
        mode === 'sign-up' ? AppRoute.SignIn.href() : AppRoute.SignUp.href(),
      ),
    }),
  );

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
 * The auth screen while its code or the session check loads: the title, the
 * line under it and the switch link are already known, and each field is a
 * skeleton of its height, so the form replaces it without moving the column.
 */
export const authLoading = <M>(h: Html.H<M>, mode: AuthMode) =>
  authCanvas(h).children(
    h.div
      .attr('aria-busy', 'true')
      .class('flex w-full max-w-md flex-col items-center gap-6')
      .children(
        h.span.attr('role', 'status').class('sr-only').children('Loading…'),
        brandMark(h),
        Card(h, { className: 'w-full' }).children(
          CardHeader(h).children(
            H1(h).children(authTitle(mode)),
            CardDescription(h).children(authDescription(mode)),
          ),
          CardContent(h).children(
            h.div
              .class('flex flex-col gap-4')
              .children(
                mode === 'sign-up' && block(h, 'h-14', 'flex-1'),
                block(h, 'h-14', 'flex-1'),
                mode === 'sign-up'
                  ? h.div
                      .class('flex flex-col gap-2')
                      .children(block(h, 'h-14', 'flex-1'), block(h, 'h-4', 'w-40'))
                  : block(h, 'h-14', 'flex-1'),
                block(h, 'h-9', 'flex-1'),
              ),
          ),
        ),
        authSwitch(h, mode),
      ),
  );
