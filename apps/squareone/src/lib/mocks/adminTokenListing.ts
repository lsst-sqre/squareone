// Filtering, sorting, and keyset pagination for the dev mock of Gafaelfawr's
// admin token listing, `GET /auth/api/v1/tokens` (lsst-sqre/gafaelfawr#1540).
//
// These are pure functions over a list of tokens so the behaviour can be
// tested without the route. They reproduce the real handler: the filters, the
// two sort fields with their tie-breaks, the cursor format (so a cursor from
// one sort field or order is rejected by another), and Safir's `Link` header.
//
// It is colocated with the rest of the dev tooling so it never reaches the
// production build.

import {
  type SortOrder,
  type TokenInfo,
  type TokenSort,
  type TokenType,
  TokenTypeSchema,
} from '@lsst-sqre/gafaelfawr-client';

/** Public path of the admin token listing, used in pagination links. */
export const ADMIN_TOKENS_PATH = '/auth/api/v1/tokens';

/** A listing request, with the API's defaults left unset. */
export type AdminTokenListQuery = {
  tokenType?: TokenType;
  username?: string;
  usernamePrefix?: string;
  /** A token must hold every one of these scopes. */
  scopes?: string[];
  /** Defaults to `created`. */
  sort?: TokenSort;
  /** Defaults to `desc`. */
  order?: SortOrder;
  limit?: number;
  cursor?: string;
};

/** One page of a listing, with Safir's pagination cursors. */
export type AdminTokenListResult = {
  tokens: TokenInfo[];
  /** Number of tokens matching the filters, across all pages. */
  totalCount: number;
  nextCursor: string | null;
  prevCursor: string | null;
};

/** One entry of a Gafaelfawr / FastAPI validation error body. */
export type ValidationErrorDetail = {
  loc: (string | number)[];
  msg: string;
  type: string;
};

/**
 * A request Gafaelfawr answers with a 422: conflicting username filters, or a
 * cursor that is malformed or belongs to another sort field or order.
 */
export class AdminTokenListError extends Error {
  readonly type: 'conflicting_filters' | 'invalid_cursor';
  readonly loc: string[];

  constructor(
    type: 'conflicting_filters' | 'invalid_cursor',
    loc: string[],
    message: string
  ) {
    super(message);
    this.name = 'AdminTokenListError';
    this.type = type;
    this.loc = loc;
  }
}

// Gafaelfawr's USERNAME_REGEX, unanchored so it can be embedded in a cursor.
const USERNAME_PATTERN =
  '[a-z0-9](?:[a-z0-9]|-[a-z0-9])*[a-z](?:[a-z0-9]|-[a-z0-9])*';
const USERNAME_REGEX = new RegExp(`^${USERNAME_PATTERN}$`);
const USERNAME_PREFIX_REGEX = /^[a-z0-9-]+$/;
const SCOPE_REGEX = /^[a-zA-Z0-9:._-]+$/;

/** Gafaelfawr's PAGINATION_LIMIT_MAX. */
const LIMIT_MAX = 2 ** 31 - 1;

// A serialized cursor starts with an optional "p" (a cursor for the previous
// page) and the direction of the listing ("a" or "d"), followed by the
// creation time, the username when sorting by username, and the token key.
const CURSOR_PREFIX = '(?<previous>p?)(?<direction>[ad])';
const CURSOR_TIME = '(?<created>[0-9]+(?:\\.[0-9]+)?)';
const CURSOR_KEY = '(?<key>[A-Za-z0-9_-]{22})';
const CREATED_CURSOR_REGEX = new RegExp(
  `^${CURSOR_PREFIX}${CURSOR_TIME}_${CURSOR_KEY}$`
);
const USERNAME_CURSOR_REGEX = new RegExp(
  `^${CURSOR_PREFIX}${CURSOR_TIME}_(?<username>${USERNAME_PATTERN})_${CURSOR_KEY}$`
);

/** The sort key of a token, or the position a cursor points at. */
type Position = { username: string; created: number; key: string };

type Cursor = Position & { previous: boolean };

function positionOf(token: TokenInfo): Position {
  return {
    username: token.username,
    created: token.created ?? 0,
    key: token.token,
  };
}

