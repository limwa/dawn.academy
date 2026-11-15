import {
  CompromiseApi,
  ManagementResults,
  managementKeyHeader,
  pinHeader,
  PlayerResultsBody,
  ResponseBody,
  RosterEntry,
} from '@dawn.academy/compromise/Api';
import {
  addRow,
  describeCoverage,
  type Level,
  Level as LevelSchema,
  MAX_ROWS,
  removeRow,
  Rows,
  slotAvailability,
  suggestRow,
  tooShortRows,
  updateRow,
} from '@dawn.academy/compromise/Availability';
import { PollInputProblem, validatePollInput } from '@dawn.academy/compromise/PollInput';
import { rulesForRows, SlotRuleInput, type SlotRuling } from '@dawn.academy/compromise/SlotRules';
import { isTimeZone, utcOffsetMinutes } from '@dawn.academy/compromise/TimeZone';
import { Array, Clock, Effect, Match, Option, Schema } from 'effect';
import * as HttpApiClient from 'effect/http-api/HttpApiClient';
import * as HttpClient from 'effect/http/HttpClient';
import * as HttpClientRequest from 'effect/http/HttpClientRequest';
import { Command, Http, Navigation, Url as FoldkitUrl } from 'foldkit';
import type { Runtime, Update } from 'foldkit';
import type { Document, Html, HtmlBuilder } from 'foldkit/html';
import { defineMessageUnion } from 'foldkit/message';
import { defineTaggedUnion } from 'foldkit/schema';
import { modifyFields } from 'foldkit/struct';

import { catalogues, directionOf, htmlLangOf, Language, type Messages } from './Catalogue';
import {
  blankForm,
  changedFrom,
  deviceTimeZone,
  displayMinutes,
  displayTime,
  enteredTime,
  Form,
  noteTime,
  formFromStored,
  Submission,
  timeZoneChoices,
  zoneLabel,
} from './Form';
import { Flags, saveLanguage } from './LanguageStore';
import { languageSwitcherView } from './LanguageSwitcher';
import * as Manage from './Manage';
import { ResultsState, resultsView } from './ManageResults';
import { forgetPin, readPin, savePin } from './PinStore';
import { privacyView } from './Privacy';
import {
  AppRoute,
  homeRouter,
  manageRouter,
  pollRouter,
  privacyRouter,
  urlToAppRoute,
} from './route';
import {
  buttonStyle,
  fieldStyle,
  linkStyle,
  linkView,
  mainStyle,
  playerName,
  problemView,
} from './Shared';
import * as SlotRulesEditor from './SlotRulesEditor';
import { timeField } from './TimeField';

// MODEL

const Creation = defineTaggedUnion({
  Editing: {},
  Creating: {},
  Rejected: { problems: Schema.Array(PollInputProblem) },
  Created: { code: Schema.String, managementKey: Schema.String },
  /** This visitor has created too many polls in a minute. */
  TooManyAttempts: {},
  Failed: {},
});
type Creation = typeof Creation.Type;

/** What the player is doing on a found poll. */
const Step = defineTaggedUnion({
  /** Choosing a name. `saved` is true right after a response was saved. */
  Picking: { saved: Schema.Boolean },
  /** The name has no response: reading the device's zone and clock for an empty form. */
  OpeningBlankForm: { entry: RosterEntry },
  /** The player chose to edit the name's response: it is being fetched. */
  LoadingResponse: { entry: RosterEntry },
  LoadFailed: { entry: RosterEntry },
  /**
   * The name already has a response: pick another name, or edit it. The response is not fetched
   * until the player chooses to edit it.
   */
  Warning: { entry: RosterEntry },
  Responding: { entry: RosterEntry, form: Form },
});
type Step = typeof Step.Type;

/** What the PIN prompt says above the field. */
const PinNotice = Schema.Literals(['None', 'Wrong', 'Changed', 'TooMany']);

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
    closed: Schema.Boolean,
    /** The poll's slot rules, for the lines under the rows of the input screen. */
    slotRules: Schema.Array(SlotRuleInput),
    search: Schema.String,
    pin: Schema.String,
    step: Step,
    /** The results of a closed poll. Not asked for while the poll is open. */
    results: ResultsState,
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
    /** Rules added at creation, in UTC. */
    slotRules: Schema.Array(SlotRuleInput),
    creation: Creation,
  },
  Poll: { code: Schema.String, lookup: Lookup },
  /** The privacy page: the same for everyone, so it needs no PIN and asks the server nothing. */
  Privacy: {},
  /** The management key travels with every management request, as the PIN does for players. */
  Manage: {
    code: Schema.String,
    key: Schema.String,
    manage: Manage.Model,
    results: ResultsState,
  },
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
  SelectedLanguage: { language: Language },
  CompletedSaveLanguage: {},
  UpdatedAllianceName: { value: Schema.String },
  UpdatedRoster: { value: Schema.String },
  UpdatedPin: { value: Schema.String },
  GotSlotRulesMessage: { message: SlotRulesEditor.Message },
  SubmittedCreatePoll: {},
  SucceededCreatePoll: { code: Schema.String, managementKey: Schema.String },
  RejectedCreatePoll: { problems: Schema.Array(PollInputProblem) },
  RejectedCreatePollTooMany: {},
  FailedCreatePoll: {},
  SucceededFetchPoll: {
    allianceName: Schema.String,
    roster: Schema.Array(RosterEntry),
    responseCount: Schema.Number,
    closed: Schema.Boolean,
    slotRules: Schema.Array(SlotRuleInput),
  },
  FailedFetchPoll: {
    reason: Schema.Literals(['WrongPin', 'TooManyAttempts', 'NoSuchPoll', 'Unavailable']),
  },
  LoadedStoredPin: { pin: Schema.Option(Schema.String) },
  UpdatedPinAttempt: { value: Schema.String },
  SubmittedPin: {},
  CompletedSavePin: {},
  CompletedForgetPin: {},
  UpdatedSearch: { value: Schema.String },
  ClickedName: { id: Schema.String },
  SucceededLoadResponse: {
    entryId: Schema.String,
    response: Schema.Option(ResponseBody),
    deviceTimeZone: Schema.String,
    now: Schema.Number,
  },
  FailedLoadResponse: { entryId: Schema.String },
  CompletedReadDevice: {
    entryId: Schema.String,
    deviceTimeZone: Schema.String,
    now: Schema.Number,
  },
  ClickedPickAnotherName: {},
  ClickedEditExistingResponse: {},
  ClickedAddRow: {},
  ChangedRowFrom: { index: Schema.Number, value: Schema.String },
  ChangedRowTo: { index: Schema.Number, value: Schema.String },
  ChangedRowLevel: { index: Schema.Number, level: LevelSchema },
  ClickedRemoveRow: { index: Schema.Number },
  ClickedToggleUtc: {},
  ChangedTimeZone: { value: Schema.String },
  ClickedConfirmTimeZone: {},
  SubmittedResponse: {},
  SucceededSubmitResponse: {},
  FailedSubmitResponse: {},
  RejectedSubmitResponseClosed: {},
  GotManageMessage: { message: Manage.Message },
  ClickedLink: { request: Navigation.UrlRequest },
  ChangedUrl: { url: FoldkitUrl.Url },
  CompletedPushUrl: {},
  CompletedLoadUrl: {},
  SucceededFetchResults: {
    results: ManagementResults,
    deviceTimeZone: Schema.String,
    deviceOffset: Schema.Number,
  },
  FailedFetchResults: { reason: Schema.Literals(['WrongKey', 'NoSuchPoll', 'Unavailable']) },
  SucceededFetchPlayerResults: {
    results: PlayerResultsBody,
    deviceTimeZone: Schema.String,
    deviceOffset: Schema.Number,
  },
  FailedFetchPlayerResults: {
    reason: Schema.Literals(['StillOpen', 'WrongPin', 'NoSuchPoll', 'Unavailable']),
  },
  ClickedResultsOption: { index: Schema.Number },
  ClickedBackToBestResults: {},
  ClickedToggleResultsLocal: {},
});
export type Message = typeof Message.Type;

