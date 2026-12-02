// Change history for the dev mock of Gafaelfawr's token change history,
// `GET /auth/api/v1/users/{username}/token-change-history`.
//
// The dev token store keeps tokens, not their history, so the history is
// derived from the tokens a user holds now: one `create` entry per token, at
// its creation time, newest first. That is enough for the token history pages
// and each token's Change History to render in `pnpm dev`, a `github` token's
// entry with its GitHub project id included. Edits, revocations and
// expirations are not recorded, and the actor is always the token's own user
// (as it is for a `github` token, which its bot user mints for itself).
//
// These are pure functions so the behaviour can be tested without the route.
// They are colocated with the rest of the dev tooling so they never reach the
// production build.

import {
  type TokenChangeHistoryEntry,
  type TokenInfo,
  type TokenType,
  TokenTypeSchema,
} from '@lsst-sqre/gafaelfawr-client';

import { checkEnum, type ValidationErrorDetail } from './adminTokenListing';

/** The address every derived change is recorded from (TEST-NET-1). */
export const DEV_HISTORY_IP_ADDRESS = '192.0.2.10';

/** Length of a Gafaelfawr token key, which the `key` filter must have. */
const TOKEN_KEY_LENGTH = 22;

/** A history request, with the filters the request did not give left unset. */
export type TokenChangeHistoryQuery = {
  tokenType?: TokenType;
  key?: string;
  /** Only entries at or after this time, in seconds since the epoch. */
  since?: number;
  /** Only entries at or before this time, in seconds since the epoch. */
  until?: number;
  /** Only entries from exactly this address (CIDR blocks are not matched). */
  ipAddress?: string;
};

/**
 * The entry Gafaelfawr records when it creates this token.
 *
 * Fields the token does not have are left out, as Gafaelfawr leaves them out
 * of its reply, so a token that is not of type `github` has no
 * `github_project_id`.
 */
export function tokenCreationEntry(token: TokenInfo): TokenChangeHistoryEntry {
  const entry: TokenChangeHistoryEntry = {
    token: token.token,
    username: token.username,
    token_type: token.token_type,
    scopes: [...token.scopes],
    expires: token.expires ?? null,
    actor: token.username,
    action: 'create',
    ip_address: DEV_HISTORY_IP_ADDRESS,
    event_time: token.created ?? 0,
  };
  if (token.token_name) entry.token_name = token.token_name;
  if (token.parent) entry.parent = token.parent;
  if (token.service) entry.service = token.service;
  if (token.github_project_id != null) {
    entry.github_project_id = token.github_project_id;
  }
  return entry;
}

function matchesQuery(
  entry: TokenChangeHistoryEntry,
  query: TokenChangeHistoryQuery
): boolean {
  if (query.tokenType && entry.token_type !== query.tokenType) return false;
  if (query.key && entry.token !== query.key) return false;
  if (query.since !== undefined && entry.event_time < query.since) return false;
  if (query.until !== undefined && entry.event_time > query.until) return false;
  if (query.ipAddress && entry.ip_address !== query.ipAddress) return false;
  return true;
}

/**
 * The change history of these tokens that matches the query, newest first:
 * the creation entry of each token ({@link tokenCreationEntry}).
 *
 * The whole history is returned, as Gafaelfawr returns it for a request with
 * no `limit` or `cursor`; the dev mock does not paginate.
 */
export function listTokenChangeHistory(
  tokens: TokenInfo[],
  query: TokenChangeHistoryQuery
): TokenChangeHistoryEntry[] {
  return tokens
    .map(tokenCreationEntry)
    .filter((entry) => matchesQuery(entry, query))
    .sort((a, b) => b.event_time - a.event_time);
}

/** Check the `key` query parameter: exactly one token key long. */
function checkKey(value: string): ValidationErrorDetail | null {
  const loc = ['query', 'key'];
  if (value.length < TOKEN_KEY_LENGTH) {
    return {
      loc,
      msg: `String should have at least ${TOKEN_KEY_LENGTH} characters`,
      type: 'string_too_short',
    };
  }
  if (value.length > TOKEN_KEY_LENGTH) {
    return {
      loc,
      msg: `String should have at most ${TOKEN_KEY_LENGTH} characters`,
      type: 'string_too_long',
    };
  }
  return null;
}

/** Parse a `since` / `until` date-time into seconds since the epoch. */
function parseTime(
  name: string,
  value: string
): { seconds: number } | { error: ValidationErrorDetail } {
  const milliseconds = Date.parse(value);
  if (Number.isNaN(milliseconds)) {
    return {
      error: {
        loc: ['query', name],
        msg: 'Input should be a valid datetime or date',
        type: 'datetime_from_date_parsing',
      },
    };
  }
  return { seconds: Math.floor(milliseconds / 1000) };
}

/**
 * Read a history request from the query string, validating each parameter as
 * Gafaelfawr's handler declares it.
 *
 * A parameter given more than once takes its last value, as in FastAPI.
 * `limit` and `cursor` are accepted and ignored. Invalid parameters are all
 * reported together as FastAPI's 422 error entries; the request is valid when
 * `errors` is empty.
 */
export function parseTokenChangeHistoryParams(params: URLSearchParams): {
  query: TokenChangeHistoryQuery;
  errors: ValidationErrorDetail[];
} {
  const last = (name: string) => params.getAll(name).at(-1);
  const errors: ValidationErrorDetail[] = [];
  const query: TokenChangeHistoryQuery = {};

  const tokenType = last('token_type');
  if (tokenType !== undefined) {
    const error = checkEnum('token_type', tokenType, TokenTypeSchema.options);
    if (error) {
      errors.push(error);
    } else {
      query.tokenType = tokenType as TokenType;
    }
  }

  const key = last('key');
  if (key !== undefined) {
    const error = checkKey(key);
    if (error) {
      errors.push(error);
    } else {
      query.key = key;
    }
  }

  for (const name of ['since', 'until'] as const) {
    const value = last(name);
    if (value === undefined) continue;
    const parsed = parseTime(name, value);
    if ('error' in parsed) {
      errors.push(parsed.error);
    } else {
      query[name] = parsed.seconds;
    }
  }

  const ipAddress = last('ip_address');
  if (ipAddress) {
    query.ipAddress = ipAddress;
  }

  return { query, errors };
}
