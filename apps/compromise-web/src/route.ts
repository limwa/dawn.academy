import { pipe, Schema } from 'effect';
import { Route } from 'foldkit';

export const AppRoute = Route.defineRouteUnion({
  Home: {},
  Privacy: {},
  Poll: { code: Schema.String },
  Manage: { code: Schema.String, key: Schema.String },
  NotFound: { path: Schema.String },
});
export type AppRoute = typeof AppRoute.Type;

export const homeRouter = pipe(Route.root, Route.mapTo(AppRoute.Home));

export const pollRouter = pipe(
  Route.literal('poll'),
  Route.slash(Route.string('code')),
  Route.mapTo(AppRoute.Poll),
);

export const privacyRouter = pipe(Route.literal('privacy'), Route.mapTo(AppRoute.Privacy));

export const manageRouter = pipe(
  Route.literal('poll'),
  Route.slash(Route.string('code')),
  Route.slash(Route.literal('manage')),
  Route.query(Schema.Struct({ key: Schema.String })),
  Route.mapTo(AppRoute.Manage),
);

export const urlToAppRoute = Route.parseUrlWithFallback(
  Route.oneOf(manageRouter, pollRouter, privacyRouter, homeRouter),
  AppRoute.NotFound,
);