// COMMAND

export const CreatePoll = Command.define('CreatePoll', {
  args: {
    allianceName: Schema.String,
    roster: Schema.String,
    pin: Schema.String,
    slotRules: Schema.Array(SlotRuleInput),
  },
  messages: [
    Message.SucceededCreatePoll,
    Message.RejectedCreatePoll,
    Message.RejectedCreatePollTooMany,
    Message.FailedCreatePoll,
  ],
  execute: (payload) =>
    Effect.gen(function* () {
      const client = yield* HttpApiClient.make(CompromiseApi);
      const { code, managementKey } = yield* client.polls.createPoll({ payload });
      return Message.SucceededCreatePoll({ code, managementKey });
    }).pipe(
      Effect.catchTag('InvalidPollInput', ({ problems }) =>
        Effect.succeed(Message.RejectedCreatePoll({ problems })),
      ),
      Effect.catchTag('TooManyAttempts', () => Effect.succeed(Message.RejectedCreatePollTooMany())),
      Effect.catchCause(() => Effect.succeed(Message.FailedCreatePoll())),
      Effect.provide(Http.layer),
    ),
});

export const SaveLanguage = Command.define('SaveLanguage', {
  args: { language: Language },
  messages: [Message.CompletedSaveLanguage],
  execute: ({ language }) =>
    saveLanguage(language).pipe(Effect.as(Message.CompletedSaveLanguage())),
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

/**
 * Every management request carries the management key, in `managementKeyHeader`: the server keeps no
 * sessions. A later management endpoint's Command builds its client the same way, through
 * `managementClient`.
 */
const managementClient = (key: string) =>
  HttpApiClient.make(CompromiseApi, {
    transformClient: HttpClient.mapRequest(HttpClientRequest.setHeader(managementKeyHeader, key)),
  });

export const FetchResults = Command.define('FetchResults', {
  args: { code: Schema.String, key: Schema.String },
  messages: [Message.SucceededFetchResults, Message.FailedFetchResults],
  execute: ({ code, key }) =>
    Effect.gen(function* () {
      const client = yield* managementClient(key);
      const results = yield* client.management.getResults({ params: { code } });
      // The viewer's own zone, for the toggle: read here, as the results are for one day.
      const zone = deviceTimeZone();
      return Message.SucceededFetchResults({
        results,
        deviceTimeZone: zone,
        deviceOffset: utcOffsetMinutes(zone, new Date(`${results.date}T12:00:00Z`)),
      });
    }).pipe(
      Effect.catchTag('WrongPin', () =>
        Effect.succeed(Message.FailedFetchResults({ reason: 'WrongKey' })),
      ),
      Effect.catchTag('PollNotFound', () =>
        Effect.succeed(Message.FailedFetchResults({ reason: 'NoSuchPoll' })),
      ),
      Effect.catchCause(() =>
        Effect.succeed(Message.FailedFetchResults({ reason: 'Unavailable' })),
      ),
      Effect.provide(Http.layer),
    ),
});

/** The results of a closed poll, for a player: counts for the groups, no names. */
export const FetchPlayerResults = Command.define('FetchPlayerResults', {
  args: { code: Schema.String, pin: Schema.String },
  messages: [Message.SucceededFetchPlayerResults, Message.FailedFetchPlayerResults],
  execute: ({ code, pin }) =>
    Effect.gen(function* () {
      const client = yield* playerClient(pin);
      const results = yield* client.player.getPlayerResults({ params: { code } });
      const zone = deviceTimeZone();
      return Message.SucceededFetchPlayerResults({
        results,
        deviceTimeZone: zone,
        deviceOffset: utcOffsetMinutes(zone, new Date(`${results.date}T12:00:00Z`)),
      });
    }).pipe(
      Effect.catchTag('PollStillOpen', () =>
        Effect.succeed(Message.FailedFetchPlayerResults({ reason: 'StillOpen' })),
      ),
      Effect.catchTag('WrongPin', () =>
        Effect.succeed(Message.FailedFetchPlayerResults({ reason: 'WrongPin' })),
      ),
      Effect.catchTag('PollNotFound', () =>
        Effect.succeed(Message.FailedFetchPlayerResults({ reason: 'NoSuchPoll' })),
      ),
      Effect.catchCause(() =>
        Effect.succeed(Message.FailedFetchPlayerResults({ reason: 'Unavailable' })),
      ),
      Effect.provide(Http.layer),
    ),
});

export const FetchPoll = Command.define('FetchPoll', {
  args: { code: Schema.String, pin: Schema.String },
  messages: [Message.SucceededFetchPoll, Message.FailedFetchPoll],
  execute: ({ code, pin }) =>
    Effect.gen(function* () {
      const client = yield* playerClient(pin);
      const { allianceName, roster, responseCount, closed, slotRules } =
        yield* client.player.getPoll({ params: { code } });
      return Message.SucceededFetchPoll({
        allianceName,
        roster,
        responseCount,
        closed,
        slotRules,
      });
    }).pipe(
      Effect.catchTag('WrongPin', () =>
        Effect.succeed(Message.FailedFetchPoll({ reason: 'WrongPin' })),
      ),
      Effect.catchTag('TooManyAttempts', () =>
        Effect.succeed(Message.FailedFetchPoll({ reason: 'TooManyAttempts' })),
      ),
      Effect.catchTag('PollNotFound', () =>
        Effect.succeed(Message.FailedFetchPoll({ reason: 'NoSuchPoll' })),
      ),
      Effect.catchCause(() => Effect.succeed(Message.FailedFetchPoll({ reason: 'Unavailable' }))),
      Effect.provide(Http.layer),
    ),
});

export const LoadResponse = Command.define('LoadResponse', {
  args: { code: Schema.String, pin: Schema.String, entryId: Schema.String },
  messages: [Message.SucceededLoadResponse, Message.FailedLoadResponse],
  execute: ({ code, pin, entryId }) =>
    Effect.gen(function* () {
      const client = yield* playerClient(pin);
      const { response } = yield* client.player.getResponse({ params: { code, entryId } });
      const now = yield* Clock.currentTimeMillis;
      return Message.SucceededLoadResponse({
        entryId,
        response: Option.fromNullishOr(response),
        // Read here, not in `update`: the device is not part of the model until asked.
        deviceTimeZone: deviceTimeZone(),
        now,
      });
    }).pipe(
      Effect.catchCause(() => Effect.succeed(Message.FailedLoadResponse({ entryId }))),
      Effect.provide(Http.layer),
    ),
});

/** The device's zone and clock, for the empty form of a name with no response. */
export const ReadDevice = Command.define('ReadDevice', {
  args: { entryId: Schema.String },
  messages: [Message.CompletedReadDevice],
  execute: ({ entryId }) =>
    Effect.gen(function* () {
      const now = yield* Clock.currentTimeMillis;
      return Message.CompletedReadDevice({ entryId, deviceTimeZone: deviceTimeZone(), now });
    }),
});

export const SubmitResponse = Command.define('SubmitResponse', {
  args: {
    code: Schema.String,
    pin: Schema.String,
    entryId: Schema.String,
    rows: Rows,
    timeZone: Schema.String,
  },
  messages: [
    Message.SucceededSubmitResponse,
    Message.RejectedSubmitResponseClosed,
    Message.FailedSubmitResponse,
  ],
  execute: ({ code, pin, entryId, rows, timeZone }) =>
    Effect.gen(function* () {
      const client = yield* playerClient(pin);
      yield* client.player.submitResponse({
        params: { code, entryId },
        payload: { rows, timeZone },
      });
      return Message.SucceededSubmitResponse();
    }).pipe(
      Effect.catchTag('PollClosed', () => Effect.succeed(Message.RejectedSubmitResponseClosed())),
      Effect.catchCause(() => Effect.succeed(Message.FailedSubmitResponse())),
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
          slotRules: [],
          creation: Creation.Editing(),
        }),
      },
    }),
    Poll: ({ code }) => ({
      model: { language, origin, page: Page.Poll({ code, lookup: Lookup.CheckingStoredPin() }) },
      commands: [ReadStoredPin({ code })],
    }),
    Manage: ({ code, key }) => {
      const manageInit = Manage.init(code, key);
      return {
        model: {
          language,
          origin,
          page: Page.Manage({
            code,
            key,
            manage: manageInit.model,
            results: ResultsState.Loading(),
          }),
        },
        commands: [
          ...Command.mapMessages(manageInit.commands, (message) =>
            Message.GotManageMessage({ message }),
          ),
          FetchResults({ code, key }),
        ],
      };
    },
    Privacy: () => ({ model: { language, origin, page: Page.Privacy() } }),
    NotFound: ({ path }) => ({ model: { language, origin, page: Page.NotFound({ path }) } }),
  });

