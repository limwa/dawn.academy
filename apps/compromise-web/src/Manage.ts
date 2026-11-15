import { ManagedResponse, ManagedSlotRule, RosterEntry } from '@dawn.academy/compromise/Api';
import { formatTime } from '@dawn.academy/compromise/Availability';
import { PollInputProblem } from '@dawn.academy/compromise/PollInput';
import { matchStoredRules, SlotRuleInput, withoutTime } from '@dawn.academy/compromise/SlotRules';
import { Array, Effect, Option, Schema } from 'effect';
import { Command, Http } from 'foldkit';
import type { Update } from 'foldkit';
import type { Html, HtmlBuilder } from 'foldkit/html';
import { defineMessageUnion } from 'foldkit/message';
import { defineTaggedUnion } from 'foldkit/schema';
import { makeModifyFieldsFor, modifyFields } from 'foldkit/struct';
import { defineView } from 'foldkit/submodel';

import { catalogues, type Language, type Messages } from './Catalogue';
import { managementClient, ManagementFailure } from './Client';
import { pollRouter, manageRouter, homeRouter } from './route';
import {
  buttonStyle,
  dangerButtonStyle,
  fieldStyle,
  formatUtcDate,
  linkStyle,
  linkView,
  playerName,
  problemView,
  secondaryButtonStyle,
} from './Shared';
import * as SlotRulesEditor from './SlotRulesEditor';

/**
 * The poll creator's controls, as a Submodel the manage page embeds. Each concern is its own
 * section of the view and its own group of Messages, so another section (the results) can sit
 * beside them without touching these.
 *
 * Every request carries the management key: the server keeps no sessions.
 */

// MODEL

/** Where saving one form stands. */
const FormStatus = defineTaggedUnion({
  Idle: {},
  Saving: {},
  Saved: {},
  Rejected: { problems: Schema.Array(PollInputProblem) },
  Failed: {},
});
type FormStatus = typeof FormStatus.Type;

/** Whether a step that cannot be undone is waiting for the poll creator to confirm it. */
const Confirmation = defineTaggedUnion({
  Idle: {},
  Asking: {},
});
type Confirmation = typeof Confirmation.Type;

/** How the last action that has no form of its own went. */
const ActionOutcome = defineTaggedUnion({
  None: {},
  Failed: {},
});

/** The response the poll creator opened, for one name. */
const OpenResponse = defineTaggedUnion({
  Loading: { entry: RosterEntry },
  LoadFailed: { entry: RosterEntry },
  /** `maybeResponse` is none when the name has not responded. */
  Shown: {
    entry: RosterEntry,
    maybeResponse: Schema.Option(ManagedResponse),
    deletion: Confirmation,
  },
});
type OpenResponse = typeof OpenResponse.Type;

const Renaming = Schema.Struct({
  id: Schema.String,
  value: Schema.String,
  status: FormStatus,
});

const Ready = Schema.Struct({
  allianceName: Schema.String,
  /** The PIN as the server holds it now. */
  pin: Schema.String,
  closed: Schema.Boolean,
  roster: Schema.Array(RosterEntry),
  responseCount: Schema.Number,
  /** When the poll deletes itself: milliseconds since the epoch. */
  deletesAt: Schema.Number,
  /** What is typed in the settings form, which starts as what the server holds. */
  settings: Schema.Struct({
    allianceName: Schema.String,
    pin: Schema.String,
    status: FormStatus,
  }),
  /** The rules as the server holds them, with when each was added and how many answered before. */
  savedRules: Schema.Array(ManagedSlotRule),
  /** The rules as edited: the server's until the poll creator changes them. */
  rules: Schema.Array(SlotRuleInput),
  rulesStatus: FormStatus,
  newName: Schema.Struct({ value: Schema.String, status: FormStatus }),
  maybeRenaming: Schema.Option(Renaming),
  /** The id of a name with a response that is waiting for the poll creator to confirm its removal. */
  maybeRemovalToConfirm: Schema.Option(Schema.String),
  maybeOpenResponse: Schema.Option(OpenResponse),
  pollDeletion: Confirmation,
  lastAction: ActionOutcome,
});
type Ready = typeof Ready.Type;

const Load = defineTaggedUnion({
  Loading: {},
  Failed: { reason: ManagementFailure },
  Ready: { ready: Ready },
  /** The poll was deleted from here. */
  Deleted: {},
});
type Load = typeof Load.Type;

export const Model = Schema.Struct({
  code: Schema.String,
  key: Schema.String,
  load: Load,
});
export type Model = typeof Model.Type;

// MESSAGE

export const Message = defineMessageUnion({
  SucceededFetchManagedPoll: {
    allianceName: Schema.String,
    pin: Schema.String,
    closed: Schema.Boolean,
    roster: Schema.Array(RosterEntry),
    responseCount: Schema.Number,
    deletesAt: Schema.Number,
    slotRules: Schema.Array(ManagedSlotRule),
  },
  FailedFetchManagedPoll: { reason: ManagementFailure },

  UpdatedAllianceName: { value: Schema.String },
  UpdatedPin: { value: Schema.String },
  SubmittedSettings: {},
  SucceededSaveSettings: {},
  RejectedSaveSettings: { problems: Schema.Array(PollInputProblem) },
  FailedSaveSettings: {},

  GotRulesMessage: { message: SlotRulesEditor.Message },
  SubmittedRules: {},
  SucceededSaveSlotRules: { slotRules: Schema.Array(ManagedSlotRule) },
  RejectedSaveSlotRules: { problems: Schema.Array(PollInputProblem) },
  FailedSaveSlotRules: {},

  ClickedSetClosed: { closed: Schema.Boolean },
  SucceededSetClosed: {},
  FailedSetClosed: {},

  UpdatedNewName: { value: Schema.String },
  SubmittedNewName: {},
  SucceededAddName: {},
  RejectedAddName: { problems: Schema.Array(PollInputProblem) },
  FailedAddName: {},
  ClickedRename: { id: Schema.String },
  UpdatedRenameValue: { value: Schema.String },
  SubmittedRename: {},
  ClickedCancelRename: {},
  SucceededRenameName: {},
  RejectedRenameName: { problems: Schema.Array(PollInputProblem) },
  FailedRenameName: {},
  ClickedRemoveName: { id: Schema.String },
  ClickedConfirmRemoveName: {},
  ClickedCancelRemoveName: {},
  SucceededRemoveName: {},
  FailedRemoveName: {},

  ClickedOpenResponse: { id: Schema.String },
  SucceededLoadManagedResponse: {
    id: Schema.String,
    maybeResponse: Schema.Option(ManagedResponse),
  },
  FailedLoadManagedResponse: { id: Schema.String },
  ClickedCloseResponse: {},
  ClickedDeleteResponse: {},
  ClickedConfirmDeleteResponse: {},
  ClickedCancelDeleteResponse: {},
  SucceededDeleteManagedResponse: {},
  FailedDeleteManagedResponse: {},

  ClickedDeletePoll: {},
  ClickedConfirmDeletePoll: {},
  ClickedCancelDeletePoll: {},
  SucceededDeleteManagedPoll: {},
  FailedDeleteManagedPoll: {},
});
export type Message = typeof Message.Type;

