import { CompromiseApi } from '@dawn.academy/compromise/Api';
import { Effect, Schema, String } from 'effect';
import * as HttpApiClient from 'effect/http-api/HttpApiClient';
import { Command, Http, Navigation, Url as FoldkitUrl } from 'foldkit';
import type { Runtime, Update } from 'foldkit';
import type { Document, HtmlBuilder } from 'foldkit/html';
import { defineMessageUnion } from 'foldkit/message';
import { defineTaggedUnion } from 'foldkit/schema';
import { modifyFields } from 'foldkit/struct';

import { AppRoute, homeRouter, pollRouter, urlToAppRoute } from './route';

// MODEL

const Creation = defineTaggedUnion({
  Editing: {},
  Creating: {},
  Created: { code: Schema.String },
  Failed: {},
});
type Creation = typeof Creation.Type;

const Lookup = defineTaggedUnion({
  Loading: {},
  Found: { allianceName: Schema.String },
  NoSuchPoll: {},
  Unavailable: {},
});
type Lookup = typeof Lookup.Type;

const Page = defineTaggedUnion({
  Home: { allianceName: Schema.String, creation: Creation },
  Poll: { code: Schema.String, lookup: Lookup },
  NotFound: { path: Schema.String },
});
type Page = typeof Page.Type;

export const Model = Schema.Struct({ page: Page });
export type Model = typeof Model.Type;

// MESSAGE

export const Message = defineMessageUnion({
  UpdatedAllianceName: { value: Schema.String },
  SubmittedCreatePoll: {},
  SucceededCreatePoll: { code: Schema.String },
  FailedCreatePoll: {},
  SucceededFetchPoll: { allianceName: Schema.String },
  FailedFetchPoll: { reason: Schema.Literals(['NoSuchPoll', 'Unavailable']) },
  ClickedLink: { request: Navigation.UrlRequest },
  ChangedUrl: { url: FoldkitUrl.Url },
  CompletedPushUrl: {},
  CompletedLoadUrl: {},
});
export type Message = typeof Message.Type;

// COMMAND

export const CreatePoll = Command.define('CreatePoll', {
  args: { allianceName: Schema.String },
  messages: [Message.SucceededCreatePoll, Message.FailedCreatePoll],
  execute: ({ allianceName }) =>
    Effect.gen(function* () {
      const client = yield* HttpApiClient.make(CompromiseApi);
      const { code } = yield* client.polls.createPoll({ payload: { allianceName } });
      return Message.SucceededCreatePoll({ code });
    }).pipe(
      Effect.catchCause(() => Effect.succeed(Message.FailedCreatePoll())),
      Effect.provide(Http.layer),
    ),
});

export const FetchPoll = Command.define('FetchPoll', {
  args: { code: Schema.String },
  messages: [Message.SucceededFetchPoll, Message.FailedFetchPoll],
  execute: ({ code }) =>
    Effect.gen(function* () {
      const client = yield* HttpApiClient.make(CompromiseApi);
      const { allianceName } = yield* client.polls.getPoll({ params: { code } });
      return Message.SucceededFetchPoll({ allianceName });
    }).pipe(
      Effect.catchTag('PollNotFound', () =>
        Effect.succeed(Message.FailedFetchPoll({ reason: 'NoSuchPoll' })),
      ),
      Effect.catchCause(() => Effect.succeed(Message.FailedFetchPoll({ reason: 'Unavailable' }))),
      Effect.provide(Http.layer),
    ),
});

export const PushUrl = Command.define('PushUrl', {
  args: { href: Schema.String },
  messages: [Message.CompletedPushUrl],
  execute: ({ href }) => Navigation.pushUrl(href).pipe(Effect.as(Message.CompletedPushUrl())),
});

export const LoadUrl = Command.define('LoadUrl', {
  args: { href: Schema.String },
  messages: [Message.CompletedLoadUrl],
  execute: ({ href }) => Navigation.load(href).pipe(Effect.as(Message.CompletedLoadUrl())),
});

// INIT

const pageForUrl = (url: FoldkitUrl.Url): Update.Return<Model, Message> =>
  AppRoute.match<Update.Return<Model, Message>>(urlToAppRoute(url), {
    Home: () => ({
      model: { page: Page.Home({ allianceName: '', creation: Creation.Editing() }) },
    }),
    Poll: ({ code }) => ({
      model: { page: Page.Poll({ code, lookup: Lookup.Loading() }) },
      commands: [FetchPoll({ code })],
    }),
    NotFound: ({ path }) => ({ model: { page: Page.NotFound({ path }) } }),
  });

export const init: Runtime.RoutingApplicationInit<Model, Message> = pageForUrl;

// UPDATE

const onHome = (model: Model, f: (home: Page & { _tag: 'Home' }) => Page): Model =>
  Page.match(model.page, {
    Home: (home) => ({ page: f(home) }),
    Poll: () => model,
    NotFound: () => model,
  });

const onPoll = (model: Model, f: (poll: Page & { _tag: 'Poll' }) => Page): Model =>
  Page.match(model.page, {
    Home: () => model,
    Poll: (poll) => ({ page: f(poll) }),
    NotFound: () => model,
  });

