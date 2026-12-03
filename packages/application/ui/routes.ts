import { Schema } from 'effect';
import { Route } from 'effect/ui';

export const AppRoute = Route.union({
  Home: Route.make('/'),
  Notes: Route.make('/notes', { search: { space: Schema.optional(Schema.String) } }),
  SignIn: Route.make('/sign-in'),
  SignUp: Route.make('/sign-up'),
  NotFound: Route.make('/*'),
});