// COMMAND

export const FetchManagedPoll = Command.define('FetchManagedPoll', {
  args: { code: Schema.String, key: Schema.String },
  messages: [Message.SucceededFetchManagedPoll, Message.FailedFetchManagedPoll],
  execute: ({ code, key }) =>
    Effect.gen(function* () {
      const client = yield* managementClient(key);
      const poll = yield* client.management.getManagedPoll({ params: { code } });
      return Message.SucceededFetchManagedPoll(poll);
    }).pipe(
      Effect.catchTag('WrongPin', () =>
        Effect.succeed(Message.FailedFetchManagedPoll({ reason: 'WrongKey' })),
      ),
      Effect.catchTag('PollNotFound', () =>
        Effect.succeed(Message.FailedFetchManagedPoll({ reason: 'NoSuchPoll' })),
      ),
      Effect.catchCause(() =>
        Effect.succeed(Message.FailedFetchManagedPoll({ reason: 'Unavailable' })),
      ),
      Effect.provide(Http.layer),
    ),
});

export const SaveSettings = Command.define('SaveSettings', {
  args: {
    code: Schema.String,
    key: Schema.String,
    allianceName: Schema.String,
    pin: Schema.String,
  },
  messages: [
    Message.SucceededSaveSettings,
    Message.RejectedSaveSettings,
    Message.FailedSaveSettings,
  ],
  execute: ({ code, key, allianceName, pin }) =>
    Effect.gen(function* () {
      const client = yield* managementClient(key);
      yield* client.management.updateSettings({ params: { code }, payload: { allianceName, pin } });
      return Message.SucceededSaveSettings();
    }).pipe(
      Effect.catchTag('InvalidPollInput', ({ problems }) =>
        Effect.succeed(Message.RejectedSaveSettings({ problems })),
      ),
      Effect.catchCause(() => Effect.succeed(Message.FailedSaveSettings())),
      Effect.provide(Http.layer),
    ),
});

export const SetClosed = Command.define('SetClosed', {
  args: { code: Schema.String, key: Schema.String, closed: Schema.Boolean },
  messages: [Message.SucceededSetClosed, Message.FailedSetClosed],
  execute: ({ code, key, closed }) =>
    Effect.gen(function* () {
      const client = yield* managementClient(key);
      yield* client.management.setClosed({ params: { code }, payload: { closed } });
      return Message.SucceededSetClosed();
    }).pipe(
      Effect.catchCause(() => Effect.succeed(Message.FailedSetClosed())),
      Effect.provide(Http.layer),
    ),
});

export const SaveSlotRules = Command.define('SaveSlotRules', {
  args: { code: Schema.String, key: Schema.String, slotRules: Schema.Array(SlotRuleInput) },
  messages: [
    Message.SucceededSaveSlotRules,
    Message.RejectedSaveSlotRules,
    Message.FailedSaveSlotRules,
  ],
  execute: ({ code, key, slotRules }) =>
    Effect.gen(function* () {
      const client = yield* managementClient(key);
      const saved = yield* client.management.updateSlotRules({
        params: { code },
        payload: { slotRules },
      });
      return Message.SucceededSaveSlotRules({ slotRules: saved.slotRules });
    }).pipe(
      Effect.catchTag('InvalidPollInput', ({ problems }) =>
        Effect.succeed(Message.RejectedSaveSlotRules({ problems })),
      ),
      Effect.catchCause(() => Effect.succeed(Message.FailedSaveSlotRules())),
      Effect.provide(Http.layer),
    ),
});

export const AddName = Command.define('AddName', {
  args: { code: Schema.String, key: Schema.String, name: Schema.String },
  messages: [Message.SucceededAddName, Message.RejectedAddName, Message.FailedAddName],
  execute: ({ code, key, name }) =>
    Effect.gen(function* () {
      const client = yield* managementClient(key);
      yield* client.management.addName({ params: { code }, payload: { name } });
      return Message.SucceededAddName();
    }).pipe(
      Effect.catchTag('InvalidPollInput', ({ problems }) =>
        Effect.succeed(Message.RejectedAddName({ problems })),
      ),
      Effect.catchCause(() => Effect.succeed(Message.FailedAddName())),
      Effect.provide(Http.layer),
    ),
});

export const RenameName = Command.define('RenameName', {
  args: { code: Schema.String, key: Schema.String, id: Schema.String, name: Schema.String },
  messages: [Message.SucceededRenameName, Message.RejectedRenameName, Message.FailedRenameName],
  execute: ({ code, key, id, name }) =>
    Effect.gen(function* () {
      const client = yield* managementClient(key);
      yield* client.management.renameName({ params: { code, entryId: id }, payload: { name } });
      return Message.SucceededRenameName();
    }).pipe(
      Effect.catchTag('InvalidPollInput', ({ problems }) =>
        Effect.succeed(Message.RejectedRenameName({ problems })),
      ),
      Effect.catchCause(() => Effect.succeed(Message.FailedRenameName())),
      Effect.provide(Http.layer),
    ),
});

