import { Schema } from 'effect';
import { Route } from 'effect/ui';

export const AppRoute = Route.union({
  Home: Route.make('/'),
  Notes: Route.make('/notes', { search: { space: Schema.optional(Schema.String) } }),
  NotFound: Route.make('/*'),
});
