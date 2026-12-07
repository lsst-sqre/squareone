import type {
  SortOrder,
  TokenInfo,
  TokenSort,
  TokenType,
} from '@lsst-sqre/gafaelfawr-client';
import { describe, expect, it } from 'vitest';

import {
  AdminTokenListError,
  type AdminTokenListQuery,
  buildLinkHeader,
  listAdminTokens,
  parseAdminTokenListParams,
} from './adminTokenListing';

const T0 = 1_700_000_000;

/** A 22-character token key made of one repeated character. */
function key(char: string): string {
  return char.repeat(22);
}

function token(
  username: string,
  tokenType: TokenType,
  scopes: string[],
  created: number,
  tokenKey: string
): TokenInfo {
  return {
    username,
    token_type: tokenType,
    service: null,
    scopes,
    created,
    expires: null,
    token: tokenKey,
    token_name: tokenType === 'user' ? `${username} token` : null,
    last_used: null,
    parent: null,
  };
}

// Modelled on Gafaelfawr's own listing tests: pairs of tokens share a creation
// time (so ordering falls back on the key), two bot-mobu tokens tie on both
// username and creation time, and the usernames only sort correctly by code
// point ("-" sorts before letters and digits).
const TOKENS: TokenInfo[] = [
  token('bot-ab', 'service', [], T0 + 50, key('F')),
  token('bot-mobu', 'service', ['exec:test', 'read:all'], T0 + 40, key('C')),
  token('bot-mobu', 'service', ['exec:test', 'read:all'], T0 + 40, key('B')),
  token(
    'bot-nublado',
    'service',
    ['admin:token', 'exec:test', 'read:all'],
    T0 + 30,
    key('H')
  ),
  token('bot-a-service', 'service', ['admin:token'], T0 + 30, key('A')),
  token('bot-mobu2', 'service', ['read:all'], T0 + 20, key('E')),
  token('paul', 'user', ['read:some'], T0 + 20, key('G')),
  token(
    'bot-mobu-tap',
    'service',
    ['read:all', 'read:some'],
    T0 + 10,
    key('D')
  ),
  token('paul', 'user', ['read:all'], T0, key('I')),
];

/** The listing's token keys, as the single characters they repeat. */
function keysOf(query: AdminTokenListQuery = {}): string[] {
  return listAdminTokens(TOKENS, query).tokens.map((t) => t.token[0]);
}

describe('listAdminTokens ordering', () => {
  it('sorts newest first by default, breaking ties by key', () => {
    expect(keysOf()).toEqual(['F', 'C', 'B', 'H', 'A', 'G', 'E', 'D', 'I']);
  });

  it('sorts oldest first by creation time and key with order=asc', () => {
    expect(keysOf({ order: 'asc' })).toEqual([
      'I',
      'D',
      'E',
      'G',
      'A',
      'H',
      'B',
      'C',
      'F',
    ]);
  });

  it('sorts by username by code point, then creation time and key', () => {
    const page = listAdminTokens(TOKENS, { sort: 'username', order: 'asc' });

    expect(page.tokens.map((t) => t.username)).toEqual([
      'bot-a-service',
      'bot-ab',
      'bot-mobu',
      'bot-mobu',
      'bot-mobu-tap',
      'bot-mobu2',
      'bot-nublado',
      'paul',
      'paul',
    ]);
    expect(page.tokens.map((t) => t.token[0])).toEqual([
      'A',
      'F',
      'B',
      'C',
      'D',
      'E',
      'H',
      'I',
      'G',
    ]);
  });

  it('reverses every part of the username sort with order=desc', () => {
    expect(keysOf({ sort: 'username' })).toEqual([
      'G',
      'I',
      'H',
      'E',
      'D',
      'C',
      'B',
      'F',
      'A',
    ]);
  });
});