export { Flags };

export const init: Runtime.RoutingApplicationInit<Model, Message, Flags> = (flags, url) =>
  pageForUrl(url, flags.language, originOf(url));

// UPDATE

const onHome = (model: Model, f: (home: Page & { _tag: 'Home' }) => Page): Model =>
  Page.match(model.page, {
    Home: (home) => modifyFields(model, { page: () => f(home) }),
    Poll: () => model,
    Privacy: () => model,
    Manage: () => model,
    NotFound: () => model,
  });

/**
 * Changes the results state of the management page, or of the found poll a player is looking at
 * (once it is closed); any other page stays as it is.
 */
const onResults = (model: Model, f: (results: ResultsState) => ResultsState): Model =>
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
                Found: (found) => modifyFields(found, { results: f }),
                NoSuchPoll: () => poll.lookup,
                Unavailable: () => poll.lookup,
              }),
          }),
      }),
    Manage: (manage) => modifyFields(model, { page: () => modifyFields(manage, { results: f }) }),
    Privacy: () => model,
    NotFound: () => model,
  });

const onLoadedResults = (
  model: Model,
  f: (loaded: ResultsState & { _tag: 'Loaded' }) => ResultsState,
): Model =>
  onResults(model, (results) =>
    ResultsState.match(results, {
      Loading: () => results,
      Loaded: f,
      Refused: () => results,
      NoSuchPoll: () => results,
      Unavailable: () => results,
    }),
  );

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
    Privacy: () => model,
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
    Privacy: () => ({ model }),
    Manage: () => ({ model }),
    NotFound: () => ({ model }),
  });

