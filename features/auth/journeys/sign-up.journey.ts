/**
 * sign-up: A visitor creates an account, sees validation on a weak password, signs out, and sees duplicate-email refusal.
 * State: retained
 * Contract: none (UI only)
 * Actor and platform: a visitor, web.
 * Entry: the home route /, then Sign up.
 * Isolation and cleanup: each run generates a unique email address via email().
 * Budget: 45 s
 * Proof: visible validation alert, signed-in state after real BetterAuth registration, and duplicate-email refusal after sign-out.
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
  open,
  see,
  tap,
  text,
  webOnly,
} from '@repo/journeys/testing/steps';

const axe = 'axe reads a web page';

export const signUp = journey(
  'a visitor creates an account and sees weak-password and duplicate-email refusals',
  [
    open('/'),
    see(button('Sign up')),
    tap(button('Sign up')),
    see(heading('Create account', 1)),
    webOnly(accessible('sign-up form'), axe),
    fill(field('Name'), 'Ada Lovelace'),
    email(field('Email')),
    fill(field('Password'), 'short'),
    tap(button('Create account')),
    see(text('Password must be at least 8 characters.')),
    fill(field('Password'), 'correct-horse-battery-staple'),
    tap(button('Create account')),
    see(heading('Signed in', 1)),
    see(button('Sign out')),
    tap(button('Sign out')),
    see(heading('Create account', 1)),
    fill(field('Name'), 'Ada Duplicate'),
    email(field('Email')),
    fill(field('Password'), 'correct-horse-battery-staple'),
    tap(button('Create account')),
    see(text('User already exists. Use another email.')),
  ],
);
