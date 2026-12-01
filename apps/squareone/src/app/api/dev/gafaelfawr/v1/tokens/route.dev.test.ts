import {
  fetchAdminTokens,
  type TokenInfo,
  TokenInfoSchema,
} from '@lsst-sqre/gafaelfawr-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getDevState, setDevState } from '@/lib/mocks/devstate';
import {
  deleteDevUserToken,
  getAllDevTokens,
  resetDevUserTokens,
} from '@/lib/mocks/userTokensStore';

import { GET } from './route.dev';

const ORIGIN = 'http://localhost:3000';
// Next.js hands the handler the rewritten URL.
const ROUTE_URL = `${ORIGIN}/api/dev/gafaelfawr/v1/tokens`;

const initialDevState = getDevState();

function get(query = '') {
  return GET(new Request(`${ROUTE_URL}${query ? `?${query}` : ''}`));
}

function seededServiceTokens(): TokenInfo[] {
  return getAllDevTokens().filter((token) => token.token_type === 'service');
}

beforeEach(() => {
  resetDevUserTokens();
  setDevState({ ...initialDevState });
});

afterEach(() => {
  resetDevUserTokens();
  setDevState({ ...initialDevState });
});

describe('GET /api/dev/gafaelfawr/v1/tokens authorization', () => {
  it('answers 401 when the dev session is logged out', async () => {
    setDevState({ loggedIn: false });

    const response = await get();

    expect(response.status).toBe(401);
  });

  it('answers 403 with an ErrorModel body without admin:token', async () => {
    setDevState({ scopes: ['admin:oidc', 'read:tap'] });

    const response = await get('token_type=service&limit=50');

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      detail: [
        { loc: null, msg: 'Permission denied', type: 'permission_denied' },
      ],
    });
  });
});