export const RemoveName = Command.define('RemoveName', {
  args: { code: Schema.String, key: Schema.String, id: Schema.String },
  messages: [Message.SucceededRemoveName, Message.FailedRemoveName],
  execute: ({ code, key, id }) =>
    Effect.gen(function* () {
      const client = yield* managementClient(key);
      yield* client.management.removeName({ params: { code, entryId: id } });
      return Message.SucceededRemoveName();
    }).pipe(
      Effect.catchCause(() => Effect.succeed(Message.FailedRemoveName())),
      Effect.provide(Http.layer),
    ),
});

export const LoadManagedResponse = Command.define('LoadManagedResponse', {
  args: { code: Schema.String, key: Schema.String, id: Schema.String },
  messages: [Message.SucceededLoadManagedResponse, Message.FailedLoadManagedResponse],
  execute: ({ code, key, id }) =>
    Effect.gen(function* () {
      const client = yield* managementClient(key);
      const { response } = yield* client.management.getManagedResponse({
        params: { code, entryId: id },
      });
      return Message.SucceededLoadManagedResponse({
        id,
        maybeResponse: Option.fromNullishOr(response),
      });
    }).pipe(
      Effect.catchCause(() => Effect.succeed(Message.FailedLoadManagedResponse({ id }))),
      Effect.provide(Http.layer),
    ),
});

export const DeleteManagedResponse = Command.define('DeleteManagedResponse', {
  args: { code: Schema.String, key: Schema.String, id: Schema.String },
  messages: [Message.SucceededDeleteManagedResponse, Message.FailedDeleteManagedResponse],
  execute: ({ code, key, id }) =>
    Effect.gen(function* () {
      const client = yield* managementClient(key);
      yield* client.management.deleteResponse({ params: { code, entryId: id } });
      return Message.SucceededDeleteManagedResponse();
    }).pipe(
      Effect.catchCause(() => Effect.succeed(Message.FailedDeleteManagedResponse())),
      Effect.provide(Http.layer),
    ),
});

export const DeleteManagedPoll = Command.define('DeleteManagedPoll', {
  args: { code: Schema.String, key: Schema.String },
  messages: [Message.SucceededDeleteManagedPoll, Message.FailedDeleteManagedPoll],
  execute: ({ code, key }) =>
    Effect.gen(function* () {
      const client = yield* managementClient(key);
      yield* client.management.deletePoll({ params: { code } });
      return Message.SucceededDeleteManagedPoll();
    }).pipe(
      Effect.catchCause(() => Effect.succeed(Message.FailedDeleteManagedPoll())),
      Effect.provide(Http.layer),
    ),
});

// INIT

export const init = (code: string, key: string): Update.Return<Model, Message> => ({
  model: { code, key, load: Load.Loading() },
  commands: [FetchManagedPoll({ code, key })],
});

// UPDATE

type ManagedPoll = Omit<typeof Message.SucceededFetchManagedPoll.Type, '_tag'>;

const readyFrom = (poll: ManagedPoll): Ready => ({
  allianceName: poll.allianceName,
  pin: poll.pin,
  closed: poll.closed,
  roster: poll.roster,
  responseCount: poll.responseCount,
  deletesAt: poll.deletesAt,
  savedRules: poll.slotRules,
  rules: Array.map(poll.slotRules, ({ rule }) => withoutTime(rule)),
  rulesStatus: FormStatus.Idle(),
  settings: { allianceName: poll.allianceName, pin: poll.pin, status: FormStatus.Idle() },
  newName: { value: '', status: FormStatus.Idle() },
  maybeRenaming: Option.none(),
  maybeRemovalToConfirm: Option.none(),
  maybeOpenResponse: Option.none(),
  pollDeletion: Confirmation.Idle(),
  lastAction: ActionOutcome.None(),
});

/** What a refresh brings in. Everything the poll creator is typing and doing stays. */
const refreshed = (ready: Ready, poll: ManagedPoll): Ready =>
  modifyFields(ready, {
    allianceName: () => poll.allianceName,
    pin: () => poll.pin,
    closed: () => poll.closed,
    roster: () => poll.roster,
    responseCount: () => poll.responseCount,
    deletesAt: () => poll.deletesAt,
    savedRules: () => poll.slotRules,
  });

const setReady = (model: Model, ready: Ready): Model =>
  modifyFields(model, { load: () => Load.Ready({ ready }) });

const onReady = (model: Model, f: (ready: Ready) => Ready): Model =>
  Load.match(model.load, {
    Loading: () => model,
    Failed: () => model,
    Ready: ({ ready }) => setReady(model, f(ready)),
    Deleted: () => model,
  });

const withReady = (
  model: Model,
  f: (ready: Ready) => Update.Return<Model, Message>,
): Update.Return<Model, Message> =>
  Load.match<Update.Return<Model, Message>>(model.load, {
    Loading: () => ({ model }),
    Failed: () => ({ model }),
    Ready: ({ ready }) => f(ready),
    Deleted: () => ({ model }),
  });

/** The poll as the server holds it is read again, so that every change shows on the next load. */
const refetch = (model: Model) => FetchManagedPoll({ code: model.code, key: model.key });

/** A change that went through: the forms that sent it are done, and the poll is read again. */
const reread = (model: Model, f: (ready: Ready) => Ready): Update.Return<Model, Message> => ({
  model: onReady(model, (ready) =>
    f(modifyFields(ready, { lastAction: () => ActionOutcome.None() })),
  ),
  commands: [refetch(model)],
});

const failedAction = (model: Model): Model =>
  onReady(model, (ready) => modifyFields(ready, { lastAction: () => ActionOutcome.Failed() }));

const modifyStatus = makeModifyFieldsFor<{ status: FormStatus }>();

/** The form a status belongs to is done, whatever the status was. */
const withStatus = <T extends { readonly status: FormStatus }>(form: T, status: FormStatus): T =>
  modifyStatus(form, { status: () => status });

const setSettingsStatus = (model: Model, status: FormStatus): Model =>
  onReady(model, (ready) =>
    modifyFields(ready, { settings: (settings) => withStatus(settings, status) }),
  );

