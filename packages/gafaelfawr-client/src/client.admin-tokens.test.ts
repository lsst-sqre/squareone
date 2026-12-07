/**
 * Tests for the admin token listing, `fetchAdminTokens` in `client.ts`.
 *
 * Like `client.oidc.test.ts`, these drive a real msw server rather than a
 * `vi.stubGlobal('fetch')` double: the contract is mostly HTTP detail (the
 * query string, the `Link` and `X-Total-Count` headers, status codes) that a
 * hand-rolled fetch stub cannot assert faithfully.
 */
import { HttpResponse, http } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { fetchAdminTokens } from './client';
import { GafaelfawrError } from './errors';
import { mockGitHubTokens, mockServiceTokens } from './mock-data';

const BASE = 'https://gafaelfawr.example.org/auth/api/v1';

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

/**
 * Answer `GET {BASE}/tokens` with an empty listing and capture the query
 * string the client sent.
 */
function captureQuery(): { params: () => URLSearchParams } {
  let captured: URLSearchParams | undefined;
  server.use(
    http.get(`${BASE}/tokens`, ({ request }) => {
      captured = new URL(request.url).searchParams;
      return HttpResponse.json([]);
    })
  );
  return {
    params: () => {
      if (!captured) throw new Error('GET /tokens was not requested');
      return captured;
    },
  };
}

