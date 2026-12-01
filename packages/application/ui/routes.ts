import { Route } from '@effect/ui';
import { Schema } from 'effect';

export const AppRoute = Route.union({
  Home: Route.make('/'),
  Notes: Route.make('/notes', { search: { space: Schema.optional(Schema.String) } }),
  NotFound: Route.make('/*'),
});