const setRulesStatus = (model: Model, status: FormStatus): Model =>
  onReady(model, (ready) => modifyFields(ready, { rulesStatus: () => status }));

const setNewNameStatus = (model: Model, status: FormStatus): Model =>
  onReady(model, (ready) =>
    modifyFields(ready, { newName: (newName) => withStatus(newName, status) }),
  );

const setRenamingStatus = (model: Model, status: FormStatus): Model =>
  onReady(model, (ready) =>
    modifyFields(ready, {
      maybeRenaming: (maybeRenaming) =>
        Option.map(maybeRenaming, (renaming) => withStatus(renaming, status)),
    }),
  );

const setOpenResponse = (model: Model, maybeOpenResponse: Option.Option<OpenResponse>): Model =>
  onReady(model, (ready) => modifyFields(ready, { maybeOpenResponse: () => maybeOpenResponse }));

const findEntry = (ready: Ready, id: string): Option.Option<RosterEntry> =>
  Array.findFirst(ready.roster, (entry) => entry.id === id);

export const update = (model: Model, message: Message): Update.Return<Model, Message> =>
  Message.match<Update.Return<Model, Message>>(message, {
    SucceededFetchManagedPoll: (poll) =>
      Load.match<Update.Return<Model, Message>>(model.load, {
        Loading: () => ({ model: setReady(model, readyFrom(poll)) }),
        Failed: () => ({ model: setReady(model, readyFrom(poll)) }),
        Ready: ({ ready }) => ({ model: setReady(model, refreshed(ready, poll)) }),
        Deleted: () => ({ model }),
      }),
    FailedFetchManagedPoll: ({ reason }) => ({
      model: Load.match(model.load, {
        Loading: () => modifyFields(model, { load: () => Load.Failed({ reason }) }),
        Failed: () => modifyFields(model, { load: () => Load.Failed({ reason }) }),
        // NOTE: A refresh that fails for want of the server leaves the poll on screen as it was.
        Ready: () =>
          reason === 'NoSuchPoll' || reason === 'WrongKey'
            ? modifyFields(model, { load: () => Load.Failed({ reason }) })
            : failedAction(model),
        Deleted: () => model,
      }),
    }),

    UpdatedAllianceName: ({ value }) => ({
      model: onReady(model, (ready) =>
        modifyFields(ready, {
          settings: (settings) =>
            modifyFields(settings, {
              allianceName: () => value,
              status: () => FormStatus.Idle(),
            }),
        }),
      ),
    }),
    UpdatedPin: ({ value }) => ({
      model: onReady(model, (ready) =>
        modifyFields(ready, {
          settings: (settings) =>
            modifyFields(settings, { pin: () => value, status: () => FormStatus.Idle() }),
        }),
      ),
    }),
    SubmittedSettings: () =>
      withReady(model, (ready) =>
        ready.settings.status._tag === 'Saving'
          ? { model }
          : {
              model: setSettingsStatus(model, FormStatus.Saving()),
              commands: [
                SaveSettings({
                  code: model.code,
                  key: model.key,
                  allianceName: ready.settings.allianceName,
                  pin: ready.settings.pin,
                }),
              ],
            },
      ),
    SucceededSaveSettings: () =>
      reread(model, (ready) =>
        modifyFields(ready, {
          settings: (settings) => withStatus(settings, FormStatus.Saved()),
        }),
      ),
    RejectedSaveSettings: ({ problems }) => ({
      model: setSettingsStatus(model, FormStatus.Rejected({ problems })),
    }),
    FailedSaveSettings: () => ({ model: setSettingsStatus(model, FormStatus.Failed()) }),

    GotRulesMessage: ({ message: editorMessage }) => ({
      model: onReady(model, (ready) =>
        modifyFields(ready, {
          rules: (rules) => SlotRulesEditor.update(rules, editorMessage),
          rulesStatus: () => FormStatus.Idle(),
        }),
      ),
    }),
    SubmittedRules: () =>
      withReady(model, (ready) =>
        ready.rulesStatus._tag === 'Saving'
          ? { model }
          : {
              model: setRulesStatus(model, FormStatus.Saving()),
              commands: [
                SaveSlotRules({ code: model.code, key: model.key, slotRules: ready.rules }),
              ],
            },
      ),
    SucceededSaveSlotRules: ({ slotRules }) => ({
      model: onReady(model, (ready) =>
        modifyFields(ready, {
          savedRules: () => slotRules,
          rulesStatus: () => FormStatus.Saved(),
        }),
      ),
    }),
    RejectedSaveSlotRules: ({ problems }) => ({
      model: setRulesStatus(model, FormStatus.Rejected({ problems })),
    }),
    FailedSaveSlotRules: () => ({ model: setRulesStatus(model, FormStatus.Failed()) }),

    ClickedSetClosed: ({ closed }) => ({
      model: onReady(model, (ready) =>
        modifyFields(ready, { lastAction: () => ActionOutcome.None() }),
      ),
      commands: [SetClosed({ code: model.code, key: model.key, closed })],
    }),
    SucceededSetClosed: () => reread(model, (ready) => ready),
    FailedSetClosed: () => ({ model: failedAction(model) }),

    UpdatedNewName: ({ value }) => ({
      model: onReady(model, (ready) =>
        modifyFields(ready, { newName: () => ({ value, status: FormStatus.Idle() }) }),
      ),
    }),
    SubmittedNewName: () =>
      withReady(model, (ready) =>
        ready.newName.status._tag === 'Saving'
          ? { model }
          : {
              model: setNewNameStatus(model, FormStatus.Saving()),
              commands: [AddName({ code: model.code, key: model.key, name: ready.newName.value })],
            },
      ),
    SucceededAddName: () =>
      reread(model, (ready) =>
        modifyFields(ready, { newName: () => ({ value: '', status: FormStatus.Saved() }) }),
      ),
    RejectedAddName: ({ problems }) => ({
      model: setNewNameStatus(model, FormStatus.Rejected({ problems })),
    }),
    FailedAddName: () => ({ model: setNewNameStatus(model, FormStatus.Failed()) }),
    ClickedRename: ({ id }) => ({
      model: onReady(model, (ready) =>
        modifyFields(ready, {
          maybeRenaming: () =>
            Option.map(findEntry(ready, id), (entry) => ({
              id,
              value: entry.name,
              status: FormStatus.Idle(),
            })),
        }),
      ),
    }),
    UpdatedRenameValue: ({ value }) => ({
      model: onReady(model, (ready) =>
        modifyFields(ready, {
          maybeRenaming: (maybeRenaming) =>
            Option.map(maybeRenaming, (renaming) =>
              modifyFields(renaming, { value: () => value, status: () => FormStatus.Idle() }),
            ),
        }),
      ),
    }),
    SubmittedRename: () =>
      withReady(model, (ready) =>
        Option.match(ready.maybeRenaming, {
          onNone: () => ({ model }),
          onSome: (renaming) =>
            renaming.status._tag === 'Saving'
              ? { model }
              : {
                  model: setRenamingStatus(model, FormStatus.Saving()),
                  commands: [
                    RenameName({
                      code: model.code,
                      key: model.key,
                      id: renaming.id,
                      name: renaming.value,
                    }),
                  ],
                },
        }),
      ),
    ClickedCancelRename: () => ({
      model: onReady(model, (ready) => modifyFields(ready, { maybeRenaming: () => Option.none() })),
    }),
    SucceededRenameName: () =>
      reread(model, (ready) => modifyFields(ready, { maybeRenaming: () => Option.none() })),
    RejectedRenameName: ({ problems }) => ({
      model: setRenamingStatus(model, FormStatus.Rejected({ problems })),
    }),
    FailedRenameName: () => ({ model: setRenamingStatus(model, FormStatus.Failed()) }),
    ClickedRemoveName: ({ id }) =>
      withReady(model, (ready) =>
        Option.match(findEntry(ready, id), {
          onNone: () => ({ model }),
          // NOTE: A name with a response is removed only once the poll creator confirms: its
          // response goes with it.
          onSome: (entry) =>
            entry.responded
              ? {
                  model: setReady(
                    model,
                    modifyFields(ready, { maybeRemovalToConfirm: () => Option.some(id) }),
                  ),
                }
              : { model, commands: [RemoveName({ code: model.code, key: model.key, id })] },
        }),
      ),
    ClickedConfirmRemoveName: () =>
      withReady(model, (ready) =>
        Option.match(ready.maybeRemovalToConfirm, {
          onNone: () => ({ model }),
          onSome: (id) => ({
            model: setReady(
              model,
              modifyFields(ready, { maybeRemovalToConfirm: () => Option.none() }),
            ),
            commands: [RemoveName({ code: model.code, key: model.key, id })],
          }),
        }),
      ),
    ClickedCancelRemoveName: () => ({
      model: onReady(model, (ready) =>
        modifyFields(ready, { maybeRemovalToConfirm: () => Option.none() }),
      ),
    }),
    SucceededRemoveName: () =>
      reread(model, (ready) =>
        modifyFields(ready, {
          maybeOpenResponse: () => Option.none(),
          maybeRenaming: () => Option.none(),
        }),
      ),
    FailedRemoveName: () => ({ model: failedAction(model) }),

    ClickedOpenResponse: ({ id }) =>
      withReady(model, (ready) =>
        Option.match(findEntry(ready, id), {
          onNone: () => ({ model }),
          onSome: (entry) => ({
            model: setOpenResponse(model, Option.some(OpenResponse.Loading({ entry }))),
            commands: [LoadManagedResponse({ code: model.code, key: model.key, id })],
          }),
        }),
      ),
    SucceededLoadManagedResponse: ({ id, maybeResponse }) => ({
      model: onOpenResponse(model, id, (open) =>
        OpenResponse.Shown({
          entry: openEntry(open),
          maybeResponse,
          deletion: Confirmation.Idle(),
        }),
      ),
    }),
    FailedLoadManagedResponse: ({ id }) => ({
      model: onOpenResponse(model, id, (open) =>
        OpenResponse.LoadFailed({ entry: openEntry(open) }),
      ),
    }),
    ClickedCloseResponse: () => ({ model: setOpenResponse(model, Option.none()) }),
    ClickedDeleteResponse: () => ({
      model: setResponseDeletion(model, Confirmation.Asking()),
    }),
    ClickedCancelDeleteResponse: () => ({
      model: setResponseDeletion(model, Confirmation.Idle()),
    }),
    ClickedConfirmDeleteResponse: () =>
      withReady(model, (ready) =>
        Option.match(ready.maybeOpenResponse, {
          onNone: () => ({ model }),
          onSome: (open) => ({
            model,
            commands: [
              DeleteManagedResponse({ code: model.code, key: model.key, id: openEntryId(open) }),
            ],
          }),
        }),
      ),
    SucceededDeleteManagedResponse: () =>
      reread(model, (ready) => modifyFields(ready, { maybeOpenResponse: () => Option.none() })),
    FailedDeleteManagedResponse: () => ({ model: failedAction(model) }),

    ClickedDeletePoll: () => ({ model: setPollDeletion(model, Confirmation.Asking()) }),
    ClickedCancelDeletePoll: () => ({ model: setPollDeletion(model, Confirmation.Idle()) }),
    ClickedConfirmDeletePoll: () =>
      withReady(model, (ready) =>
        Confirmation.match<Update.Return<Model, Message>>(ready.pollDeletion, {
          Idle: () => ({ model }),
          Asking: () => ({
            model,
            commands: [DeleteManagedPoll({ code: model.code, key: model.key })],
          }),
        }),
      ),
    SucceededDeleteManagedPoll: () => ({
      model: modifyFields(model, { load: () => Load.Deleted() }),
    }),
    FailedDeleteManagedPoll: () => ({ model: failedAction(model) }),
  });