const submitCreatePoll = (model: Model): Update.Return<Model, Message> =>
  Page.match<Update.Return<Model, Message>>(model.page, {
    Home: (home) =>
      String.isEmpty(String.trim(home.allianceName)) || home.creation._tag === 'Creating'
        ? { model }
        : {
            model: {
              page: modifyFields(home, { creation: () => Creation.Creating() }),
            },
            commands: [CreatePoll({ allianceName: String.trim(home.allianceName) })],
          },
    Poll: () => ({ model }),
    NotFound: () => ({ model }),
  });

export const update = (model: Model, message: Message) =>
  Message.match<Update.Return<Model, Message>>(message, {
    UpdatedAllianceName: ({ value }) => ({
      model: onHome(model, (home) => modifyFields(home, { allianceName: () => value })),
    }),
    SubmittedCreatePoll: () => submitCreatePoll(model),
    SucceededCreatePoll: ({ code }) => ({
      model: onHome(model, (home) =>
        modifyFields(home, { creation: () => Creation.Created({ code }) }),
      ),
    }),
    FailedCreatePoll: () => ({
      model: onHome(model, (home) => modifyFields(home, { creation: () => Creation.Failed() })),
    }),
    SucceededFetchPoll: ({ allianceName }) => ({
      model: onPoll(model, (poll) =>
        modifyFields(poll, { lookup: () => Lookup.Found({ allianceName }) }),
      ),
    }),
    FailedFetchPoll: ({ reason }) => ({
      model: onPoll(model, (poll) =>
        modifyFields(poll, {
          lookup: () => (reason === 'NoSuchPoll' ? Lookup.NoSuchPoll() : Lookup.Unavailable()),
        }),
      ),
    }),
    ClickedLink: ({ request }) =>
      Navigation.UrlRequest.match(request, {
        Internal: ({ url }) => ({ model, commands: [PushUrl({ href: FoldkitUrl.toString(url) })] }),
        External: ({ href }) => ({ model, commands: [LoadUrl({ href })] }),
      }),
    ChangedUrl: ({ url }) => pageForUrl(url),
    CompletedPushUrl: () => ({ model }),
    CompletedLoadUrl: () => ({ model }),
  });

// VIEW

const linkStyle = 'text-blue-700 underline';
const buttonStyle = 'bg-black text-white px-4 py-2';

const creationView = (creation: Creation, h: HtmlBuilder<Message>) =>
  Creation.match(creation, {
    Editing: () => h.empty,
    Creating: () => h.p([], ['Creating poll…']),
    Created: ({ code }) => {
      const path = pollRouter.build({ code });
      return h.p(
        [],
        ['Poll created. Share this link: ', h.a([h.Href(path), h.Class(linkStyle)], [path])],
      );
    },
    Failed: () => h.p([h.Role('alert')], ['Could not create the poll. Try again.']),
  });

const homeView = (home: Page & { _tag: 'Home' }, h: HtmlBuilder<Message>) =>
  h.main(
    [h.Class('mx-auto flex max-w-md flex-col gap-4 p-6')],
    [
      h.h1([h.Class('text-2xl font-bold')], ['Create a poll']),
      h.form(
        [h.OnSubmit(Message.SubmittedCreatePoll()), h.Class('flex flex-col gap-2')],
        [
          h.label([h.For('alliance-name')], ['Alliance name']),
          h.input([
            h.Id('alliance-name'),
            h.Type('text'),
            h.Class('border p-2'),
            h.Value(home.allianceName),
            h.OnInput((value) => Message.UpdatedAllianceName({ value })),
          ]),
          h.button([h.Type('submit'), h.Class(buttonStyle)], ['Create poll']),
        ],
      ),
      creationView(home.creation, h),
    ],
  );

const lookupView = (lookup: Lookup, h: HtmlBuilder<Message>) =>
  Lookup.match(lookup, {
    Loading: () => h.p([], ['Loading…']),
    Found: ({ allianceName }) => h.h1([h.Class('text-2xl font-bold')], [allianceName]),
    NoSuchPoll: () =>
      h.div(
        [],
        [
          h.h1([h.Class('text-2xl font-bold')], ['No such poll']),
          h.a([h.Href(homeRouter.build()), h.Class(linkStyle)], ['Create a poll']),
        ],
      ),
    Unavailable: () => h.p([h.Role('alert')], ['Could not load the poll. Try again later.']),
  });

const pageView = (page: Page, h: HtmlBuilder<Message>) =>
  Page.match(page, {
    Home: (home) => homeView(home, h),
    Poll: ({ lookup }) =>
      h.main([h.Class('mx-auto flex max-w-md flex-col gap-4 p-6')], [lookupView(lookup, h)]),
    NotFound: () =>
      h.main(
        [h.Class('mx-auto flex max-w-md flex-col gap-4 p-6')],
        [
          h.h1([h.Class('text-2xl font-bold')], ['Page not found']),
          h.a([h.Href(homeRouter.build()), h.Class(linkStyle)], ['Create a poll']),
        ],
      ),
  });

export const view = (model: Model, h: HtmlBuilder<Message>): Document => ({
  title: 'compromise',
  lang: 'en',
  body: pageView(model.page, h),
});
