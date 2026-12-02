import {
  type AdminTokenRequest,
  CreateTokenResponseSchema,
  createServiceToken,
  ErrorResponseSchema,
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

import { GET, POST } from './route.dev';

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

  it('lists the seeded github token for token_type=github', async () => {
    const response = await get('token_type=github');

    expect(response.status).toBe(200);
    const tokens = (await response.json()) as TokenInfo[];
    expect(tokens.length).toBeGreaterThan(0);
    for (const token of tokens) {
      const parsed = TokenInfoSchema.parse(token);
      expect(parsed.token_type).toBe('github');
      expect(parsed.username.startsWith('bot-gh-')).toBe(true);
      expect(parsed.github_project_id).toEqual(expect.any(Number));
    }
  });

  it('keeps the github token out of the service token listing', async () => {
    const response = await get('token_type=service');

    const tokens = (await response.json()) as TokenInfo[];
    expect(tokens.some((token) => token.token_type === 'github')).toBe(false);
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

/** POST `body` to the mock, as JSON unless it is already a string. */
function post(body: unknown) {
  return POST(
    new Request(ROUTE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    })
  );
}

/** A valid service-token creation request, as the /new page sends it. */
const SERVICE_TOKEN_REQUEST: AdminTokenRequest = {
  username: 'bot-new-service',
  token_type: 'service',
  scopes: ['exec:notebook', 'read:tap'],
  expires: null,
};

describe('POST /api/dev/gafaelfawr/v1/tokens authorization', () => {
  it('answers 401 when the dev session is logged out', async () => {
    setDevState({ loggedIn: false });

    const response = await post(SERVICE_TOKEN_REQUEST);

    expect(response.status).toBe(401);
  });

  it('answers 403 with an ErrorModel body without admin:token', async () => {
    setDevState({ scopes: ['admin:oidc', 'read:tap'] });

    const response = await post(SERVICE_TOKEN_REQUEST);

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      detail: [
        { loc: null, msg: 'Permission denied', type: 'permission_denied' },
      ],
    });
    expect(
      getAllDevTokens().some((token) => token.username === 'bot-new-service')
    ).toBe(false);
  });
});

describe('POST /api/dev/gafaelfawr/v1/tokens creation', () => {
  it('creates a service token and returns the one-time token string', async () => {
    const response = await post(SERVICE_TOKEN_REQUEST);

    expect(response.status).toBe(201);
    const { token } = CreateTokenResponseSchema.parse(await response.json());
    const [created] = getAllDevTokens().filter(
      (stored) => stored.username === 'bot-new-service'
    );
    // The token string is `gt-<key>.<secret>`, its key the stored token's.
    expect(token).toMatch(new RegExp(`^gt-${created.token}\\.[^.]+$`));
    expect(response.headers.get('Location')).toBe(
      `/auth/api/v1/users/bot-new-service/tokens/${created.token}`
    );
  });

  it('lists the created token in the admin listing', async () => {
    await post({ ...SERVICE_TOKEN_REQUEST, expires: 2000000000 });

    const tokens = (await (
      await get('token_type=service&username=bot-new-service')
    ).json()) as TokenInfo[];

    expect(tokens).toHaveLength(1);
    expect(tokens[0]).toMatchObject({
      username: 'bot-new-service',
      token_type: 'service',
      scopes: ['exec:notebook', 'read:tap'],
      expires: 2000000000,
    });
  });

  it('works end to end through the client’s createServiceToken', async () => {
    // Route the real client's requests to the mock, as the dev rewrite does.
    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) =>
      POST(new Request(String(input), init))
    );

    const { token } = await createServiceToken(
      { username: 'bot-mobu', token_type: 'service', scopes: ['read:tap'] },
      'csrf-token',
      `${ORIGIN}/auth/api/v1`
    );

    expect(token).toMatch(/^gt-/);
    const mobu = getAllDevTokens().filter(
      (stored) => stored.username === 'bot-mobu'
    );
    expect(mobu.some((stored) => token.startsWith(`gt-${stored.token}.`))).toBe(
      true
    );
  });
});

describe('POST /api/dev/gafaelfawr/v1/tokens validation', () => {
  it.each([
    ['a user token type', { ...SERVICE_TOKEN_REQUEST, token_type: 'user' }],
    ['no username', { token_type: 'service', scopes: [] }],
    ['an empty username', { ...SERVICE_TOKEN_REQUEST, username: '' }],
    ['scopes that are not a list', { ...SERVICE_TOKEN_REQUEST, scopes: 'x' }],
    ['a zero uid', { ...SERVICE_TOKEN_REQUEST, uid: 0 }],
  ])(
    'answers 422 for a body with %s, storing nothing',
    async (_label, body) => {
      const before = getAllDevTokens().length;

      const response = await post(body);

      expect(response.status).toBe(422);
      const detail = ErrorResponseSchema.parse(await response.json()).detail;
      expect(Array.isArray(detail)).toBe(true);
      expect(getAllDevTokens()).toHaveLength(before);
    }
  );

  it('points the 422 at the offending body field', async () => {
    const response = await post({
      ...SERVICE_TOKEN_REQUEST,
      token_type: 'user',
    });

    const body = (await response.json()) as {
      detail: { loc: (string | number)[] }[];
    };
    expect(body.detail[0].loc).toEqual(['body', 'token_type']);
  });

  it('answers 422 for a body that is not JSON', async () => {
    const response = await post('not json');

    expect(response.status).toBe(422);
    const body = (await response.json()) as { detail: { loc: string[] }[] };
    expect(body.detail[0].loc).toEqual(['body']);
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