const openEntry = (open: OpenResponse): RosterEntry =>
  OpenResponse.match(open, {
    Loading: ({ entry }) => entry,
    LoadFailed: ({ entry }) => entry,
    Shown: ({ entry }) => entry,
  });

const openEntryId = (open: OpenResponse): string => openEntry(open).id;

/** Changes the open response, if the one open is still the one for `id`. */
const onOpenResponse = (model: Model, id: string, f: (open: OpenResponse) => OpenResponse): Model =>
  onReady(model, (ready) =>
    modifyFields(ready, {
      maybeOpenResponse: (maybeOpenResponse) =>
        Option.map(maybeOpenResponse, (open) => (openEntryId(open) === id ? f(open) : open)),
    }),
  );

const setResponseDeletion = (model: Model, deletion: Confirmation): Model =>
  onReady(model, (ready) =>
    modifyFields(ready, {
      maybeOpenResponse: (maybeOpenResponse) =>
        Option.map(maybeOpenResponse, (open) =>
          OpenResponse.match(open, {
            Loading: () => open,
            LoadFailed: () => open,
            Shown: (shown) => modifyFields(shown, { deletion: () => deletion }),
          }),
        ),
    }),
  );

const setPollDeletion = (model: Model, pollDeletion: Confirmation): Model =>
  onReady(model, (ready) => modifyFields(ready, { pollDeletion: () => pollDeletion }));