describe('listAdminTokens filters', () => {
  it('filters by token type', () => {
    expect(keysOf({ tokenType: 'user' })).toEqual(['G', 'I']);
  });

  it('filters by exact username', () => {
    expect(keysOf({ username: 'bot-mobu' })).toEqual(['C', 'B']);
  });

  it('filters by username prefix', () => {
    expect(keysOf({ usernamePrefix: 'bot-mobu' })).toEqual([
      'C',
      'B',
      'E',
      'D',
    ]);
    expect(keysOf({ usernamePrefix: 'mobu' })).toEqual([]);
  });

  it('keeps only tokens holding every requested scope', () => {
    expect(keysOf({ scopes: ['read:all', 'exec:test'] })).toEqual([
      'C',
      'B',
      'H',
    ]);
    // A scope matches in full, never as a prefix.
    expect(keysOf({ scopes: ['read'] })).toEqual([]);
  });

  it('combines filters', () => {
    expect(
      keysOf({
        tokenType: 'service',
        usernamePrefix: 'bot-',
        scopes: ['admin:token'],
      })
    ).toEqual(['H', 'A']);
  });

  it('rejects a username together with a username prefix', () => {
    const list = () =>
      listAdminTokens(TOKENS, { username: 'bot-mobu', usernamePrefix: 'bot-' });

    expect(list).toThrow(AdminTokenListError);
    expect(list).toThrow(
      expect.objectContaining({
        type: 'conflicting_filters',
        loc: ['query', 'username_prefix'],
      })
    );
  });

  it('counts every matching token', () => {
    expect(
      listAdminTokens(TOKENS, { tokenType: 'service', limit: 2 }).totalCount
    ).toBe(7);
  });
});

describe('listAdminTokens pagination', () => {
  const ORDERINGS: [TokenSort, SortOrder][] = [
    ['created', 'asc'],
    ['created', 'desc'],
    ['username', 'asc'],
    ['username', 'desc'],
  ];

  it('returns every token with no cursors without a limit or cursor', () => {
    const page = listAdminTokens(TOKENS, {});

    expect(page.tokens).toHaveLength(TOKENS.length);
    expect(page.nextCursor).toBeNull();
    expect(page.prevCursor).toBeNull();
  });

  it('returns the first page with a next cursor and no previous cursor', () => {
    const page = listAdminTokens(TOKENS, { limit: 4 });

    expect(page.tokens.map((t) => t.token[0])).toEqual(['F', 'C', 'B', 'H']);
    expect(page.totalCount).toBe(TOKENS.length);
    expect(page.nextCursor).not.toBeNull();
    expect(page.prevCursor).toBeNull();
  });

  it('serializes cursors in Gafaelfawr’s format', () => {
    // The next page starts at token A, created at T0 + 30.
    expect(listAdminTokens(TOKENS, { limit: 4 }).nextCursor).toBe(
      `d${T0 + 30}_${key('A')}`
    );
    // Sorted by username, the next page starts at bot-mobu-tap's token D.
    expect(
      listAdminTokens(TOKENS, { sort: 'username', order: 'asc', limit: 4 })
        .nextCursor
    ).toBe(`a${T0 + 10}_bot-mobu-tap_${key('D')}`);
  });

  it.each(ORDERINGS)(
    'reaches every token exactly once following next cursors (%s, %s)',
    (sort, order) => {
      const expected = listAdminTokens(TOKENS, { sort, order }).tokens;
      const seen: TokenInfo[] = [];
      let cursor: string | undefined;
      for (let pages = 0; pages < TOKENS.length; pages += 1) {
        const page = listAdminTokens(TOKENS, { sort, order, limit: 2, cursor });
        expect(page.totalCount).toBe(TOKENS.length);
        seen.push(...page.tokens);
        if (!page.nextCursor) break;
        cursor = page.nextCursor;
      }

      expect(seen).toEqual(expected);
    }
  );

  it('returns every token from a cursor on when given no limit', () => {
    const { nextCursor } = listAdminTokens(TOKENS, { limit: 3 });
    const rest = listAdminTokens(TOKENS, { cursor: nextCursor ?? undefined });

    expect(rest.tokens.map((t) => t.token[0])).toEqual([
      'H',
      'A',
      'G',
      'E',
      'D',
      'I',
    ]);
    expect(rest.nextCursor).toBeNull();
    expect(rest.prevCursor).not.toBeNull();
  });

  it('returns the page before a previous cursor', () => {
    const first = listAdminTokens(TOKENS, { limit: 3 });
    const second = listAdminTokens(TOKENS, {
      limit: 3,
      cursor: first.nextCursor ?? undefined,
    });
    const back = listAdminTokens(TOKENS, {
      limit: 3,
      cursor: second.prevCursor ?? undefined,
    });

    expect(back.tokens).toEqual(first.tokens);
    expect(back.prevCursor).toBeNull();
    // Its next cursor leads to the second page again.
    expect(
      listAdminTokens(TOKENS, {
        limit: 3,
        cursor: back.nextCursor ?? undefined,
      }).tokens
    ).toEqual(second.tokens);
  });

  it('continues after the token a cursor points at is deleted', () => {
    const { nextCursor } = listAdminTokens(TOKENS, { limit: 4 });
    const withoutA = TOKENS.filter((t) => t.token !== key('A'));

    const page = listAdminTokens(withoutA, {
      limit: 4,
      cursor: nextCursor ?? undefined,
    });

    expect(page.tokens.map((t) => t.token[0])).toEqual(['G', 'E', 'D', 'I']);
  });
});

