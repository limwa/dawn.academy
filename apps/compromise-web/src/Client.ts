import { CompromiseApi, managementKeyHeader, pinHeader } from '@dawn.academy/compromise/Api';
import { Schema } from 'effect';
import * as HttpApiClient from 'effect/http-api/HttpApiClient';
import * as HttpClient from 'effect/http/HttpClient';
import * as HttpClientRequest from 'effect/http/HttpClientRequest';

/**
 * The typed clients of the API. The server keeps no sessions, so every player request carries the
 * PIN, in `pinHeader`, and every management request the management key, in `managementKeyHeader`.
 * A later endpoint's Command builds its client through one of these.
 */

export const playerClient = (pin: string) =>
  HttpApiClient.make(CompromiseApi, {
    transformClient: HttpClient.mapRequest(HttpClientRequest.setHeader(pinHeader, pin)),
  });

export const managementClient = (key: string) =>
  HttpApiClient.make(CompromiseApi, {
    transformClient: HttpClient.mapRequest(HttpClientRequest.setHeader(managementKeyHeader, key)),
  });

/** Why a management read did not go through: the key is not the poll's, there is no such poll, or the server could not be reached. */
export const ManagementFailure = Schema.Literals(['WrongKey', 'NoSuchPoll', 'Unavailable']);
export type ManagementFailure = typeof ManagementFailure.Type;