// VIEW

const h1Style = 'text-2xl font-bold';
const sectionStyle = 'flex flex-col gap-3 border-t pt-4';

const statusView = (
  status: FormStatus,
  saved: string,
  failed: string,
  t: Messages,
  h: HtmlBuilder<Message>,
): Html =>
  FormStatus.match(status, {
    Idle: () => h.empty,
    Saving: () => h.p([], [t.savingChanges]),
    Saved: () => h.p([h.Role('status'), h.Class('text-green-700')], [saved]),
    Rejected: ({ problems }) =>
      h.div(
        [h.Role('alert'), h.Class('flex flex-col gap-2 border border-red-700 p-3')],
        [
          h.p([], [t.changeRefusedHeading]),
          h.ul(
            [h.Class('flex flex-col gap-2')],
            Array.map(problems, (problem) => problemView(problem, t, h)),
          ),
        ],
      ),
    Failed: () => h.p([h.Role('alert')], [failed]),
  });

/** A step that cannot be undone, waiting for the poll creator to confirm it or not. */
const confirmationView = (
  props: {
    readonly warning: string;
    readonly confirmLabel: string;
    readonly confirm: Message;
    readonly cancel: Message;
  },
  t: Messages,
  h: HtmlBuilder<Message>,
): Html =>
  h.div(
    [h.Role('alert'), h.Class('flex flex-col gap-2 border border-red-700 p-3')],
    [
      h.p([], [props.warning]),
      h.div(
        [h.Class('flex gap-2')],
        [
          h.button(
            [h.Type('button'), h.Class(dangerButtonStyle), h.OnClick(props.confirm)],
            [props.confirmLabel],
          ),
          h.button(
            [h.Type('button'), h.Class(secondaryButtonStyle), h.OnClick(props.cancel)],
            [t.cancel],
          ),
        ],
      ),
    ],
  );

const linksSection = (model: Model, origin: string, t: Messages, h: HtmlBuilder<Message>): Html =>
  h.section(
    [h.Class(sectionStyle)],
    [
      h.h2([h.Class('text-xl font-semibold')], [t.linksHeading]),
      linkView(t.pollLinkLabel, pollRouter.build({ code: model.code }), origin, h),
      linkView(
        t.managementLinkLabel,
        manageRouter.build({ code: model.code, key: model.key }),
        origin,
        h,
      ),
      h.p([h.Class('text-sm')], [t.managementLinkWarning]),
    ],
  );

/**
 * What the poll creator should know about the notes in the list as it stands: for a new or changed
 * note, every player who already responded answered without seeing it; for a saved one, how many
 * responded before it was added.
 */
const noteWarnings = (ready: Ready, t: Messages): ReadonlyArray<string> => {
  const matches = matchStoredRules(
    ready.savedRules.map(({ rule }) => rule),
    ready.rules,
  );
  return Array.flatMap(ready.rules, (rule, index) => {
    if (rule._tag !== 'Note') {
      return [];
    }
    const saved = matches[index];
    const count =
      saved === undefined ? ready.responseCount : ready.savedRules[saved]!.answeredBefore;
    if (count === 0) {
      return [];
    }
    return [(saved === undefined ? t.noteUnsavedWarning : t.noteSavedWarning)(index + 1, count)];
  });
};

const slotRulesSection = (ready: Ready, t: Messages, h: HtmlBuilder<Message>): Html =>
  h.section(
    [h.Class(sectionStyle)],
    [
      h.h2([h.Class('text-xl font-semibold')], [t.slotRulesHeading]),
      SlotRulesEditor.view(
        ready.rules,
        'manage-rule',
        (message) => Message.GotRulesMessage({ message }),
        t,
        h,
      ),
      ...Array.map(noteWarnings(ready, t), (warning) =>
        h.keyed('p')(
          warning,
          [h.Role('status'), h.Class('border border-amber-700 p-3 text-sm')],
          [warning],
        ),
      ),
      h.button(
        [h.Type('button'), h.Class(buttonStyle), h.OnClick(Message.SubmittedRules())],
        [t.saveSlotRules],
      ),
      statusView(ready.rulesStatus, t.slotRulesSaved, t.slotRulesFailed, t, h),
    ],
  );

const openingSection = (
  ready: Ready,
  t: Messages,
  language: Language,
  h: HtmlBuilder<Message>,
): Html =>
  h.section(
    [h.Class(sectionStyle)],
    [
      h.h2([h.Class('text-xl font-semibold')], [t.openingHeading]),
      h.p([h.Role('status')], [ready.closed ? t.pollIsClosed : t.pollIsOpen]),
      h.p([h.Class('text-sm')], [ready.closed ? t.closedMeans : t.openMeans]),
      h.button(
        [
          h.Type('button'),
          h.Class(secondaryButtonStyle),
          h.OnClick(Message.ClickedSetClosed({ closed: !ready.closed })),
        ],
        [ready.closed ? t.reopenPoll : t.closePoll],
      ),
      h.p([h.Class('text-sm')], [t.deletesOn(formatUtcDate(ready.deletesAt, language))]),
    ],
  );

