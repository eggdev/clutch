import { LOGIN_BRAND, LOGIN_QUOTE } from '@repo/design-system/fixtures/login';
import { BlockLogin } from '@repo/design-system/ui/web/block-login';
import type { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

/** Each layout on screen, with the code step, a refusal and a pending sign-up among them. */
export function galleryBlockLogin<M>(h: Html.H<M>) {
  const brand = { brandName: LOGIN_BRAND, quote: LOGIN_QUOTE };
  return {
    'block-login': () =>
      blockStates(
        h,
        BlockLogin(h, { key: 'login-code', layout: 'code' }),
        BlockLogin(h, {
          key: 'login-centred',
          layout: 'centred',
          error: 'That email and password do not match. Check them and try again.',
        }),
        BlockLogin(h, {
          key: 'login-split',
          layout: 'split',
          ...brand,
          codeSentTo: 'ada@fernhill.org',
          resendInSeconds: 24,
        }),
        BlockLogin(h, { key: 'login-immersive', layout: 'immersive' }),
        BlockLogin(h, { key: 'login-signup', layout: 'signup', pending: 'signup' }),
      ),
  };
}
