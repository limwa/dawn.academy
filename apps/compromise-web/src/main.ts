import { CompromiseApi, pinHeader, RosterEntry } from '@dawn.academy/compromise/Api';
import { PollInputProblem, validatePollInput } from '@dawn.academy/compromise/PollInput';
import { Array, Effect, Match, Option, Schema } from 'effect';
import * as HttpApiClient from 'effect/http-api/HttpApiClient';
import * as HttpClient from 'effect/http/HttpClient';
import * as HttpClientRequest from 'effect/http/HttpClientRequest';
import { Command, Http, Navigation, Url as FoldkitUrl } from 'foldkit';
import type { Runtime, Update } from 'foldkit';
import type { Document, Html, HtmlBuilder } from 'foldkit/html';
import { defineMessageUnion } from 'foldkit/message';
import { defineTaggedUnion } from 'foldkit/schema';
import { modifyFields } from 'foldkit/struct';

import { Language, catalogues, directionOf, fallbackLanguage, type Messages } from './Catalogue';
import { forgetPin, readPin, savePin } from './PinStore';
import { AppRoute, homeRouter, manageRouter, pollRouter, urlToAppRoute } from './route';

// MODEL

const Creation = defineTaggedUnion({
  Editing: {},
  Creating: {},
  Rejected: { problems: Schema.Array(PollInputProblem) },
  Created: { code: Schema.String, managementKey: Schema.String },
  Failed: {},
});
type Creation = typeof Creation.Type;

/** What the PIN prompt says above the field. */
const PinNotice = Schema.Literals(['None', 'Wrong', 'Changed']);

/**
 * A poll link shows nothing about the poll until its PIN is accepted: no alliance name, no roster.
 * `Found` is the only state that holds any of it, and it holds the PIN that earned it, which every
 * later player request sends.
 */
const Lookup = defineTaggedUnion({
  /** Reading the PIN this browser remembers for the poll. */
  CheckingStoredPin: {},
  AskingPin: { pin: Schema.String, notice: PinNotice },
  /** A PIN is with the server. `remembered` is true when the browser already held it. */
  Opening: { pin: Schema.String, remembered: Schema.Boolean },
  Found: {
    allianceName: Schema.String,
    roster: Schema.Array(RosterEntry),
    responseCount: Schema.Number,
    search: Schema.String,
    pin: Schema.String,
  },
  NoSuchPoll: {},
  Unavailable: {},
});
type Lookup = typeof Lookup.Type;

const Page = defineTaggedUnion({
  Home: {
    allianceName: Schema.String,
    roster: Schema.String,
    pin: Schema.String,
    creation: Creation,
  },
  Poll: { code: Schema.String, lookup: Lookup },
  Manage: { code: Schema.String, key: Schema.String },
  NotFound: { path: Schema.String },
});
type Page = typeof Page.Type;

export const Model = Schema.Struct({
  /** Every visible text comes from the catalogue of this language. */
  language: Language,
  /** Where the app is served, for showing links in full. */
  origin: Schema.String,
  page: Page,
});
export type Model = typeof Model.Type;

// MESSAGE

export const Message = defineMessageUnion({
  UpdatedAllianceName: { value: Schema.String },
  UpdatedRoster: { value: Schema.String },
  UpdatedPin: { value: Schema.String },
  SubmittedCreatePoll: {},
  SucceededCreatePoll: { code: Schema.String, managementKey: Schema.String },
  RejectedCreatePoll: { problems: Schema.Array(PollInputProblem) },
  FailedCreatePoll: {},
  SucceededFetchPoll: {
    allianceName: Schema.String,
    roster: Schema.Array(RosterEntry),
    responseCount: Schema.Number,
  },
  FailedFetchPoll: { reason: Schema.Literals(['WrongPin', 'NoSuchPoll', 'Unavailable']) },
  LoadedStoredPin: { pin: Schema.Option(Schema.String) },
  UpdatedPinAttempt: { value: Schema.String },
  SubmittedPin: {},
  CompletedSavePin: {},
  CompletedForgetPin: {},
  UpdatedSearch: { value: Schema.String },
  ClickedLink: { request: Navigation.UrlRequest },
  ChangedUrl: { url: FoldkitUrl.Url },
  CompletedPushUrl: {},
  CompletedLoadUrl: {},
});
export type Message = typeof Message.Type;