const setLookup = (model: Model, lookup: Lookup): Model =>
  Page.match(model.page, {
    Home: () => model,
    Poll: (poll) =>
      modifyFields(model, { page: () => modifyFields(poll, { lookup: () => lookup }) }),
    Privacy: () => model,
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
  poll: {
    allianceName: string;
    roster: ReadonlyArray<RosterEntry>;
    responseCount: number;
    closed: boolean;
    slotRules: ReadonlyArray<SlotRuleInput>;
  },
): Update.Return<Model, Message> =>
  onLookup(model, (code, lookup) =>
    Lookup.match<Update.Return<Model, Message>>(lookup, {
      CheckingStoredPin: () => ({ model }),
      AskingPin: () => ({ model }),
      Opening: ({ pin, remembered }) => ({
        model: setLookup(model, freshLookup(pin, poll)),
        commands: [
          ...(remembered ? [] : [SavePin({ code, pin })]),
          ...(poll.closed ? [FetchPlayerResults({ code, pin })] : []),
        ],
      }),
      // A refresh keeps what the player is typing and doing. The results are asked for again
      // while the poll is closed, and what was on screen stays until they arrive. A poll that
      // was open until now starts again from loading, so results from before a reopening never show.
      Found: (found) => ({
        model: setLookup(
          model,
          modifyFields(found, {
            allianceName: () => poll.allianceName,
            roster: () => poll.roster,
            responseCount: () => poll.responseCount,
            closed: () => poll.closed,
            slotRules: () => poll.slotRules,
            results: (results) => (poll.closed && found.closed ? results : ResultsState.Loading()),
          }),
        ),
        commands: poll.closed ? [FetchPlayerResults({ code, pin: found.pin })] : [],
      }),
      NoSuchPoll: () => ({ model }),
      Unavailable: () => ({ model }),
    }),
  );

const failedFetchPoll = (
  model: Model,
  reason: 'WrongPin' | 'TooManyAttempts' | 'NoSuchPoll' | 'Unavailable',
): Update.Return<Model, Message> =>
  onLookup(model, (code, lookup) =>
    Lookup.match<Update.Return<Model, Message>>(lookup, {
      CheckingStoredPin: () => ({ model }),
      AskingPin: () => ({ model }),
      Opening: ({ pin, remembered }) =>
        Match.value(reason).pipe(
          Match.withReturnType<Update.Return<Model, Message>>(),
          Match.when('NoSuchPoll', () => ({ model: setLookup(model, Lookup.NoSuchPoll()) })),
          Match.when('Unavailable', () => ({ model: setLookup(model, Lookup.Unavailable()) })),
          // NOTE: A remembered PIN is kept while the poll or the visitor is held back: it may well
          // be the right one, and it will do once the wait is over.
          Match.when('TooManyAttempts', () => ({
            model: setLookup(
              model,
              Lookup.AskingPin({ pin: remembered ? '' : pin, notice: 'TooMany' }),
            ),
          })),
          Match.when('WrongPin', () =>
            remembered
              ? {
                  model: setLookup(model, Lookup.AskingPin({ pin: '', notice: 'Changed' })),
                  commands: [ForgetPin({ code })],
                }
              : { model: setLookup(model, Lookup.AskingPin({ pin, notice: 'Wrong' })) },
          ),
          Match.exhaustive,
        ),
      Found: () => ({ model }),
      NoSuchPoll: () => ({ model }),
      Unavailable: () => ({ model }),
    }),
  );

const setCreation = (model: Model, creation: Creation): Model =>
  onHome(model, (home) => modifyFields(home, { creation: () => creation }));

type Found = Lookup & { _tag: 'Found' };

/** Runs `f` on the found poll the player is looking at, or leaves the model alone. */
const withFound = (
  model: Model,
  f: (code: string, found: Found) => Update.Return<Model, Message>,
): Update.Return<Model, Message> =>
  Page.match<Update.Return<Model, Message>>(model.page, {
    Home: () => ({ model }),
    Poll: (poll) =>
      Lookup.match<Update.Return<Model, Message>>(poll.lookup, {
        CheckingStoredPin: () => ({ model }),
        AskingPin: () => ({ model }),
        Opening: () => ({ model }),
        Found: (found) => f(poll.code, found),
        NoSuchPoll: () => ({ model }),
        Unavailable: () => ({ model }),
      }),
    Privacy: () => ({ model }),
    Manage: () => ({ model }),
    NotFound: () => ({ model }),
  });

const setStep = (model: Model, step: Step): Model =>
  onFound(model, (found) => modifyFields(found, { step: () => step }));

/** Changes the form of the response being filled in, if the player is filling one in. */
const onResponding = (model: Model, f: (form: Form) => Form): Model =>
  onFound(model, (found) =>
    Step.match(found.step, {
      Picking: () => found,
      OpeningBlankForm: () => found,
      LoadingResponse: () => found,
      LoadFailed: () => found,
      Warning: () => found,
      Responding: ({ entry, form }) =>
        modifyFields(found, { step: () => Step.Responding({ entry, form: f(form) }) }),
    }),
  );

/** An edit takes back any "not confirmed" or "could not save" note. */
const edited = (form: Form, changes: { rows?: Form['rows'] }): Form => ({
  ...form,
  ...changes,
  submission: Submission.Idle(),
});

const editRow = (
  model: Model,
  index: number,
  change: (row: Form['rows'][number]) => Form['rows'][number],
): Model =>
  onResponding(model, (form) => {
    const row = form.rows[index];
    return row === undefined
      ? form
      : edited(form, { rows: updateRow(form.rows, index, change(row)) });
  });

const editTime = (model: Model, index: number, value: string, field: 'from' | 'to'): Model =>
  onResponding(model, (form) =>
    Option.match(enteredTime(form, value), {
      onNone: () => form,
      onSome: (time) => {
        const row = form.rows[index];
        return row === undefined
          ? form
          : edited(form, { rows: updateRow(form.rows, index, { ...row, [field]: time }) });
      },
    }),
  );

const freshLookup = (
  pin: string,
  poll: {
    allianceName: string;
    roster: ReadonlyArray<RosterEntry>;
    responseCount: number;
    closed: boolean;
    slotRules: ReadonlyArray<SlotRuleInput>;
  },
): Lookup =>
  Lookup.Found({
    ...poll,
    pin,
    search: '',
    step: Step.Picking({ saved: false }),
    results: ResultsState.Loading(),
  });
const submitCreatePoll = (model: Model): Update.Return<Model, Message> =>
  Page.match<Update.Return<Model, Message>>(model.page, {
    Home: (home) => {
      if (home.creation._tag === 'Creating') {
        return { model };
      }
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
                slotRules: home.slotRules,
              }),
            ],
          };
    },
    Poll: () => ({ model }),
    Privacy: () => ({ model }),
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
    GotSlotRulesMessage: ({ message: editorMessage }) => ({
      model: onHome(model, (home) =>
        modifyFields(home, { slotRules: (rules) => SlotRulesEditor.update(rules, editorMessage) }),
      ),
    }),
    SubmittedCreatePoll: () => submitCreatePoll(model),
    SucceededCreatePoll: ({ code, managementKey }) => ({
      model: setCreation(model, Creation.Created({ code, managementKey })),
    }),
    RejectedCreatePoll: ({ problems }) => ({
      model: setCreation(model, Creation.Rejected({ problems })),
    }),
    RejectedCreatePollTooMany: () => ({ model: setCreation(model, Creation.TooManyAttempts()) }),
    FailedCreatePoll: () => ({ model: setCreation(model, Creation.Failed()) }),
    SucceededFetchPoll: ({ allianceName, roster, responseCount, closed, slotRules }) =>
      succeededFetchPoll(model, { allianceName, roster, responseCount, closed, slotRules }),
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
    ClickedName: ({ id }) =>
      withFound(model, (code, found) =>
        Step.match<Update.Return<Model, Message>>(found.step, {
          Picking: () => {
            if (found.closed) {
              return { model };
            }
            const entry = Array.findFirst(found.roster, (candidate) => candidate.id === id);
            return Option.match(entry, {
              onNone: () => ({ model }),
              onSome: (picked) =>
                picked.responded
                  ? { model: setStep(model, Step.Warning({ entry: picked })) }
                  : {
                      model: setStep(model, Step.OpeningBlankForm({ entry: picked })),
                      commands: [ReadDevice({ entryId: picked.id })],
                    },
            });
          },
          OpeningBlankForm: () => ({ model }),
          LoadingResponse: () => ({ model }),
          LoadFailed: () => ({ model }),
          Warning: () => ({ model }),
          Responding: () => ({ model }),
        }),
      ),
    SucceededLoadResponse: ({ entryId, response, deviceTimeZone: zone, now }) =>
      withFound(model, (_code, found) =>
        Step.match<Update.Return<Model, Message>>(found.step, {
          Picking: () => ({ model }),
          OpeningBlankForm: () => ({ model }),
          LoadingResponse: ({ entry }) =>
            entry.id !== entryId
              ? { model }
              : {
                  model: setStep(
                    model,
                    Step.Responding({
                      entry,
                      form: Option.match(response, {
                        onNone: () => blankForm(zone, now),
                        onSome: (stored) => formFromStored(stored, zone, now),
                      }),
                    }),
                  ),
                },
          LoadFailed: () => ({ model }),
          Warning: () => ({ model }),
          Responding: () => ({ model }),
        }),
      ),
    FailedLoadResponse: ({ entryId }) =>
      withFound(model, (_code, found) =>
        Step.match<Update.Return<Model, Message>>(found.step, {
          Picking: () => ({ model }),
          OpeningBlankForm: () => ({ model }),
          LoadingResponse: ({ entry }) =>
            entry.id === entryId
              ? { model: setStep(model, Step.LoadFailed({ entry })) }
              : { model },
          LoadFailed: () => ({ model }),
          Warning: () => ({ model }),
          Responding: () => ({ model }),
        }),
      ),
    ClickedPickAnotherName: () => ({ model: setStep(model, Step.Picking({ saved: false })) }),
    CompletedReadDevice: ({ entryId, deviceTimeZone: zone, now }) =>
      withFound(model, (_code, found) =>
        Step.match<Update.Return<Model, Message>>(found.step, {
          Picking: () => ({ model }),
          OpeningBlankForm: ({ entry }) =>
            entry.id === entryId
              ? { model: setStep(model, Step.Responding({ entry, form: blankForm(zone, now) })) }
              : { model },
          LoadingResponse: () => ({ model }),
          LoadFailed: () => ({ model }),
          Warning: () => ({ model }),
          Responding: () => ({ model }),
        }),
      ),
    ClickedEditExistingResponse: () =>
      withFound(model, (code, found) =>
        Step.match<Update.Return<Model, Message>>(found.step, {
          Picking: () => ({ model }),
          OpeningBlankForm: () => ({ model }),
          LoadingResponse: () => ({ model }),
          LoadFailed: () => ({ model }),
          Warning: ({ entry }) => ({
            model: setStep(model, Step.LoadingResponse({ entry })),
            commands: [LoadResponse({ code, pin: found.pin, entryId: entry.id })],
          }),
          Responding: () => ({ model }),
        }),
      ),
    ClickedAddRow: () => ({
      model: onResponding(model, (form) => {
        const row = suggestRow(form.rows);
        return row === null || form.rows.length >= MAX_ROWS
          ? form
          : edited(form, { rows: addRow(form.rows, row) });
      }),
    }),
    ChangedRowFrom: ({ index, value }) => ({ model: editTime(model, index, value, 'from') }),
    ChangedRowTo: ({ index, value }) => ({ model: editTime(model, index, value, 'to') }),
    ChangedRowLevel: ({ index, level }) => ({
      model: editRow(model, index, (row) => ({ ...row, level })),
    }),
    ClickedRemoveRow: ({ index }) => ({
      model: onResponding(model, (form) => edited(form, { rows: removeRow(form.rows, index) })),
    }),
    ClickedToggleUtc: () => ({
      model: onResponding(model, (form) => modifyFields(form, { showUtc: (shown) => !shown })),
    }),
    ChangedTimeZone: ({ value }) => ({
      model: onResponding(model, (form) =>
        value === form.timeZone || !isTimeZone(value)
          ? form
          : { ...form, timeZone: value, confirmed: false, submission: Submission.Idle() },
      ),
    }),
    ClickedConfirmTimeZone: () => ({
      model: onResponding(model, (form) => ({
        ...form,
        confirmed: !form.confirmed,
        submission: Submission.Idle(),
      })),
    }),
    SubmittedResponse: () =>
      withFound(model, (code, found) =>
        Step.match<Update.Return<Model, Message>>(found.step, {
          Picking: () => ({ model }),
          OpeningBlankForm: () => ({ model }),
          LoadingResponse: () => ({ model }),
          LoadFailed: () => ({ model }),
          Warning: () => ({ model }),
          Responding: ({ entry, form }) => {
            if (form.submission._tag === 'Submitting') {
              return { model };
            }
            if (!form.confirmed) {
              return {
                model: onResponding(model, (current) => ({
                  ...current,
                  submission: Submission.Unconfirmed(),
                })),
              };
            }
            return {
              model: onResponding(model, (current) => ({
                ...current,
                submission: Submission.Submitting(),
              })),
              commands: [
                SubmitResponse({
                  code,
                  pin: found.pin,
                  entryId: entry.id,
                  rows: form.rows,
                  timeZone: form.timeZone,
                }),
              ],
            };
          },
        }),
      ),
    SucceededSubmitResponse: () =>
      withFound(model, (code, found) =>
        Step.match<Update.Return<Model, Message>>(found.step, {
          Picking: () => ({ model }),
          OpeningBlankForm: () => ({ model }),
          LoadingResponse: () => ({ model }),
          LoadFailed: () => ({ model }),
          Warning: () => ({ model }),
          // The roster is fetched again so that the name shows as responded and the count moves.
          Responding: () => ({
            model: setStep(model, Step.Picking({ saved: true })),
            commands: [FetchPoll({ code, pin: found.pin })],
          }),
        }),
      ),
    RejectedSubmitResponseClosed: () =>
      withFound(model, (code, found) => ({
        // The poll was closed while the player filled the form: the form goes, and the results
        // of the closed poll take its place.
        model: setStep(
          onFound(model, (current) =>
            modifyFields(current, { closed: () => true, results: () => ResultsState.Loading() }),
          ),
          Step.Picking({ saved: false }),
        ),
        commands: [FetchPlayerResults({ code, pin: found.pin })],
      })),
    FailedSubmitResponse: () => ({
      model: onResponding(model, (form) => ({ ...form, submission: Submission.Failed() })),
    }),
    SucceededFetchResults: ({ results, deviceTimeZone: zone, deviceOffset }) => ({
      model: onResults(model, () =>
        ResultsState.Loaded({
          results,
          selected: 0,
          showLocal: false,
          deviceTimeZone: zone,
          deviceOffset,
        }),
      ),
    }),
    FailedFetchResults: ({ reason }) => ({
      model: onResults(model, () =>
        reason === 'WrongKey'
          ? ResultsState.Refused()
          : reason === 'NoSuchPoll'
            ? ResultsState.NoSuchPoll()
            : ResultsState.Unavailable(),
      ),
    }),
    SucceededFetchPlayerResults: ({ results, deviceTimeZone: zone, deviceOffset }) => ({
      model: onResults(model, () =>
        ResultsState.Loaded({
          results,
          selected: 0,
          // A player reads the results in their own time first.
          showLocal: true,
          deviceTimeZone: zone,
          deviceOffset,
        }),
      ),
    }),
    FailedFetchPlayerResults: ({ reason }) =>
      onLookup(model, (code, _lookup) =>
        Match.value(reason).pipe(
          Match.withReturnType<Update.Return<Model, Message>>(),
          Match.when('StillOpen', () => ({
            model: onFound(model, (found) =>
              modifyFields(found, { closed: () => false, results: () => ResultsState.Loading() }),
            ),
          })),
          Match.when('WrongPin', () => ({
            model: setLookup(model, Lookup.AskingPin({ pin: '', notice: 'Changed' })),
            commands: [ForgetPin({ code })],
          })),
          Match.when('NoSuchPoll', () => ({ model: setLookup(model, Lookup.NoSuchPoll()) })),
          Match.when('Unavailable', () => ({
            model: onResults(model, () => ResultsState.Unavailable()),
          })),
          Match.exhaustive,
        ),
      ),
    ClickedResultsOption: ({ index }) => ({
      model: onLoadedResults(model, (loaded) =>
        index >= 0 && index < (loaded.results.selection?.options.length ?? 0)
          ? modifyFields(loaded, { selected: () => index })
          : loaded,
      ),
    }),
    ClickedBackToBestResults: () => ({
      model: onLoadedResults(model, (loaded) => modifyFields(loaded, { selected: () => 0 })),
    }),
    ClickedToggleResultsLocal: () => ({
      model: onLoadedResults(model, (loaded) =>
        modifyFields(loaded, { showLocal: (shown) => !shown }),
      ),
    }),
    ClickedLink: ({ request }) =>
      Navigation.UrlRequest.match(request, {
        Internal: ({ url }) => ({ model, commands: [PushUrl({ href: FoldkitUrl.toString(url) })] }),
        External: ({ href }) => ({ model, commands: [LoadUrl({ href })] }),
      }),
    GotManageMessage: ({ message: manageMessage }) =>
      Page.match<Update.Return<Model, Message>>(model.page, {
        Home: () => ({ model }),
        Poll: () => ({ model }),
        Manage: (page) => {
          const manageUpdate = Manage.update(page.manage, manageMessage);
          return {
            model: modifyFields(model, {
              page: () => Page.Manage({ ...page, manage: manageUpdate.model }),
            }),
            commands: [
              ...Command.mapMessages(manageUpdate.commands, (lifted) =>
                Message.GotManageMessage({ message: lifted }),
              ),
              // Saved rules change what is selected, so the results are read again.
              ...(manageMessage._tag === 'SucceededSaveRules'
                ? [FetchResults({ code: page.code, key: page.key })]
                : []),
            ],
          };
        },
        Privacy: () => ({ model }),
        NotFound: () => ({ model }),
      }),
    SelectedLanguage: ({ language }) => ({
      model: modifyFields(model, { language: () => language }),
      commands: [SaveLanguage({ language })],
    }),
    CompletedSaveLanguage: () => ({ model }),
    ChangedUrl: ({ url }) => pageForUrl(url, model.language, model.origin),
    CompletedPushUrl: () => ({ model }),
    CompletedLoadUrl: () => ({ model }),
  });