/** Compare strings by code point, like PostgreSQL's C collation. */
function compareStrings(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

/**
 * Compare positions in ascending order: by creation time and then key, or by
 * username, creation time, and key.
 */
function compareAscending(sort: TokenSort, a: Position, b: Position): number {
  if (sort === 'username') {
    const byUsername = compareStrings(a.username, b.username);
    if (byUsername !== 0) return byUsername;
  }
  return a.created - b.created || compareStrings(a.key, b.key);
}

function invalidCursor(message: string): AdminTokenListError {
  return new AdminTokenListError(
    'invalid_cursor',
    ['query', 'cursor'],
    message
  );
}

function parseCursor(value: string, sort: TokenSort, order: SortOrder): Cursor {
  const regex =
    sort === 'username' ? USERNAME_CURSOR_REGEX : CREATED_CURSOR_REGEX;
  const groups = regex.exec(value)?.groups;
  if (!groups) {
    const field = sort === 'username' ? 'username' : 'creation time';
    throw invalidCursor(`Not a cursor for tokens sorted by ${field}`);
  }
  if ((groups.direction === 'd') !== (order === 'desc')) {
    const direction = order === 'desc' ? 'descending' : 'ascending';
    throw invalidCursor(`Not a cursor for tokens sorted in ${direction} order`);
  }
  const created = Number(groups.created);
  if (!Number.isFinite(created)) {
    throw invalidCursor('Cannot parse cursor: creation time out of range');
  }
  return {
    previous: groups.previous === 'p',
    created,
    username: groups.username ?? '',
    key: groups.key,
  };
}

function serializeCursor(
  position: Position,
  previous: boolean,
  sort: TokenSort,
  order: SortOrder
): string {
  const prefix = `${previous ? 'p' : ''}${order === 'desc' ? 'd' : 'a'}`;
  const username = sort === 'username' ? `_${position.username}` : '';
  return `${prefix}${position.created}${username}_${position.key}`;
}

function matchesFilters(token: TokenInfo, query: AdminTokenListQuery): boolean {
  if (query.tokenType && token.token_type !== query.tokenType) return false;
  if (query.username && token.username !== query.username) return false;
  if (
    query.usernamePrefix &&
    !token.username.startsWith(query.usernamePrefix)
  ) {
    return false;
  }
  return (query.scopes ?? []).every((scope) => token.scopes.includes(scope));
}

/** Check a constrained string query parameter like FastAPI / Pydantic. */
function checkString(
  name: string,
  value: string,
  pattern: RegExp,
  maxLength?: number
): ValidationErrorDetail | null {
  const loc = ['query', name];
  if (value.length < 1) {
    return {
      loc,
      msg: 'String should have at least 1 character',
      type: 'string_too_short',
    };
  }
  if (maxLength !== undefined && value.length > maxLength) {
    return {
      loc,
      msg: `String should have at most ${maxLength} characters`,
      type: 'string_too_long',
    };
  }
  if (!pattern.test(value)) {
    return {
      loc,
      msg: `String should match pattern '${pattern.source}'`,
      type: 'string_pattern_mismatch',
    };
  }
  return null;
}

/** Check an enumerated query parameter like FastAPI / Pydantic. */
export function checkEnum<T extends string>(
  name: string,
  value: string,
  options: readonly T[]
): ValidationErrorDetail | null {
  if ((options as readonly string[]).includes(value)) {
    return null;
  }
  const choices = options.map((option) => `'${option}'`);
  return {
    loc: ['query', name],
    msg: `Input should be ${choices.slice(0, -1).join(', ')} or ${choices.at(-1)}`,
    type: 'enum',
  };
}

/** Check the `limit` query parameter: a positive database integer. */
function checkLimit(value: string): ValidationErrorDetail | null {
  const loc = ['query', 'limit'];
  if (!/^[+-]?[0-9]+$/.test(value.trim())) {
    return {
      loc,
      msg: 'Input should be a valid integer, unable to parse string as an integer',
      type: 'int_parsing',
    };
  }
  const limit = Number(value);
  if (limit < 1) {
    return {
      loc,
      msg: 'Input should be greater than or equal to 1',
      type: 'greater_than_equal',
    };
  }
  if (limit > LIMIT_MAX) {
    return {
      loc,
      msg: `Input should be less than or equal to ${LIMIT_MAX}`,
      type: 'less_than_equal',
    };
  }
  return null;
}

/**
 * Read a listing request from the query string, validating each parameter as
 * Gafaelfawr's handler declares it.
 *
 * A parameter given more than once takes its last value, as in FastAPI, except
 * `scope`, which is repeatable. Invalid parameters are all reported together
 * as FastAPI's 422 error entries; the request is valid when `errors` is empty.
 */
export function parseAdminTokenListParams(params: URLSearchParams): {
  query: AdminTokenListQuery;
  errors: ValidationErrorDetail[];
} {
  const last = (name: string) => params.getAll(name).at(-1);
  const errors: ValidationErrorDetail[] = [];
  const query: AdminTokenListQuery = {};
  const check = (error: ValidationErrorDetail | null) => {
    if (error) errors.push(error);
    return !error;
  };

  const tokenType = last('token_type');
  if (
    tokenType !== undefined &&
    check(checkEnum('token_type', tokenType, TokenTypeSchema.options))
  ) {
    query.tokenType = tokenType as TokenType;
  }

  const username = last('username');
  if (
    username !== undefined &&
    check(checkString('username', username, USERNAME_REGEX, 64))
  ) {
    query.username = username;
  }

  const usernamePrefix = last('username_prefix');
  if (
    usernamePrefix !== undefined &&
    check(
      checkString('username_prefix', usernamePrefix, USERNAME_PREFIX_REGEX, 64)
    )
  ) {
    query.usernamePrefix = usernamePrefix;
  }

  const scopes = params.getAll('scope');
  scopes.forEach((scope, index) => {
    const error = checkString('scope', scope, SCOPE_REGEX);
    if (error) errors.push({ ...error, loc: [...error.loc, index] });
  });
  if (scopes.length > 0) {
    query.scopes = scopes;
  }

  const sort = last('sort');
  if (
    sort !== undefined &&
    check(checkEnum<TokenSort>('sort', sort, ['created', 'username']))
  ) {
    query.sort = sort as TokenSort;
  }

  const order = last('order');
  if (
    order !== undefined &&
    check(checkEnum<SortOrder>('order', order, ['asc', 'desc']))
  ) {
    query.order = order as SortOrder;
  }

  const limit = last('limit');
  if (limit !== undefined && check(checkLimit(limit))) {
    query.limit = Number(limit);
  }

  const cursor = last('cursor');
  if (cursor) {
    query.cursor = cursor;
  }

  return { query, errors };
}

/**
 * Build the RFC 8288 `Link` header Safir sends with a paginated reply.
 *
 * The first-page link is the current URL without its cursor; the next and
 * previous links add their cursors to it.
 */
export function buildLinkHeader(
  currentUrl: URL,
  cursors: Pick<AdminTokenListResult, 'nextCursor' | 'prevCursor'>
): string {
  const first = new URL(currentUrl);
  first.searchParams.delete('cursor');
  const withCursor = (cursor: string) => {
    const url = new URL(first);
    url.searchParams.append('cursor', cursor);
    return url.toString();
  };

  let header = `<${first.toString()}>; rel="first"`;
  if (cursors.nextCursor) {
    header += `, <${withCursor(cursors.nextCursor)}>; rel="next"`;
  }
  if (cursors.prevCursor) {
    header += `, <${withCursor(cursors.prevCursor)}>; rel="prev"`;
  }
  return header;
}

/**
 * List tokens the way Gafaelfawr's admin listing does.
 *
 * Without a limit or cursor this is the whole filtered, sorted listing. With
 * them it is one page, following Safir's keyset pagination: a cursor for the
 * next page includes the token it points at, a cursor for the previous page
 * selects the tokens before it, and a cursor compares by value, so it still
 * works after the token it points at is deleted.
 *
 * @throws AdminTokenListError for a cursor that is malformed or from another
 *   sort field or order, or when both username filters are given.
 */
export function listAdminTokens(
  tokens: TokenInfo[],
  query: AdminTokenListQuery
): AdminTokenListResult {
  const sort = query.sort ?? 'created';
  const order = query.order ?? 'desc';

  // Gafaelfawr parses the cursor before it checks the filters.
  const cursor = query.cursor ? parseCursor(query.cursor, sort, order) : null;
  if (query.username && query.usernamePrefix) {
    throw new AdminTokenListError(
      'conflicting_filters',
      ['query', 'username_prefix'],
      'Only one of username and username_prefix may be given'
    );
  }

  const compare = (a: Position, b: Position) =>
    order === 'desc'
      ? compareAscending(sort, b, a)
      : compareAscending(sort, a, b);
  const matching = tokens
    .filter((token) => matchesFilters(token, query))
    .sort((a, b) => compare(positionOf(a), positionOf(b)));
  const totalCount = matching.length;
  const { limit } = query;

  // Index of the first token at or after the cursor position.
  let boundary = 0;
  if (cursor) {
    const index = matching.findIndex(
      (token) => compare(positionOf(token), cursor) >= 0
    );
    boundary = index === -1 ? matching.length : index;
  }

  if (cursor?.previous) {
    const start = limit === undefined ? 0 : Math.max(0, boundary - limit);
    return {
      tokens: matching.slice(start, boundary),
      totalCount,
      nextCursor: serializeCursor(cursor, false, sort, order),
      prevCursor:
        start > 0
          ? serializeCursor(positionOf(matching[start]), true, sort, order)
          : null,
    };
  }

  const end = limit === undefined ? matching.length : boundary + limit;
  return {
    tokens: matching.slice(boundary, end),
    totalCount,
    nextCursor:
      end < matching.length
        ? serializeCursor(positionOf(matching[end]), false, sort, order)
        : null,
    prevCursor: cursor ? serializeCursor(cursor, true, sort, order) : null,
  };
}