describe('listAdminTokens cursor validation', () => {
  function cursorFor(sort: TokenSort, order: SortOrder): string {
    const cursor = listAdminTokens(TOKENS, {
      sort,
      order,
      limit: 2,
    }).nextCursor;
    if (!cursor) throw new Error('Expected a next cursor');
    return cursor;
  }

  function expectInvalidCursor(query: AdminTokenListQuery) {
    expect(() => listAdminTokens(TOKENS, query)).toThrow(
      expect.objectContaining({
        type: 'invalid_cursor',
        loc: ['query', 'cursor'],
      })
    );
  }

  it.each([
    ['created', 'username'],
    ['username', 'created'],
  ] as [TokenSort, TokenSort][])(
    'rejects a cursor from another sort field (%s given a %s cursor)',
    (sort, other) => {
      for (const order of ['asc', 'desc'] as SortOrder[]) {
        const cursor = cursorFor(other, order);
        expectInvalidCursor({ sort, order, limit: 2, cursor });
        expectInvalidCursor({ sort, order, limit: 2, cursor: `p${cursor}` });
      }
    }
  );

  it.each([
    ['asc', 'desc'],
    ['desc', 'asc'],
  ] as [SortOrder, SortOrder][])(
    'rejects a cursor from another sort order (%s given a %s cursor)',
    (order, other) => {
      for (const sort of ['created', 'username'] as TokenSort[]) {
        const cursor = cursorFor(sort, other);
        expectInvalidCursor({ sort, order, limit: 2, cursor });
        expectInvalidCursor({ sort, order, limit: 2, cursor: `p${cursor}` });
      }
    }
  );

  it.each([
    'foo',
    'd1614985055_4234',
    `dnan_${key('a')}`,
    `1614985055_${key('a')}`,
    `x1614985055_${key('a')}`,
  ])('rejects the malformed cursor %s', (cursor) => {
    expectInvalidCursor({ cursor });
  });

  it.each(['Bot-Mobu', 'bot mobu', 'bot-mobu\n', 'bot-\u0000'])(
    'rejects a username cursor for the invalid username %j',
    (username) => {
      expectInvalidCursor({
        sort: 'username',
        cursor: `d1614985055_${username}_${key('a')}`,
      });
    }
  );

  it('accepts a well-formed cursor for a token that does not exist', () => {
    const page = listAdminTokens(TOKENS, {
      sort: 'username',
      cursor: `d1614985055_bot-mobu_${key('a')}`,
    });

    // Every bot-mobu token is newer than the cursor, so the listing resumes
    // with the usernames before it.
    expect(page.tokens.map((t) => t.username)).toEqual([
      'bot-ab',
      'bot-a-service',
    ]);
  });
});