// VIEW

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
    TooManyAttempts: () => h.p([h.Role('alert')], [t.tooManyAttempts]),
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
    TooManyAttempts: () => formView(home, t, h),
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
          h.h2([h.Class('mt-2 text-xl font-semibold')], [t.slotRulesHeading]),
          SlotRulesEditor.view(
            home.slotRules,
            'create-rule',
            (message) => Message.GotSlotRulesMessage({ message }),
            t,
            h,
          ),
          h.button([h.Type('submit'), h.Class(buttonStyle)], [t.createPollButton]),
        ],
      ),
      creationView(home.creation, t, h),
    ],
  );

const rosterPickerView = (
  found: Found,
  saved: boolean,
  t: Messages,
  h: HtmlBuilder<Message>,
): Html => {
  // Matches exactly what was typed: no case folding and no conversion between alphabets.
  const matching = Array.filter(found.roster, ({ name }) => name.includes(found.search));
  return h.div(
    [h.Class('flex flex-col gap-3')],
    [
      h.h1([h.Class('text-2xl font-bold')], [found.allianceName]),
      saved
        ? h.p([h.Role('status'), h.Class('border border-green-700 p-3')], [t.savedNotice])
        : h.empty,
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
            Array.map(matching, ({ id, name, responded }) =>
              h.keyed('li')(
                id,
                [h.Class('border-b')],
                [
                  h.button(
                    [
                      h.Type('button'),
                      h.Class('flex w-full items-center justify-between gap-2 py-2 text-start'),
                      h.OnClick(Message.ClickedName({ id })),
                    ],
                    [
                      playerName(name, h),
                      responded
                        ? h.span([h.Class('text-sm text-green-700')], [t.respondedMark])
                        : h.empty,
                    ],
                  ),
                ],
              ),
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
            [
              asking.notice === 'Wrong'
                ? t.wrongPin
                : asking.notice === 'TooMany'
                  ? t.tooManyAttempts
                  : t.pinChanged,
            ],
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
// RESPONDING

const levelButton = (
  level: Level,
  selected: boolean,
  index: number,
  t: Messages,
  h: HtmlBuilder<Message>,
): Html =>
  h.button(
    [
      h.Type('button'),
      h.AriaPressed(selected ? 'true' : 'false'),
      h.Class(
        `flex flex-1 flex-col items-start p-2 ${selected ? 'border-2 border-black' : 'border'} ${level === 'always' ? 'bg-green-100' : 'bg-amber-100'}`,
      ),
      h.OnClick(Message.ChangedRowLevel({ index, level })),
    ],
    [
      h.span([h.Class('font-semibold')], [level === 'always' ? t.levelAlways : t.levelUsually]),
      h.span(
        [h.Class('text-sm')],
        [level === 'always' ? t.levelAlwaysMeaning : t.levelUsuallyMeaning],
      ),
    ],
  );

const rowView = (
  form: Form,
  row: Form['rows'][number],
  index: number,
  short: boolean,
  rulings: ReadonlyArray<SlotRuling>,
  t: Messages,
  h: HtmlBuilder<Message>,
): Html => {
  const position = index + 1;
  // Rows never overlap, so where one starts identifies it, and a level change keeps its element.
  const key = row.from;
  const pastMidnight = row.to <= row.from;
  return h.keyed('li')(
    key,
    [h.Class('flex flex-col gap-2 border p-3')],
    [
      h.div(
        [h.Class('flex items-end gap-3')],
        [
          timeField(
            {
              id: `from-${key}`,
              label: t.rowFrom(position),
              value: displayTime(form, row.from),
              onChange: (value) => Message.ChangedRowFrom({ index, value }),
            },
            t,
            h,
          ),
          timeField(
            {
              id: `to-${key}`,
              label: t.rowTo(position),
              value: displayTime(form, row.to),
              onChange: (value) => Message.ChangedRowTo({ index, value }),
            },
            t,
            h,
          ),
          h.button(
            [
              h.Type('button'),
              h.AriaLabel(t.removeRow(position)),
              h.Class('ms-auto border px-3 py-2'),
              h.OnClick(Message.ClickedRemoveRow({ index })),
            ],
            ['✕'],
          ),
        ],
      ),
      h.div(
        [h.Role('group'), h.AriaLabel(t.rowLevel(position)), h.Class('flex gap-2')],
        [
          levelButton('always', row.level === 'always', index, t, h),
          levelButton('usually', row.level === 'usually', index, t, h),
        ],
      ),
      pastMidnight ? h.p([h.Class('text-sm')], [t.runsPastMidnight]) : h.empty,
      short ? h.p([h.Class('border-s-4 border-red-600 ps-2 text-sm')], [t.tooShort]) : h.empty,
      ...Array.map(rulings, (ruling) =>
        h.keyed('p')(
          String(ruling.rule),
          [h.Role('note'), h.Class('border-s-4 border-amber-400 ps-2 text-sm')],
          [
            ruling._tag === 'Disabled'
              ? t.slotDisabledLine
              : (ruling.direction === 'earlier' ? t.noteEarlier : t.noteLater)(
                  noteTime(form, ruling.time),
                ),
          ],
        ),
      ),
    ],
  );
};

const levelColour = {
  always: 'bg-green-600',
  usually: 'bg-amber-400',
  never: 'bg-gray-200',
} as const;

/** The whole local day from midnight: one segment per stretch of windows at one level. */
const dayStrip = (form: Form, t: Messages, h: HtmlBuilder<Message>): Html => {
  const slots = slotAvailability(form.rows);
  const segments = Array.reduce(
    slots,
    [] as Array<{ start: number; length: number; level: (typeof slots)[number] }>,
    (acc, level, start) => {
      const last = acc[acc.length - 1];
      if (last !== undefined && last.level === level) {
        return [...acc.slice(0, -1), { ...last, length: last.length + 1 }];
      }
      return [...acc, { start, length: 1, level }];
    },
  );
  return h.div(
    [h.Class('flex flex-col gap-1'), h.Dir('ltr')],
    [
      h.div(
        [
          h.Role('img'),
          h.AriaLabel(t.dayStrip),
          h.Class('grid h-4 overflow-hidden rounded'),
          h.Style({ gridTemplateColumns: 'repeat(288, minmax(0, 1fr))' }),
        ],
        Array.map(segments, ({ start, length, level }) =>
          h.keyed('div')(String(start), [
            h.Class(levelColour[level]),
            h.Style({ gridColumn: `span ${length}` }),
          ]),
        ),
      ),
      h.div(
        [h.Class('flex justify-between text-xs')],
        Array.map([0, 6, 12, 18, 24], (hour) =>
          h.keyed('span')(String(hour), [], [displayMinutes(form, hour * 60)]),
        ),
      ),
    ],
  );
};

const countsFor = (form: Form, t: Messages, h: HtmlBuilder<Message>): Html => {
  const runs = describeCoverage(form.rows);
  return Array.isReadonlyArrayNonEmpty(runs)
    ? h.p(
        [h.Class('text-sm')],
        [
          h.strong([], [t.countsForHeading]),
          ' ',
          h.span(
            [],
            Array.flatMap(runs, (run, index) => [
              ...(index === 0 ? [] : [' · ']),
              h.bdi(
                [h.Dir('ltr')],
                [`${displayTime(form, run.from)} – ${displayTime(form, run.to)}`],
              ),
              ` (${run.level === 'always' ? t.levelAlways : t.levelUsually})`,
            ]),
          ),
        ],
      )
    : h.p([h.Class('text-sm')], [h.strong([], [t.countsAsNever])]);
};

const zoneHeader = (form: Form, t: Messages, h: HtmlBuilder<Message>): Html =>
  h.div(
    [h.Class('flex flex-col gap-2 border-b pb-3')],
    [
      h.div(
        [h.Class('flex items-center justify-between gap-2')],
        [
          h.p(
            [h.Class('font-semibold')],
            [t.timesIn(form.showUtc ? t.utcLabel : zoneLabel(form.timeZone))],
          ),
          h.button(
            [h.Type('button'), h.Class('border px-3 py-1'), h.OnClick(Message.ClickedToggleUtc())],
            [form.showUtc ? t.showMyTime : t.showUtc],
          ),
        ],
      ),
      h.label([h.For('time-zone'), h.Class('text-sm')], [t.timeZoneLabel]),
      h.select(
        [
          h.Id('time-zone'),
          h.Dir('ltr'),
          h.Class(fieldStyle),
          h.OnChange((value) => Message.ChangedTimeZone({ value })),
        ],
        Array.map(timeZoneChoices(form.timeZone), (zone) =>
          h.keyed('option')(
            zone,
            [h.Value(zone), h.Selected(zone === form.timeZone)],
            [zoneLabel(zone)],
          ),
        ),
      ),
    ],
  );

const respondingView = (
  entry: RosterEntry,
  form: Form,
  slotRules: ReadonlyArray<SlotRuleInput>,
  t: Messages,
  h: HtmlBuilder<Message>,
): Html => {
  const short = tooShortRows(form.rows);
  // Read once for the whole screen, not once per row on every keystroke.
  const rulings = rulesForRows(form.rows, form.timeZone, new Date(form.now), slotRules);
  const submission = form.submission;
  return h.form(
    [h.OnSubmit(Message.SubmittedResponse()), h.Class('flex flex-col gap-4')],
    [
      h.div(
        [h.Class('flex items-center justify-between gap-2')],
        [
          h.p([], [t.respondingAs, ' ', playerName(entry.name, h)]),
          h.button(
            [h.Type('button'), h.Class(linkStyle), h.OnClick(Message.ClickedPickAnotherName())],
            [t.backToNames],
          ),
        ],
      ),
      zoneHeader(form, t, h),
      Option.match(changedFrom(form), {
        onNone: () => h.empty,
        onSome: (stored) =>
          h.p(
            [h.Role('status'), h.Class('border border-amber-700 p-3')],
            [t.timeZoneChanged(zoneLabel(stored), zoneLabel(form.timeZone))],
          ),
      }),
      h.h1([h.Class('text-2xl font-bold')], [t.freeQuestion]),
      h.p([h.Class('text-sm')], [t.freeHint]),
      Array.isReadonlyArrayNonEmpty(form.rows)
        ? h.ul(
            [h.Class('flex flex-col gap-3')],
            Array.map(form.rows, (row, index) =>
              rowView(form, row, index, short.includes(index), rulings[index] ?? [], t, h),
            ),
          )
        : h.p([h.Class('text-sm')], [t.noRowsYet]),
      form.rows.length >= MAX_ROWS
        ? h.p([h.Class('text-sm')], [t.rowLimit(MAX_ROWS)])
        : h.button(
            [h.Type('button'), h.Class('border p-2'), h.OnClick(Message.ClickedAddRow())],
            [t.addRow],
          ),
      dayStrip(form, t, h),
      countsFor(form, t, h),
      h.div(
        [h.Class('flex items-center gap-2')],
        [
          h.input([
            h.Id('confirm-time-zone'),
            h.Type('checkbox'),
            h.Checked(form.confirmed),
            h.OnClick(Message.ClickedConfirmTimeZone()),
          ]),
          h.label([h.For('confirm-time-zone')], [t.confirmTimeZone(zoneLabel(form.timeZone))]),
        ],
      ),
      Submission.match(submission, {
        Idle: () => h.empty,
        Unconfirmed: () => h.p([h.Role('alert')], [t.confirmTimeZoneFirst]),
        Submitting: () => h.p([], [t.savingResponse]),
        Failed: () => h.p([h.Role('alert')], [t.saveFailed]),
      }),
      h.button([h.Type('submit'), h.Class(buttonStyle)], [t.submitResponse]),
    ],
  );
};

const warningView = (entry: RosterEntry, t: Messages, h: HtmlBuilder<Message>): Html =>
  h.div(
    [h.Class('flex flex-col gap-3')],
    [
      h.h1([h.Class('text-2xl font-bold')], [playerName(entry.name, h)]),
      h.p([h.Role('alert'), h.Class('border border-amber-700 p-3')], [t.existingResponseWarning]),
      h.button(
        [h.Type('button'), h.Class(buttonStyle), h.OnClick(Message.ClickedEditExistingResponse())],
        [t.editExistingResponse],
      ),
      h.button(
        [
          h.Type('button'),
          h.Class('border px-4 py-2'),
          h.OnClick(Message.ClickedPickAnotherName()),
        ],
        [t.pickAnotherName],
      ),
    ],
  );

/**
 * A closed poll takes no responses: the names are not offered. The player sees the results
 * instead, in their own time first, with counts for the four groups and no names.
 */
const closedView = (found: Found, language: Language, t: Messages, h: HtmlBuilder<Message>): Html =>
  h.div(
    [h.Class('flex flex-col gap-3')],
    [
      h.h1([h.Class('text-2xl font-bold')], [found.allianceName]),
      h.p([h.Role('status'), h.Class('border border-amber-700 p-3')], [t.pollClosedNotice]),
      resultsView(found.results, language, t, h, {
        selectOption: (index) => Message.ClickedResultsOption({ index }),
        backToBest: Message.ClickedBackToBestResults(),
        toggleLocal: Message.ClickedToggleResultsLocal(),
      }),
    ],
  );

const foundView = (found: Found, language: Language, t: Messages, h: HtmlBuilder<Message>): Html =>
  Step.match(found.step, {
    Picking: ({ saved }) =>
      found.closed ? closedView(found, language, t, h) : rosterPickerView(found, saved, t, h),
    OpeningBlankForm: () => h.p([], [t.loading]),
    LoadingResponse: () => h.p([], [t.loading]),
    LoadFailed: () =>
      h.div(
        [h.Class('flex flex-col gap-3')],
        [
          h.p([h.Role('alert')], [t.loadResponseFailed]),
          h.button(
            [h.Type('button'), h.Class(linkStyle), h.OnClick(Message.ClickedPickAnotherName())],
            [t.backToNames],
          ),
        ],
      ),
    Warning: ({ entry }) => warningView(entry, t, h),
    Responding: ({ entry, form }) => respondingView(entry, form, found.slotRules, t, h),
  });

const lookupView = (
  lookup: Lookup,
  language: Language,
  t: Messages,
  h: HtmlBuilder<Message>,
): Html =>
  Lookup.match(lookup, {
    CheckingStoredPin: () => h.p([], [t.loading]),
    AskingPin: (asking) => pinPromptView(asking, t, h),
    Opening: () => h.p([], [t.loading]),
    Found: (found) => foundView(found, language, t, h),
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
    Poll: ({ lookup }) => h.main([h.Class(mainStyle)], [lookupView(lookup, model.language, t, h)]),
    Manage: ({ code, manage, results }) =>
      h.main(
        [h.Class(mainStyle)],
        [
          h.h1([h.Class('text-2xl font-bold')], [t.manageHeading]),
          resultsView(results, model.language, t, h, {
            selectOption: (index) => Message.ClickedResultsOption({ index }),
            backToBest: Message.ClickedBackToBestResults(),
            toggleLocal: Message.ClickedToggleResultsLocal(),
          }),
          h.submodel({
            slotId: `manage-${code}`,
            view: Manage.view,
            model: manage,
            viewInputs: { origin: model.origin, language: model.language },
            toParentMessage: (message) => Message.GotManageMessage({ message }),
          }),
        ],
      ),
    Privacy: () => privacyView(t, h),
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
    lang: htmlLangOf(model.language),
    dir: directionOf(model.language),
    body: h.div(
      [],
      [
        languageSwitcherView(
          model.language,
          t,
          (language) => Message.SelectedLanguage({ language }),
          h,
        ),
        pageView(model, t, h),
        h.footer(
          [h.Class('mx-auto flex max-w-md justify-center px-6 pb-6 text-sm')],
          [h.a([h.Href(privacyRouter.build()), h.Class(linkStyle)], [t.privacyLink])],
        ),
      ],
    ),
  };
};
