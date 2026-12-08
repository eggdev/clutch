/**
 * sign-in: A user signs out, sees a wrong-password refusal, signs back in, and keeps their session across a reload.
 * State: retained
 * Contract: none (UI only)
 * Actor and platform: a registered user, web.
 * Entry: the home route /, creating a fresh user then signing in.
 * Isolation and cleanup: each run generates a unique email address via email().
 * Budget: 45 s
 * Proof: real BetterAuth sign-out, invalid-password alert, valid sign-in, session persistence across page reload, and a screenshot of each screen.
 * Limits: web browser only; relies on the starter's SQLite BetterAuth database.
 */
import { journey } from '@repo/journeys/testing/journey';
import {
  accessible,
  button,
  email,
  field,
  fill,
  heading,
  open,
  see,
  shot,
  tap,
  text,
  webOnly,
} from '@repo/journeys/testing/steps';

const axe = 'axe reads a web page';

/** Hides the email that each run makes, so a shot shows the same field on every run. */
const runEmail = 'input[type="email"] { color: transparent !important; }';

export const signIn = journey(
  'a user signs out, sees wrong-password refusal, signs in, and keeps the session on reload',
  [
    open('/'),
    see(button('Sign up')),
    shot('landing'),
    tap(button('Sign up')),
    see(heading('Create account', 1)),
    fill(field('Name'), 'Grace Hopper'),
    email(field('Email')),
    fill(field('Password'), 'correct-horse-battery-staple'),
    tap(button('Create account')),
    see(heading('Signed in', 1)),
    tap(button('Sign out')),
    see(button('Sign in')),
    tap(button('Sign in')),
    see(heading('Sign in', 1)),
    webOnly(accessible('sign-in form'), axe),
    shot('sign-in', { style: runEmail }),
    email(field('Email')),
    fill(field('Password'), 'wrong-password-123'),
    tap(button('Sign in')),
    see(text('Invalid email or password')),
    shot('sign-in-wrong-password', { style: runEmail }),
    fill(field('Password'), 'correct-horse-battery-staple'),
    tap(button('Sign in')),
    see(heading('Signed in', 1)),
    see(button('Sign out')),
    open('/sign-in'),
    see(heading('Signed in', 1)),
    see(button('Sign out')),
  ],
);