// COMMAND

export const CreatePoll = Command.define('CreatePoll', {
  args: { allianceName: Schema.String, roster: Schema.String, pin: Schema.String },
  messages: [Message.SucceededCreatePoll, Message.RejectedCreatePoll, Message.FailedCreatePoll],
  execute: (payload) =>
    Effect.gen(function* () {
      const client = yield* HttpApiClient.make(CompromiseApi);
      const { code, managementKey } = yield* client.polls.createPoll({ payload });
      return Message.SucceededCreatePoll({ code, managementKey });
    }).pipe(
      Effect.catchTag('InvalidPollInput', ({ problems }) =>
        Effect.succeed(Message.RejectedCreatePoll({ problems })),
      ),
      Effect.catchCause(() => Effect.succeed(Message.FailedCreatePoll())),
      Effect.provide(Http.layer),
    ),
});

export const ReadStoredPin = Command.define('ReadStoredPin', {
  args: { code: Schema.String },
  messages: [Message.LoadedStoredPin],
  execute: ({ code }) =>
    readPin(code).pipe(
      Effect.map((pin) =>
        Message.LoadedStoredPin({ pin: pin === undefined ? Option.none() : Option.some(pin) }),
      ),
    ),
});

export const SavePin = Command.define('SavePin', {
  args: { code: Schema.String, pin: Schema.String },
  messages: [Message.CompletedSavePin],
  execute: ({ code, pin }) => savePin(code, pin).pipe(Effect.as(Message.CompletedSavePin())),
});

export const ForgetPin = Command.define('ForgetPin', {
  args: { code: Schema.String },
  messages: [Message.CompletedForgetPin],
  execute: ({ code }) => forgetPin(code).pipe(Effect.as(Message.CompletedForgetPin())),
});

/**
 * Every player request carries the PIN, in `pinHeader`: the server keeps no sessions. A later
 * player endpoint's Command builds its client the same way, through `playerClient`.
 */
const playerClient = (pin: string) =>
  HttpApiClient.make(CompromiseApi, {
    transformClient: HttpClient.mapRequest(HttpClientRequest.setHeader(pinHeader, pin)),
  });

