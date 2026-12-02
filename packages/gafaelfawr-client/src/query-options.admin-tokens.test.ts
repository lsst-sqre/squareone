/**
 * Tests for the admin token listing query options.
 *
 * Kept apart from `query-options.test.ts` for the same reason as
 * `client.admin-tokens.test.ts`: msw and a global `fetch` stub cannot share a
 * file.
 */
import { HttpResponse, http } from 'msw';
import { setupServer } from 'msw/node';
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { GafaelfawrError } from './errors';
import { mockServiceTokens } from './mock-data';
import { gafaelfawrKeys } from './query-keys';
import { adminTokensQueryOptions } from './query-options';
import type { AdminTokenFilters, AdminTokenListPage } from './types';

const BASE = 'https://gafaelfawr.example.org/auth/api/v1';

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

/** A silent logger so expected failures do not spam the test output. */
const logger = { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() };

const filters: AdminTokenFilters = {
  tokenType: 'service',
  sort: 'username',
  order: 'asc',
  limit: 2,
};

/** Run the options' query function for one page. */
function fetchPage(
  opts: ReturnType<typeof adminTokensQueryOptions>,
  pageParam: string | null
): Promise<AdminTokenListPage> {
  // biome-ignore lint/style/noNonNullAssertion: test assertion
  return Promise.resolve(opts.queryFn!({ pageParam } as never));
}

describe('adminTokensQueryOptions', () => {
  it('uses the admin token list key for its base URL and filters', () => {
    expect(adminTokensQueryOptions(filters, BASE).queryKey).toEqual(
      gafaelfawrKeys.adminTokensList(BASE, filters)
    );
  });

  it('fetches the first page without a cursor', async () => {
    let params: URLSearchParams | undefined;
    server.use(
      http.get(`${BASE}/tokens`, ({ request }) => {
        params = new URL(request.url).searchParams;
        return HttpResponse.json(mockServiceTokens.slice(0, 2), {
          headers: {
            Link: `<${BASE}/tokens?cursor=a1_next&limit=2>; rel="next"`,
            'X-Total-Count': String(mockServiceTokens.length),
          },
        });
      })
    );

    const opts = adminTokensQueryOptions(filters, BASE);
    const page = await fetchPage(opts, opts.initialPageParam);

    expect(params?.has('cursor')).toBe(false);
    expect(params?.get('token_type')).toBe('service');
    expect(page.tokens).toHaveLength(2);
    expect(page.nextCursor).toBe('a1_next');
    expect(page.totalCount).toBe(mockServiceTokens.length);
  });

  it('fetches a later page with its cursor', async () => {
    let cursor: string | null | undefined;
    server.use(
      http.get(`${BASE}/tokens`, ({ request }) => {
        cursor = new URL(request.url).searchParams.get('cursor');
        return HttpResponse.json([]);
      })
    );

    await fetchPage(adminTokensQueryOptions(filters, BASE), 'a1_next');

    expect(cursor).toBe('a1_next');
  });

  it('takes the next page param from the next cursor', () => {
    const opts = adminTokensQueryOptions(filters, BASE);
    const getNextPageParam = opts.getNextPageParam as (
      lastPage: AdminTokenListPage
    ) => string | null;

    expect(
      getNextPageParam({ tokens: [], nextCursor: 'a1_next', totalCount: 3 })
    ).toBe('a1_next');
    expect(
      getNextPageParam({ tokens: [], nextCursor: null, totalCount: 3 })
    ).toBeNull();
  });

  it('rethrows a 403 rather than swallowing it, without reporting it', async () => {
    server.use(
      http.get(`${BASE}/tokens`, () =>
        HttpResponse.json(
          { detail: [{ msg: 'denied', type: 'permission_denied' }] },
          { status: 403 }
        )
      )
    );

    const reportError = vi.fn();
    const opts = adminTokensQueryOptions(filters, BASE, {
      logger,
      reportError,
    });
    const error = await fetchPage(opts, null).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(GafaelfawrError);
    expect((error as GafaelfawrError).statusCode).toBe(403);
    expect(logger.error).toHaveBeenCalled();
    expect(reportError).not.toHaveBeenCalled();
  });

  it('reports a 5xx to the injected reporter and still rejects', async () => {
    server.use(
      http.get(`${BASE}/tokens`, () =>
        HttpResponse.text('boom', { status: 503 })
      )
    );

    const reportError = vi.fn();
    const opts = adminTokensQueryOptions(filters, BASE, {
      logger,
      reportError,
      context: { site: 'admin-tokens' },
    });
    await expect(fetchPage(opts, null)).rejects.toThrow(GafaelfawrError);

    expect(reportError).toHaveBeenCalledTimes(1);
    expect(reportError.mock.calls[0][1]).toEqual({ site: 'admin-tokens' });
  });

  it('does not retry a client error but does retry a server error', () => {
    const opts = adminTokensQueryOptions(filters, BASE);
    const retry = opts.retry as (count: number, error: Error) => boolean;

    expect(retry(0, new GafaelfawrError('denied', 403))).toBe(false);
    expect(retry(0, new GafaelfawrError('no endpoint', 405))).toBe(false);
    expect(retry(0, new GafaelfawrError('bad cursor', 422))).toBe(false);
    expect(retry(0, new GafaelfawrError('boom', 503))).toBe(true);
  });
});