describe('GET /api/dev/gafaelfawr/v1/tokens listing', () => {
  it('returns a page of seeded service tokens with pagination headers', async () => {
    const total = seededServiceTokens().length;

    const response = await get('token_type=service&limit=50');

    expect(response.status).toBe(200);
    const tokens = (await response.json()) as unknown[];
    expect(tokens).toHaveLength(50);
    for (const token of tokens) {
      expect(TokenInfoSchema.parse(token).token_type).toBe('service');
    }
    expect(response.headers.get('X-Total-Count')).toBe(String(total));
    expect(response.headers.get('Link')).toMatch(/rel="next"/);
  });

  it('links pages through the public /auth/api/v1/tokens path', async () => {
    const response = await get('token_type=service&limit=50');

    const link = response.headers.get('Link') ?? '';
    expect(link).toContain(
      `<${ORIGIN}/auth/api/v1/tokens?token_type=service&limit=50>; rel="first"`
    );
    expect(link).not.toContain('/api/dev/');
  });

  it('reaches every token exactly once through the client’s cursors', async () => {
    // Route the real client's requests to the mock, as the dev rewrite does.
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) =>
      get(new URL(String(input)).search.slice(1))
    );
    const expectedKeys = seededServiceTokens().map((token) => token.token);

    const seen: string[] = [];
    let cursor: string | null = null;
    let pages = 0;
    do {
      const page = await fetchAdminTokens(
        { tokenType: 'service', limit: 50, cursor },
        `${ORIGIN}/auth/api/v1`
      );
      expect(page.totalCount).toBe(expectedKeys.length);
      seen.push(...page.tokens.map((token) => token.token));
      cursor = page.nextCursor;
      pages += 1;
    } while (cursor && pages < 10);

    expect(pages).toBe(2);
    expect(seen).toHaveLength(expectedKeys.length);
    expect(new Set(seen)).toEqual(new Set(expectedKeys));
  });

  it('returns the whole listing without pagination headers given no limit or cursor', async () => {
    const response = await get('token_type=service');

    expect(response.status).toBe(200);
    expect(await response.json()).toHaveLength(seededServiceTokens().length);
    expect(response.headers.has('Link')).toBe(false);
    expect(response.headers.has('X-Total-Count')).toBe(false);
  });

  it('sends pagination headers for a cursor without a limit', async () => {
    const first = await get('token_type=service&limit=50');
    const next = /<([^>]*)>; rel="next"/.exec(
      first.headers.get('Link') ?? ''
    )?.[1];
    const cursor = new URL(next ?? '').searchParams.get('cursor');

    const response = await get(`token_type=service&cursor=${cursor}`);

    expect(response.status).toBe(200);
    expect(await response.json()).toHaveLength(
      seededServiceTokens().length - 50
    );
    expect(response.headers.get('X-Total-Count')).toBe(
      String(seededServiceTokens().length)
    );
    expect(response.headers.get('Link')).not.toMatch(/rel="next"/);
  });

  it('omits unset fields, as Gafaelfawr does', async () => {
    const response = await get('token_type=service');

    const tokens = (await response.json()) as Record<string, unknown>[];
    for (const token of tokens) {
      expect(token).not.toHaveProperty('token_name');
      expect(token).not.toHaveProperty('parent');
    }
    expect(tokens.some((token) => !('expires' in token))).toBe(true);
    expect(tokens.some((token) => typeof token.expires === 'number')).toBe(
      true
    );
  });

  it('filters by exact username and by username prefix', async () => {
    const usernamesFor = async (query: string) =>
      new Set(
        ((await (await get(query)).json()) as TokenInfo[]).map(
          (token) => token.username
        )
      );

    expect(await usernamesFor('username=bot-mobu')).toEqual(
      new Set(['bot-mobu'])
    );
    const prefixed = await usernamesFor('username_prefix=bot-mobu');
    expect(prefixed).toContain('bot-mobu');
    expect(prefixed).toContain('bot-mobu-tap');
  });

  it('keeps only tokens holding every repeated scope', async () => {
    const response = await get(
      'token_type=service&scope=exec:notebook&scope=read:tap'
    );

    const tokens = (await response.json()) as TokenInfo[];
    expect(tokens.length).toBeGreaterThan(0);
    for (const token of tokens) {
      expect(token.scopes).toEqual(
        expect.arrayContaining(['exec:notebook', 'read:tap'])
      );
    }
    expect(tokens.length).toBeLessThan(seededServiceTokens().length);
  });

  it('sorts by username in code-point order with order=asc', async () => {
    const response = await get('token_type=service&sort=username&order=asc');

    const usernames = ((await response.json()) as TokenInfo[]).map(
      (token) => token.username
    );
    expect(usernames).toEqual(
      [...usernames].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
    );
    // "-" sorts before letters, so bot-mobu's tokens come before bot-mobu-tap's.
    expect(usernames.lastIndexOf('bot-mobu')).toBeLessThan(
      usernames.indexOf('bot-mobu-tap')
    );
  });

  it('no longer lists a bot token deleted from the store', async () => {
    const [mobu] = seededServiceTokens().filter(
      (token) => token.username === 'bot-mobu'
    );
    deleteDevUserToken('bot-mobu', mobu.token);

    const tokens = (await (
      await get('username=bot-mobu')
    ).json()) as TokenInfo[];

    expect(tokens.map((token) => token.token)).not.toContain(mobu.token);
  });
});

describe('GET /api/dev/gafaelfawr/v1/tokens errors', () => {
  it('answers 422 conflicting_filters for both username filters', async () => {
    const response = await get('username=bot-mobu&username_prefix=bot-');

    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({
      detail: [
        {
          loc: ['query', 'username_prefix'],
          msg: 'Only one of username and username_prefix may be given',
          type: 'conflicting_filters',
        },
      ],
    });
  });

  it.each([
    ['sort=username&order=desc', 'sort=created&order=desc'],
    ['sort=username&order=desc', 'sort=username&order=asc'],
    ['sort=created&order=asc', 'sort=created&order=desc'],
  ])(
    'answers 422 invalid_cursor for a cursor from %s replayed with %s',
    async (from, replay) => {
      const first = await get(`${from}&limit=5`);
      const next = /<([^>]*)>; rel="next"/.exec(
        first.headers.get('Link') ?? ''
      )?.[1];
      const cursor = new URL(next ?? '').searchParams.get('cursor');

      const response = await get(`${replay}&limit=5&cursor=${cursor}`);

      expect(response.status).toBe(422);
      const body = (await response.json()) as {
        detail: { loc: string[]; type: string }[];
      };
      expect(body.detail[0].type).toBe('invalid_cursor');
      expect(body.detail[0].loc).toEqual(['query', 'cursor']);
    }
  );

  it('answers 422 with FastAPI-style details for invalid parameters', async () => {
    const response = await get('sort=last_used&limit=0');

    expect(response.status).toBe(422);
    const body = (await response.json()) as {
      detail: { loc: string[]; type: string }[];
    };
    expect(body.detail.map(({ loc }) => loc)).toEqual([
      ['query', 'sort'],
      ['query', 'limit'],
    ]);
  });
});