describe('fetchAdminTokens', () => {
  describe('query string', () => {
    it('sends every filter under its API parameter name', async () => {
      const query = captureQuery();

      await fetchAdminTokens(
        {
          tokenType: 'service',
          usernamePrefix: 'bot-mo',
          sort: 'username',
          order: 'asc',
          limit: 25,
          cursor: 'aaa_bbb',
        },
        BASE
      );

      const params = query.params();
      expect(params.get('token_type')).toBe('service');
      expect(params.get('username_prefix')).toBe('bot-mo');
      expect(params.get('sort')).toBe('username');
      expect(params.get('order')).toBe('asc');
      expect(params.get('limit')).toBe('25');
      expect(params.get('cursor')).toBe('aaa_bbb');
    });

    it('repeats the scope parameter once per scope', async () => {
      const query = captureQuery();

      await fetchAdminTokens({ scopes: ['read:tap', 'exec:notebook'] }, BASE);

      expect(query.params().getAll('scope')).toEqual([
        'read:tap',
        'exec:notebook',
      ]);
    });

    it('sends username and never username_prefix when both are set', async () => {
      const query = captureQuery();

      await fetchAdminTokens(
        { username: 'bot-mobu', usernamePrefix: 'bot-' },
        BASE
      );

      const params = query.params();
      expect(params.get('username')).toBe('bot-mobu');
      expect(params.has('username_prefix')).toBe(false);
    });

    it('always sends a limit so Gafaelfawr returns pagination headers', async () => {
      const query = captureQuery();

      await fetchAdminTokens({}, BASE);

      expect(Number(query.params().get('limit'))).toBeGreaterThan(0);
    });

    it('omits the filters, sort, and cursor that are not set', async () => {
      const query = captureQuery();

      await fetchAdminTokens(
        { username: '', usernamePrefix: '', scopes: [], cursor: null },
        BASE
      );

      expect([...query.params().keys()]).toEqual(['limit']);
    });

    it('normalizes a trailing slash on the base URL', async () => {
      const query = captureQuery();

      await fetchAdminTokens({}, `${BASE}/`);

      expect(query.params().has('limit')).toBe(true);
    });

    it('sends session credentials', async () => {
      let credentials: RequestCredentials | undefined;
      server.use(
        http.get(`${BASE}/tokens`, ({ request }) => {
          credentials = request.credentials;
          return HttpResponse.json([]);
        })
      );

      await fetchAdminTokens({}, BASE);

      expect(credentials).toBe('include');
    });
  });

  describe('response', () => {
    it('parses the tokens in the body', async () => {
      server.use(
        http.get(`${BASE}/tokens`, () => HttpResponse.json(mockServiceTokens))
      );

      const page = await fetchAdminTokens({ tokenType: 'service' }, BASE);

      expect(page.tokens).toEqual(mockServiceTokens);
    });

    it('parses a listing holding a github token with its project id', async () => {
      const listing = [...mockGitHubTokens, ...mockServiceTokens];
      server.use(http.get(`${BASE}/tokens`, () => HttpResponse.json(listing)));

      const page = await fetchAdminTokens({}, BASE);

      expect(page.tokens).toEqual(listing);
      expect(page.tokens[0].token_type).toBe('github');
      expect(page.tokens[0].github_project_id).toBe(
        mockGitHubTokens[0].github_project_id
      );
    });

    it('takes nextCursor from the rel="next" Link and totalCount from X-Total-Count', async () => {
      server.use(
        http.get(`${BASE}/tokens`, () =>
          HttpResponse.json(mockServiceTokens.slice(0, 2), {
            headers: {
              Link: [
                `<${BASE}/tokens?limit=2>; rel="first"`,
                `<${BASE}/tokens?cursor=pa1700000000_Abc&limit=2>; rel="prev"`,
                `<${BASE}/tokens?cursor=a1800000000_Def&limit=2>; rel="next"`,
              ].join(', '),
              'X-Total-Count': String(mockServiceTokens.length),
            },
          })
        )
      );

      const page = await fetchAdminTokens({ limit: 2 }, BASE);

      expect(page.nextCursor).toBe('a1800000000_Def');
      expect(page.totalCount).toBe(mockServiceTokens.length);
    });

    it('reports no next cursor on the last page', async () => {
      server.use(
        http.get(`${BASE}/tokens`, () =>
          HttpResponse.json(mockServiceTokens.slice(0, 1), {
            headers: {
              Link: `<${BASE}/tokens?limit=2>; rel="first"`,
              'X-Total-Count': '1',
            },
          })
        )
      );

      const page = await fetchAdminTokens({ limit: 2 }, BASE);

      expect(page.nextCursor).toBeNull();
      expect(page.totalCount).toBe(1);
    });

    it('rejects a body that is not a token list', async () => {
      server.use(
        http.get(`${BASE}/tokens`, () =>
          HttpResponse.json([{ username: 'bot-mobu' }])
        )
      );

      await expect(fetchAdminTokens({}, BASE)).rejects.toThrow();
    });
  });

  describe('errors', () => {
    /** Answer `GET {BASE}/tokens` with an error and return what is thrown. */
    async function errorFor(response: Response): Promise<GafaelfawrError> {
      server.use(http.get(`${BASE}/tokens`, () => response));
      const error = await fetchAdminTokens({}, BASE).catch(
        (err: unknown) => err
      );
      expect(error).toBeInstanceOf(GafaelfawrError);
      return error as GafaelfawrError;
    }

    it('maps a 403 to a GafaelfawrError with the ErrorModel message', async () => {
      const error = await errorFor(
        HttpResponse.json(
          {
            detail: [
              {
                msg: 'Token does not have required scope admin:token',
                type: 'permission_denied',
              },
            ],
          },
          { status: 403 }
        )
      );

      expect(error.statusCode).toBe(403);
      expect(error.message).toBe(
        'Token does not have required scope admin:token'
      );
    });

    it('maps a 405 from a Gafaelfawr without the endpoint', async () => {
      const error = await errorFor(
        HttpResponse.json({ detail: 'Method Not Allowed' }, { status: 405 })
      );

      expect(error.statusCode).toBe(405);
      expect(error.message).toBe('Method Not Allowed');
    });

    it('maps a 422 with its located ErrorModel message', async () => {
      const error = await errorFor(
        HttpResponse.json(
          {
            detail: [
              {
                loc: ['query', 'username_prefix'],
                msg: 'Cannot combine username and username_prefix',
                type: 'conflicting_filters',
              },
            ],
          },
          { status: 422 }
        )
      );

      expect(error.statusCode).toBe(422);
      expect(error.message).toBe(
        'query.username_prefix: Cannot combine username and username_prefix'
      );
    });

    it('falls back to the status line when the body is not an ErrorModel', async () => {
      const error = await errorFor(
        new HttpResponse('<html>Bad gateway</html>', {
          status: 502,
          statusText: 'Bad Gateway',
        })
      );

      expect(error.statusCode).toBe(502);
      expect(error.message).toBe('Failed to list tokens: 502 Bad Gateway');
    });
  });
});