const settingsSection = (ready: Ready, t: Messages, h: HtmlBuilder<Message>): Html =>
  h.section(
    [h.Class(sectionStyle)],
    [
      h.h2([h.Class('text-xl font-semibold')], [t.settingsHeading]),
      h.form(
        [
          h.Id('settings-form'),
          h.OnSubmit(Message.SubmittedSettings()),
          h.Class('flex flex-col gap-2'),
        ],
        [
          h.label([h.For('settings-alliance-name')], [t.allianceNameLabel]),
          h.input([
            h.Id('settings-alliance-name'),
            h.Type('text'),
            h.Class(fieldStyle),
            h.Dir('auto'),
            h.Value(ready.settings.allianceName),
            h.OnInput((value) => Message.UpdatedAllianceName({ value })),
          ]),
          h.label([h.For('settings-pin')], [t.currentPinLabel]),
          h.p([h.Id('settings-pin-hint'), h.Class('text-sm')], [t.currentPinHint]),
          h.input([
            h.Id('settings-pin'),
            h.Type('text'),
            h.InputMode('numeric'),
            h.Autocomplete('off'),
            h.AriaDescribedBy('settings-pin-hint'),
            h.Class(fieldStyle),
            h.Dir('ltr'),
            h.Value(ready.settings.pin),
            h.OnInput((value) => Message.UpdatedPin({ value })),
          ]),
          h.button([h.Type('submit'), h.Class(buttonStyle)], [t.saveSettings]),
          statusView(ready.settings.status, t.settingsSaved, t.settingsFailed, t, h),
        ],
      ),
    ],
  );

const rosterRow = (
  ready: Ready,
  entry: RosterEntry,
  t: Messages,
  h: HtmlBuilder<Message>,
): Html => {
  const renaming = Option.filter(ready.maybeRenaming, (open) => open.id === entry.id);
  const confirming = Option.exists(ready.maybeRemovalToConfirm, (id) => id === entry.id);
  return h.keyed('li')(
    entry.id,
    [h.Class('flex flex-col gap-2 border-b py-2')],
    [
      Option.match(renaming, {
        onNone: () =>
          h.div(
            [h.Class('flex flex-wrap items-center justify-between gap-2')],
            [
              h.span(
                [],
                [
                  playerName(entry.name, h),
                  entry.responded
                    ? h.span([h.Class('ms-2 text-sm text-green-700')], [t.respondedMark])
                    : h.empty,
                ],
              ),
              h.div(
                [h.Class('flex gap-2')],
                [
                  h.button(
                    [
                      h.Type('button'),
                      h.Class(linkStyle),
                      h.OnClick(Message.ClickedRename({ id: entry.id })),
                    ],
                    [t.renameName],
                  ),
                  h.button(
                    [
                      h.Type('button'),
                      h.Class(linkStyle),
                      h.OnClick(Message.ClickedRemoveName({ id: entry.id })),
                    ],
                    [t.removeName],
                  ),
                ],
              ),
            ],
          ),
        onSome: (open) =>
          h.form(
            [h.OnSubmit(Message.SubmittedRename()), h.Class('flex flex-col gap-2')],
            [
              h.label([h.For(`rename-${entry.id}`)], [t.renameLabel]),
              h.input([
                h.Id(`rename-${entry.id}`),
                h.Type('text'),
                h.Class(fieldStyle),
                h.Dir('auto'),
                h.Value(open.value),
                h.OnInput((value) => Message.UpdatedRenameValue({ value })),
              ]),
              h.div(
                [h.Class('flex gap-2')],
                [
                  h.button([h.Type('submit'), h.Class(buttonStyle)], [t.saveName]),
                  h.button(
                    [
                      h.Type('button'),
                      h.Class(secondaryButtonStyle),
                      h.OnClick(Message.ClickedCancelRename()),
                    ],
                    [t.cancel],
                  ),
                ],
              ),
              statusView(open.status, '', t.nameSaveFailed, t, h),
            ],
          ),
      }),
      confirming
        ? confirmationView(
            {
              warning: t.removeNameWarning,
              confirmLabel: t.confirmRemoveName,
              confirm: Message.ClickedConfirmRemoveName(),
              cancel: Message.ClickedCancelRemoveName(),
            },
            t,
            h,
          )
        : h.empty,
    ],
  );
};

const rosterSection = (ready: Ready, t: Messages, h: HtmlBuilder<Message>): Html =>
  h.section(
    [h.Class(sectionStyle)],
    [
      h.h2([h.Class('text-xl font-semibold')], [t.rosterHeading]),
      h.p([], [t.rosterSize(ready.roster.length)]),
      h.p([], [t.responded(ready.responseCount)]),
      h.ul(
        [h.Class('flex flex-col')],
        Array.map(ready.roster, (entry) => rosterRow(ready, entry, t, h)),
      ),
      h.form(
        [h.OnSubmit(Message.SubmittedNewName()), h.Class('flex flex-col gap-2')],
        [
          h.label([h.For('new-name')], [t.addNameLabel]),
          h.input([
            h.Id('new-name'),
            h.Type('text'),
            h.Class(fieldStyle),
            h.Dir('auto'),
            h.Value(ready.newName.value),
            h.OnInput((value) => Message.UpdatedNewName({ value })),
          ]),
          h.button([h.Type('submit'), h.Class(buttonStyle)], [t.addName]),
          statusView(ready.newName.status, t.nameAdded, t.nameSaveFailed, t, h),
        ],
      ),
    ],
  );

/** The time of day of an instant on the UTC clock, to the minute. */
export const utcClock = (milliseconds: number): string =>
  formatTime(Math.floor(milliseconds / 60_000));

/** A moment as the poll creator reads it: the date as `formatUtcDate` writes it, and the minute, in UTC. */
const instantView = (
  milliseconds: number,
  language: Language,
  h: HtmlBuilder<Message>,
): ReadonlyArray<Html | string> => [
  formatUtcDate(milliseconds, language),
  ' ',
  h.span([h.Dir('ltr')], [`${utcClock(milliseconds)} UTC`]),
];