export const FetchPoll = Command.define('FetchPoll', {
  args: { code: Schema.String, pin: Schema.String },
  messages: [Message.SucceededFetchPoll, Message.FailedFetchPoll],
  execute: ({ code, pin }) =>
    Effect.gen(function* () {
      const client = yield* playerClient(pin);
      const { allianceName, roster, responseCount } = yield* client.player.getPoll({
        params: { code },
      });
      return Message.SucceededFetchPoll({ allianceName, roster, responseCount });
    }).pipe(
      Effect.catchTag('WrongPin', () =>
        Effect.succeed(Message.FailedFetchPoll({ reason: 'WrongPin' })),
      ),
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

const originOf = (url: FoldkitUrl.Url): string =>
  `${url.protocol}//${url.host}${Option.match(url.port, { onNone: () => '', onSome: (port) => `:${port}` })}`;

const pageForUrl = (
  url: FoldkitUrl.Url,
  language: Language,
  origin: string,
): Update.Return<Model, Message> =>
  AppRoute.match<Update.Return<Model, Message>>(urlToAppRoute(url), {
    Home: () => ({
      model: {
        language,
        origin,
        page: Page.Home({
          allianceName: '',
          roster: '',
          pin: '',
          creation: Creation.Editing(),
        }),
      },
    }),
    Poll: ({ code }) => ({
      model: { language, origin, page: Page.Poll({ code, lookup: Lookup.CheckingStoredPin() }) },
      commands: [ReadStoredPin({ code })],
    }),
    Manage: ({ code, key }) => ({
      model: { language, origin, page: Page.Manage({ code, key }) },
    }),
    NotFound: ({ path }) => ({ model: { language, origin, page: Page.NotFound({ path }) } }),
  });

export const init: Runtime.RoutingApplicationInit<Model, Message> = (url) =>
  pageForUrl(url, fallbackLanguage, originOf(url));

// UPDATE

const onHome = (model: Model, f: (home: Page & { _tag: 'Home' }) => Page): Model =>
  Page.match(model.page, {
    Home: (home) => modifyFields(model, { page: () => f(home) }),
    Poll: () => model,
    Manage: () => model,
    NotFound: () => model,
  });

const onFound = (model: Model, f: (found: Lookup & { _tag: 'Found' }) => Lookup): Model =>
  Page.match(model.page, {
    Home: () => model,
    Poll: (poll) =>
      modifyFields(model, {
        page: () =>
          modifyFields(poll, {
            lookup: () =>
              Lookup.match(poll.lookup, {
                CheckingStoredPin: () => poll.lookup,
                AskingPin: () => poll.lookup,
                Opening: () => poll.lookup,
                Found: f,
                NoSuchPoll: () => poll.lookup,
                Unavailable: () => poll.lookup,
              }),
          }),
      }),
    Manage: () => model,
    NotFound: () => model,
  });

/** Runs `f` on the poll page's code and lookup. Anywhere else there is nothing to do. */
const onLookup = (
  model: Model,
  f: (code: string, lookup: Lookup) => Update.Return<Model, Message>,
): Update.Return<Model, Message> =>
  Page.match<Update.Return<Model, Message>>(model.page, {
    Home: () => ({ model }),
    Poll: ({ code, lookup }) => f(code, lookup),
    Manage: () => ({ model }),
    NotFound: () => ({ model }),
  });

const setLookup = (model: Model, lookup: Lookup): Model =>
  Page.match(model.page, {
    Home: () => model,
    Poll: (poll) =>
      modifyFields(model, { page: () => modifyFields(poll, { lookup: () => lookup }) }),
    Manage: () => model,
    NotFound: () => model,
  });

/** The PIN is typed and with the server. */
const openWith = (model: Model, code: string, pin: string, remembered: boolean) => ({
  model: setLookup(model, Lookup.Opening({ pin, remembered })),
  commands: [FetchPoll({ code, pin })],
});

const loadedStoredPin = (
  model: Model,
  stored: Option.Option<string>,
): Update.Return<Model, Message> =>
  onLookup(model, (code, lookup) =>
    Lookup.match<Update.Return<Model, Message>>(lookup, {
      CheckingStoredPin: () =>
        Option.match(stored, {
          onNone: () => ({
            model: setLookup(model, Lookup.AskingPin({ pin: '', notice: 'None' })),
          }),
          onSome: (pin) => openWith(model, code, pin, true),
        }),
      AskingPin: () => ({ model }),
      Opening: () => ({ model }),
      Found: () => ({ model }),
      NoSuchPoll: () => ({ model }),
      Unavailable: () => ({ model }),
    }),
  );

const submittedPin = (model: Model): Update.Return<Model, Message> =>
  onLookup(model, (code, lookup) =>
    Lookup.match<Update.Return<Model, Message>>(lookup, {
      CheckingStoredPin: () => ({ model }),
      AskingPin: ({ pin }) =>
        pin.trim() === '' ? { model } : openWith(model, code, pin.trim(), false),
      Opening: () => ({ model }),
      Found: () => ({ model }),
      NoSuchPoll: () => ({ model }),
      Unavailable: () => ({ model }),
    }),
  );

const succeededFetchPoll = (
  model: Model,
  poll: { allianceName: string; roster: ReadonlyArray<RosterEntry>; responseCount: number },
): Update.Return<Model, Message> =>
  onLookup(model, (code, lookup) =>
    Lookup.match<Update.Return<Model, Message>>(lookup, {
      CheckingStoredPin: () => ({ model }),
      AskingPin: () => ({ model }),
      Opening: ({ pin, remembered }) => ({
        model: setLookup(model, Lookup.Found({ ...poll, search: '', pin })),
        // A PIN is remembered only once the poll has accepted it.
        commands: remembered ? [] : [SavePin({ code, pin })],
      }),
      Found: () => ({ model }),
      NoSuchPoll: () => ({ model }),
      Unavailable: () => ({ model }),
    }),
  );

const failedFetchPoll = (
  model: Model,
  reason: 'WrongPin' | 'NoSuchPoll' | 'Unavailable',
): Update.Return<Model, Message> =>
  onLookup(model, (code, lookup) =>
    Lookup.match<Update.Return<Model, Message>>(lookup, {
      CheckingStoredPin: () => ({ model }),
      AskingPin: () => ({ model }),
      Opening: ({ pin, remembered }) => {
        if (reason === 'NoSuchPoll') return { model: setLookup(model, Lookup.NoSuchPoll()) };
        if (reason === 'Unavailable') return { model: setLookup(model, Lookup.Unavailable()) };
        // The PIN that used to work does not any more: it was changed. Back to the prompt.
        return remembered
          ? {
              model: setLookup(model, Lookup.AskingPin({ pin: '', notice: 'Changed' })),
              commands: [ForgetPin({ code })],
            }
          : { model: setLookup(model, Lookup.AskingPin({ pin, notice: 'Wrong' })) };
      },
      Found: () => ({ model }),
      NoSuchPoll: () => ({ model }),
      Unavailable: () => ({ model }),
    }),
  );

const setCreation = (model: Model, creation: Creation): Model =>
  onHome(model, (home) => modifyFields(home, { creation: () => creation }));

const submitCreatePoll = (model: Model): Update.Return<Model, Message> =>
  Page.match<Update.Return<Model, Message>>(model.page, {
    Home: (home) => {
      if (home.creation._tag === 'Creating') return { model };
      const result = validatePollInput(home);
      return result._tag === 'Invalid'
        ? { model: setCreation(model, Creation.Rejected({ problems: result.problems })) }
        : {
            model: setCreation(model, Creation.Creating()),
            // The server checks the rules again, so it gets the input as typed.
            commands: [
              CreatePoll({
                allianceName: home.allianceName,
                roster: home.roster,
                pin: home.pin,
              }),
            ],
          };
    },
    Poll: () => ({ model }),
    Manage: () => ({ model }),
    NotFound: () => ({ model }),
  });

export const update = (model: Model, message: Message) =>
  Message.match<Update.Return<Model, Message>>(message, {
    UpdatedAllianceName: ({ value }) => ({
      model: onHome(model, (home) => modifyFields(home, { allianceName: () => value })),
    }),
    UpdatedRoster: ({ value }) => ({
      model: onHome(model, (home) => modifyFields(home, { roster: () => value })),
    }),
    UpdatedPin: ({ value }) => ({
      model: onHome(model, (home) => modifyFields(home, { pin: () => value })),
    }),
    SubmittedCreatePoll: () => submitCreatePoll(model),
    SucceededCreatePoll: ({ code, managementKey }) => ({
      model: setCreation(model, Creation.Created({ code, managementKey })),
    }),
    RejectedCreatePoll: ({ problems }) => ({
      model: setCreation(model, Creation.Rejected({ problems })),
    }),
    FailedCreatePoll: () => ({ model: setCreation(model, Creation.Failed()) }),
    SucceededFetchPoll: ({ allianceName, roster, responseCount }) =>
      succeededFetchPoll(model, { allianceName, roster, responseCount }),
    FailedFetchPoll: ({ reason }) => failedFetchPoll(model, reason),
    LoadedStoredPin: ({ pin }) => loadedStoredPin(model, pin),
    UpdatedPinAttempt: ({ value }) =>
      onLookup(model, (_code, lookup) =>
        Lookup.match<Update.Return<Model, Message>>(lookup, {
          CheckingStoredPin: () => ({ model }),
          AskingPin: (asking) => ({
            model: setLookup(model, modifyFields(asking, { pin: () => value })),
          }),
          Opening: () => ({ model }),
          Found: () => ({ model }),
          NoSuchPoll: () => ({ model }),
          Unavailable: () => ({ model }),
        }),
      ),
    SubmittedPin: () => submittedPin(model),
    CompletedSavePin: () => ({ model }),
    CompletedForgetPin: () => ({ model }),
    UpdatedSearch: ({ value }) => ({
      model: onFound(model, (found) => modifyFields(found, { search: () => value })),
    }),
    ClickedLink: ({ request }) =>
      Navigation.UrlRequest.match(request, {
        Internal: ({ url }) => ({ model, commands: [PushUrl({ href: FoldkitUrl.toString(url) })] }),
        External: ({ href }) => ({ model, commands: [LoadUrl({ href })] }),
      }),
    ChangedUrl: ({ url }) => pageForUrl(url, model.language, model.origin),
    CompletedPushUrl: () => ({ model }),
    CompletedLoadUrl: () => ({ model }),
  });

// VIEW

const linkStyle = 'text-blue-700 underline break-all';
const buttonStyle = 'bg-black text-white px-4 py-2';
const mainStyle = 'mx-auto flex max-w-md flex-col gap-4 p-6';
const fieldStyle = 'border p-2';

/** A player name always sits in an element of its own, isolated from the text around it. */
const playerName = (name: string, h: HtmlBuilder<Message>): Html => h.bdi([], [name]);

const nameList = (names: ReadonlyArray<string>, h: HtmlBuilder<Message>): Html =>
  h.ul(
    [h.Class('ms-6 list-disc')],
    Array.map(names, (name) => h.keyed('li')(name, [], [playerName(name, h)])),
  );

const problemView = (problem: PollInputProblem, t: Messages, h: HtmlBuilder<Message>): Html =>
  Match.value(problem).pipe(
    Match.tagsExhaustive({
      InvalidAllianceName: ({ max }) => h.li([], [t.invalidAllianceName(max)]),
      EmptyRoster: () => h.li([], [t.emptyRoster]),
      DuplicateNames: ({ names }) => h.li([], [t.duplicateNames, nameList(names, h)]),
      TooManyNames: ({ count, max }) => h.li([], [t.tooManyNames(count, max)]),
      NameTooLong: ({ name, max }) => h.li([], [t.nameTooLong(max), nameList([name], h)]),
      InvalidPin: ({ min, max }) => h.li([], [t.invalidPin(min, max)]),
    }),
  );

const linkView = (label: string, path: string, origin: string, h: HtmlBuilder<Message>): Html =>
  h.div(
    [h.Class('flex flex-col gap-1')],
    [
      h.p([h.Class('font-semibold')], [label]),
      h.a([h.Href(path), h.Class(linkStyle), h.Dir('ltr')], [`${origin}${path}`]),
    ],
  );

const creationView = (creation: Creation, t: Messages, h: HtmlBuilder<Message>): Html =>
  Creation.match(creation, {
    Editing: () => h.empty,
    Creating: () => h.p([], [t.creatingPoll]),
    Rejected: ({ problems }) =>
      h.div(
        [h.Role('alert'), h.Class('flex flex-col gap-2 border border-red-700 p-3')],
        [
          h.p([], [t.problemsHeading]),
          h.ul(
            [h.Class('flex flex-col gap-2')],
            Array.map(problems, (problem) => problemView(problem, t, h)),
          ),
        ],
      ),
    Created: () => h.empty,
    Failed: () => h.p([h.Role('alert')], [t.createFailed]),
  });

const createdView = (
  code: string,
  managementKey: string,
  origin: string,
  t: Messages,
  h: HtmlBuilder<Message>,
): Html =>
  h.main(
    [h.Class(mainStyle)],
    [
      h.h1([h.Class('text-2xl font-bold')], [t.pollCreatedHeading]),
      linkView(t.pollLinkLabel, pollRouter.build({ code }), origin, h),
      linkView(t.managementLinkLabel, manageRouter.build({ code, key: managementKey }), origin, h),
      h.p([h.Role('alert'), h.Class('border border-amber-700 p-3')], [t.managementLinkWarning]),
    ],
  );

const homeView = (
  home: Page & { _tag: 'Home' },
  origin: string,
  t: Messages,
  h: HtmlBuilder<Message>,
): Html =>
  Creation.match(home.creation, {
    Editing: () => formView(home, t, h),
    Creating: () => formView(home, t, h),
    Rejected: () => formView(home, t, h),
    Created: ({ code, managementKey }) => createdView(code, managementKey, origin, t, h),
    Failed: () => formView(home, t, h),
  });

const formView = (home: Page & { _tag: 'Home' }, t: Messages, h: HtmlBuilder<Message>): Html =>
  h.main(
    [h.Class(mainStyle)],
    [
      h.h1([h.Class('text-2xl font-bold')], [t.createPollHeading]),
      h.p([h.Class('text-sm')], [t.utcNotice]),
      h.form(
        [h.OnSubmit(Message.SubmittedCreatePoll()), h.Class('flex flex-col gap-2')],
        [
          h.label([h.For('alliance-name')], [t.allianceNameLabel]),
          h.input([
            h.Id('alliance-name'),
            h.Type('text'),
            h.Class(fieldStyle),
            h.Dir('auto'),
            h.Value(home.allianceName),
            h.OnInput((value) => Message.UpdatedAllianceName({ value })),
          ]),
          h.label([h.For('roster')], [t.rosterLabel]),
          h.p([h.Id('roster-hint'), h.Class('text-sm')], [t.rosterHint]),
          h.textarea([
            h.Id('roster'),
            h.AriaDescribedBy('roster-hint'),
            h.Rows(8),
            h.Class(fieldStyle),
            h.Dir('auto'),
            h.Value(home.roster),
            h.OnInput((value) => Message.UpdatedRoster({ value })),
          ]),
          h.label([h.For('pin')], [t.pinLabel]),
          h.p([h.Id('pin-hint'), h.Class('text-sm')], [t.pinHint]),
          h.input([
            h.Id('pin'),
            h.Type('text'),
            h.InputMode('numeric'),
            h.Autocomplete('off'),
            h.AriaDescribedBy('pin-hint'),
            h.Class(fieldStyle),
            h.Dir('ltr'),
            h.Value(home.pin),
            h.OnInput((value) => Message.UpdatedPin({ value })),
          ]),
          h.button([h.Type('submit'), h.Class(buttonStyle)], [t.createPollButton]),
        ],
      ),
      creationView(home.creation, t, h),
    ],
  );

const rosterPickerView = (
  found: Lookup & { _tag: 'Found' },
  t: Messages,
  h: HtmlBuilder<Message>,
): Html => {
  // Matches exactly what was typed: no case folding and no conversion between alphabets.
  const matching = Array.filter(found.roster, ({ name }) => name.includes(found.search));
  return h.div(
    [h.Class('flex flex-col gap-3')],
    [
      h.h1([h.Class('text-2xl font-bold')], [found.allianceName]),
      h.p([], [t.rosterSize(found.roster.length)]),
      h.p([], [t.responded(found.responseCount)]),
      h.label([h.For('search')], [t.searchLabel]),
      h.input([
        h.Id('search'),
        h.Type('search'),
        h.Class(fieldStyle),
        // The field takes its direction from the text typed into it.
        h.Dir('auto'),
        h.Value(found.search),
        h.OnInput((value) => Message.UpdatedSearch({ value })),
      ]),
      Array.isReadonlyArrayNonEmpty(matching)
        ? h.ul(
            [h.Class('flex flex-col')],
            Array.map(matching, ({ id, name }) =>
              h.keyed('li')(id, [h.Class('border-b py-2')], [playerName(name, h)]),
            ),
          )
        : h.p([], [t.noNamesMatch]),
    ],
  );
};

const pinPromptView = (
  asking: Lookup & { _tag: 'AskingPin' },
  t: Messages,
  h: HtmlBuilder<Message>,
): Html =>
  h.form(
    [h.OnSubmit(Message.SubmittedPin()), h.Class('flex flex-col gap-3')],
    [
      h.h1([h.Class('text-2xl font-bold')], [t.pinPromptHeading]),
      asking.notice === 'None'
        ? h.empty
        : h.p(
            [h.Role('alert'), h.Class('border border-red-700 p-3')],
            [asking.notice === 'Wrong' ? t.wrongPin : t.pinChanged],
          ),
      h.label([h.For('poll-pin')], [t.pinLabel]),
      h.p([h.Id('poll-pin-hint'), h.Class('text-sm')], [t.pinPromptHint]),
      h.input([
        h.Id('poll-pin'),
        h.Type('text'),
        h.InputMode('numeric'),
        h.Autocomplete('off'),
        h.AriaDescribedBy('poll-pin-hint'),
        h.Class(fieldStyle),
        h.Dir('ltr'),
        h.Value(asking.pin),
        h.OnInput((value) => Message.UpdatedPinAttempt({ value })),
      ]),
      h.button([h.Type('submit'), h.Class(buttonStyle)], [t.openPollButton]),
    ],
  );

const lookupView = (lookup: Lookup, t: Messages, h: HtmlBuilder<Message>): Html =>
  Lookup.match(lookup, {
    CheckingStoredPin: () => h.p([], [t.loading]),
    AskingPin: (asking) => pinPromptView(asking, t, h),
    Opening: () => h.p([], [t.loading]),
    Found: (found) => rosterPickerView(found, t, h),
    NoSuchPoll: () =>
      h.div(
        [],
        [
          h.h1([h.Class('text-2xl font-bold')], [t.noSuchPoll]),
          h.a([h.Href(homeRouter.build()), h.Class(linkStyle)], [t.createPollLink]),
        ],
      ),
    Unavailable: () => h.p([h.Role('alert')], [t.pollUnavailable]),
  });

const pageView = (model: Model, t: Messages, h: HtmlBuilder<Message>): Html =>
  Page.match(model.page, {
    Home: (home) => homeView(home, model.origin, t, h),
    Poll: ({ lookup }) => h.main([h.Class(mainStyle)], [lookupView(lookup, t, h)]),
    Manage: () =>
      h.main(
        [h.Class(mainStyle)],
        [h.h1([h.Class('text-2xl font-bold')], [t.manageHeading]), h.p([], [t.manageUnavailable])],
      ),
    NotFound: () =>
      h.main(
        [h.Class(mainStyle)],
        [
          h.h1([h.Class('text-2xl font-bold')], [t.pageNotFound]),
          h.a([h.Href(homeRouter.build()), h.Class(linkStyle)], [t.createPollLink]),
        ],
      ),
  });

export const view = (model: Model, h: HtmlBuilder<Message>): Document => {
  const t = catalogues[model.language];
  return {
    title: t.pageTitle,
    lang: model.language,
    dir: directionOf(model.language),
    body: pageView(model, t, h),
  };
};
