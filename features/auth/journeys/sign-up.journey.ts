/**
 * sign-up: A visitor creates an account, sees validation on a weak password, signs out, and sees duplicate-email refusal.
 * State: retained
 * Contract: none (UI only)
 * Actor and platform: a visitor, web.
 * Entry: the home route /, then Sign up.
 * Isolation and cleanup: each run generates a unique email address via email().
 * Budget: 45 s
 * Proof: visible validation alert, signed-in state after real BetterAuth registration, duplicate-email refusal after sign-out, and a screenshot of each screen.
 * Limits: web browser only; email verification is not enabled in the default starter.
 */
import { journey } from '@repo/journeys/testing/journey';
import {
  accessible,
  button,
  email,
  field,
  fill,
  heading,
  link,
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
/** Hides the signed-in account's email, which each run makes, and keeps its space. */
const runAccount = 'main .break-all { visibility: hidden !important; }';

export const signUp = journey(
  'a visitor creates an account and sees weak-password and duplicate-email refusals',
  [
    open('/'),
    see(link('Sign up')),
    tap(link('Sign up')),
    see(heading('Create account', 1)),
    webOnly(accessible('sign-up form'), axe),
    shot('sign-up'),
    fill(field('Name'), 'Ada Lovelace'),
    email(field('Email')),
    fill(field('Password'), 'short'),
    tap(button('Create account')),
    see(text('Use at least 8 characters for your password.')),
    shot('sign-up-weak-password', { style: runEmail }),
    fill(field('Password'), 'correct-horse-battery-staple'),
    tap(button('Create account')),
    see(heading('Signed in', 1)),
    see(button('Sign out')),
    shot('signed-in', { style: runAccount }),
    tap(button('Sign out')),
    see(heading('Create account', 1)),
    fill(field('Name'), 'Ada Duplicate'),
    email(field('Email')),
    fill(field('Password'), 'correct-horse-battery-staple'),
    tap(button('Create account')),
    see(text('User already exists. Use another email.')),
    shot('sign-up-duplicate-email', { style: runEmail }),
  ],
);