const openResponseView = (
  open: OpenResponse,
  t: Messages,
  language: Language,
  h: HtmlBuilder<Message>,
): Html =>
  h.div(
    [h.Class('flex flex-col gap-2 border p-3')],
    [
      OpenResponse.match(open, {
        Loading: () => h.p([], [t.loading]),
        LoadFailed: () => h.p([h.Role('alert')], [t.loadResponseFailed]),
        Shown: ({ entry, maybeResponse, deletion }) =>
          h.div(
            [h.Class('flex flex-col gap-2')],
            [
              h.h3([h.Class('font-semibold')], [playerName(entry.name, h)]),
              Option.match(maybeResponse, {
                onNone: () => h.p([], [t.noResponseYet]),
                onSome: (stored) =>
                  h.div(
                    [h.Class('flex flex-col gap-2')],
                    [
                      h.p([], [t.timeZoneLabel, ': ', h.span([h.Dir('ltr')], [stored.timeZone])]),
                      Array.isReadonlyArrayEmpty(stored.rows)
                        ? h.p([], [t.countsAsNever])
                        : h.ul(
                            [h.Class('flex flex-col'), h.Dir('ltr')],
                            Array.map(stored.rows, (row) =>
                              h.keyed('li')(
                                row.from,
                                [],
                                [
                                  `${row.from} – ${row.to} · ${row.availability === 'always' ? t.availabilityAlways : t.availabilityUsually}`,
                                ],
                              ),
                            ),
                          ),
                      h.p(
                        [],
                        [
                          t.firstSubmitted,
                          ': ',
                          ...instantView(stored.firstSubmittedAt, language, h),
                        ],
                      ),
                      h.p(
                        [],
                        [t.lastChanged, ': ', ...instantView(stored.lastChangedAt, language, h)],
                      ),
                      Confirmation.match(deletion, {
                        Idle: () =>
                          h.button(
                            [
                              h.Type('button'),
                              h.Class(secondaryButtonStyle),
                              h.OnClick(Message.ClickedDeleteResponse()),
                            ],
                            [t.deleteResponse],
                          ),
                        Asking: () =>
                          confirmationView(
                            {
                              warning: t.deleteResponseWarning,
                              confirmLabel: t.confirmDeleteResponse,
                              confirm: Message.ClickedConfirmDeleteResponse(),
                              cancel: Message.ClickedCancelDeleteResponse(),
                            },
                            t,
                            h,
                          ),
                      }),
                    ],
                  ),
              }),
            ],
          ),
      }),
      h.button(
        [h.Type('button'), h.Class(linkStyle), h.OnClick(Message.ClickedCloseResponse())],
        [t.closeResponse],
      ),
    ],
  );

const responsesSection = (
  ready: Ready,
  t: Messages,
  language: Language,
  h: HtmlBuilder<Message>,
): Html => {
  const responded = Array.filter(ready.roster, (entry) => entry.responded);
  return h.section(
    [h.Class(sectionStyle)],
    [
      h.h2([h.Class('text-xl font-semibold')], [t.responsesHeading]),
      Array.isReadonlyArrayEmpty(responded)
        ? h.p([], [t.noResponsesYet])
        : h.ul(
            [h.Class('flex flex-col')],
            Array.map(responded, (entry) =>
              h.keyed('li')(
                entry.id,
                [h.Class('border-b')],
                [
                  h.button(
                    [
                      h.Type('button'),
                      h.Class('flex w-full items-center justify-between gap-2 py-2 text-start'),
                      h.OnClick(Message.ClickedOpenResponse({ id: entry.id })),
                    ],
                    [playerName(entry.name, h), h.span([h.Class('text-sm')], [t.readResponse])],
                  ),
                ],
              ),
            ),
          ),
      Option.match(ready.maybeOpenResponse, {
        onNone: () => h.empty,
        onSome: (open) => openResponseView(open, t, language, h),
      }),
    ],
  );
};

const dangerSection = (ready: Ready, t: Messages, h: HtmlBuilder<Message>): Html =>
  h.section(
    [h.Class(sectionStyle)],
    [
      h.h2([h.Class('text-xl font-semibold')], [t.deletePollHeading]),
      h.p([h.Class('text-sm')], [t.deletePollHint]),
      Confirmation.match(ready.pollDeletion, {
        Idle: () =>
          h.button(
            [h.Type('button'), h.Class(dangerButtonStyle), h.OnClick(Message.ClickedDeletePoll())],
            [t.deletePoll],
          ),
        Asking: () =>
          confirmationView(
            {
              warning: t.deletePollWarning,
              confirmLabel: t.confirmDeletePoll,
              confirm: Message.ClickedConfirmDeletePoll(),
              cancel: Message.ClickedCancelDeletePoll(),
            },
            t,
            h,
          ),
      }),
    ],
  );

/**
 * The management sections, top to bottom. `origin` is where the app is served, for showing the two
 * links in full.
 */
export const view = defineView<
  Model,
  Message,
  { readonly origin: string; readonly language: Language }
>((model, { origin, language }, h) => {
  const t = catalogues[language];
  return Load.match(model.load, {
    Loading: () => h.p([], [t.loading]),
    Failed: ({ reason }) =>
      h.p(
        [h.Role('alert')],
        [
          reason === 'WrongKey'
            ? t.managementLinkInvalid
            : reason === 'NoSuchPoll'
              ? t.noSuchPoll
              : t.pollUnavailable,
        ],
      ),
    Deleted: () =>
      h.div(
        [h.Class('flex flex-col gap-3')],
        [
          h.p([h.Role('status')], [t.pollDeleted]),
          h.a([h.Href(homeRouter.build()), h.Class(linkStyle)], [t.createPollLink]),
        ],
      ),
    Ready: ({ ready }) =>
      h.div(
        [h.Class('flex flex-col gap-4')],
        [
          h.h2([h.Class(h1Style)], [ready.allianceName]),
          ActionOutcome.match(ready.lastAction, {
            None: () => h.empty,
            Failed: () => h.p([h.Role('alert')], [t.actionFailed]),
          }),
          openingSection(ready, t, language, h),
          slotRulesSection(ready, t, h),
          responsesSection(ready, t, language, h),
          rosterSection(ready, t, h),
          settingsSection(ready, t, h),
          linksSection(model, origin, t, h),
          dangerSection(ready, t, h),
        ],
      ),
  });
});