describe('parseAdminTokenListParams', () => {
  function parse(query: string) {
    return parseAdminTokenListParams(new URLSearchParams(query));
  }

  /** The `loc` and `type` of each validation error for a query string. */
  function errorsOf(query: string) {
    return parse(query).errors.map(({ loc, type }) => ({ loc, type }));
  }

  it('maps the API parameters onto a listing query', () => {
    expect(
      parse(
        'token_type=service&username_prefix=bot-mo&scope=read:tap' +
          '&scope=exec:notebook&sort=username&order=asc&limit=50&cursor=abc'
      )
    ).toEqual({
      query: {
        tokenType: 'service',
        usernamePrefix: 'bot-mo',
        scopes: ['read:tap', 'exec:notebook'],
        sort: 'username',
        order: 'asc',
        limit: 50,
        cursor: 'abc',
      },
      errors: [],
    });
    expect(parse('username=bot-mobu')).toEqual({
      query: { username: 'bot-mobu' },
      errors: [],
    });
  });

  it('leaves unset parameters to the listing defaults', () => {
    expect(parse('')).toEqual({ query: {}, errors: [] });
    // An empty cursor is no cursor, as in Gafaelfawr.
    expect(parse('cursor=')).toEqual({ query: {}, errors: [] });
  });

  it('rejects unknown sort fields, sort orders, and token types', () => {
    expect(errorsOf('sort=last_used')).toEqual([
      { loc: ['query', 'sort'], type: 'enum' },
    ]);
    expect(errorsOf('order=up')).toEqual([
      { loc: ['query', 'order'], type: 'enum' },
    ]);
    expect(errorsOf('token_type=bot')).toEqual([
      { loc: ['query', 'token_type'], type: 'enum' },
    ]);
  });

  it('rejects a limit that is not a positive database integer', () => {
    expect(errorsOf('limit=ten')).toEqual([
      { loc: ['query', 'limit'], type: 'int_parsing' },
    ]);
    expect(errorsOf('limit=0')).toEqual([
      { loc: ['query', 'limit'], type: 'greater_than_equal' },
    ]);
    expect(errorsOf('limit=-1')).toEqual([
      { loc: ['query', 'limit'], type: 'greater_than_equal' },
    ]);
    expect(errorsOf(`limit=${2 ** 31}`)).toEqual([
      { loc: ['query', 'limit'], type: 'less_than_equal' },
    ]);
    expect(errorsOf(`limit=${2 ** 31 - 1}`)).toEqual([]);
  });

  it('rejects an invalid username', () => {
    expect(errorsOf('username=Bot_X')).toEqual([
      { loc: ['query', 'username'], type: 'string_pattern_mismatch' },
    ]);
    expect(errorsOf('username=')).toEqual([
      { loc: ['query', 'username'], type: 'string_too_short' },
    ]);
  });

  it('rejects a username prefix with LIKE wildcards or over 64 characters', () => {
    for (const prefix of ['bot_', 'bot-%25', '%25']) {
      expect(errorsOf(`username_prefix=${prefix}`)).toEqual([
        { loc: ['query', 'username_prefix'], type: 'string_pattern_mismatch' },
      ]);
    }
    expect(errorsOf(`username_prefix=${'a'.repeat(65)}`)).toEqual([
      { loc: ['query', 'username_prefix'], type: 'string_too_long' },
    ]);
  });

  it('rejects an invalid scope, locating it by position', () => {
    expect(errorsOf('scope=read:tap&scope=read%20tap')).toEqual([
      { loc: ['query', 'scope', 1], type: 'string_pattern_mismatch' },
    ]);
  });

  it('reports every invalid parameter at once', () => {
    expect(errorsOf('sort=x&order=y')).toHaveLength(2);
  });
});

describe('buildLinkHeader', () => {
  const BASE = 'http://localhost:3000/auth/api/v1/tokens';
  const FIRST = `${BASE}?token_type=service&scope=read%3Atap&limit=50`;
  const current = new URL(`${FIRST}&cursor=dOLD`);

  it('links the first page without a cursor, keeping the other parameters', () => {
    expect(
      buildLinkHeader(current, { nextCursor: null, prevCursor: null })
    ).toBe(`<${FIRST}>; rel="first"`);
  });

  it('adds next and previous links carrying their cursors', () => {
    expect(
      buildLinkHeader(current, { nextCursor: 'dNEXT', prevCursor: 'pdPREV' })
    ).toBe(
      `<${FIRST}>; rel="first", <${FIRST}&cursor=dNEXT>; rel="next", ` +
        `<${FIRST}&cursor=pdPREV>; rel="prev"`
    );
  });
});
