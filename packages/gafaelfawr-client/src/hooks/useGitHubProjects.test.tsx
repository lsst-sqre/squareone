/**
 * Tests for the GitHub project hooks.
 *
 * Drives msw rather than a `fetch` stub, as the OIDC client hook tests do, so
 * the hooks exercise real status codes and CSRF headers end to end, including
 * the collection 404 that means GitHub Actions token exchange is not
 * configured.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { setupServer } from 'msw/node';
import type { ReactNode } from 'react';
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import type { GafaelfawrError } from '../errors';
import { mockGitHubProjects, mockLoginInfo } from '../mock-data';
import { gafaelfawrKeys } from '../query-keys';

import { useCreateGitHubProject } from './useCreateGitHubProject';
import { useDeleteGitHubProject } from './useDeleteGitHubProject';
import { useGitHubProject } from './useGitHubProject';
import { useGitHubProjects } from './useGitHubProjects';
import { useUpdateGitHubProject } from './useUpdateGitHubProject';

// The hooks fall back to the relative default base URL when no repertoire URL
// is given; jsdom resolves that against its own origin.
const BASE = 'http://localhost:3000/auth/api/v1';
const KEY_BASE = '/auth/api/v1';

const server = setupServer(
  http.get(`${BASE}/login`, () => HttpResponse.json(mockLoginInfo))
);

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

/** A silent logger so expected failures do not spam the test output. */
const logger = { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() };

/** A Gafaelfawr `ErrorModel` body with one entry. */
function errorModel(msg: string, type: string, loc: string[] | null = null) {
  return { detail: [{ loc, msg, type }] };
}

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { Wrapper, queryClient };
}

/** Wait until the login-info query has produced a CSRF token. */
async function waitForCsrf(queryClient: QueryClient) {
  await waitFor(() => {
    expect(queryClient.getQueryData(gafaelfawrKeys.loginInfo())).toBeTruthy();
  });
}

/** Gafaelfawr's answer for a project that does not exist. */
function projectGone(projectId: number) {
  return HttpResponse.json(
    errorModel(`GitHub project ${projectId} not found`, 'not_found'),
    { status: 404 }
  );
}

/**
 * The failures other than a 404 that a project change can meet: refusals
 * that leave the project in place, GitHub being unreachable, and a request
 * that never reached Gafaelfawr.
 */
const failuresOtherThanNotFound = [
  [
    'a 409',
    () =>
      HttpResponse.json(
        errorModel('Overlaps GitHub project 2', 'github_project_overlap'),
        { status: 409 }
      ),
  ],
  [
    'a 422',
    () =>
      HttpResponse.json(
        errorModel('Unknown repository', 'unknown_repository', [
          'body',
          'repository',
        ]),
        { status: 422 }
      ),
  ],
  [
    'a 502',
    () =>
      HttpResponse.json(
        errorModel('GitHub is unavailable', 'github_unavailable'),
        { status: 502 }
      ),
  ],
  ['a network error', () => HttpResponse.error()],
] as const;

/**
 * Serve the unfiltered project listing from `stored`, which a test replaces
 * to change what Gafaelfawr holds behind the page's back, counting requests.
 */
function serveListing(initial = mockGitHubProjects) {
  const listing = { stored: initial, requests: 0 };
  server.use(
    http.get(`${BASE}/github/projects`, () => {
      listing.requests += 1;
      return HttpResponse.json(listing.stored);
    })
  );
  return listing;
}

/**
 * Render `useMutationHook` beside the unfiltered project listing, as a
 * listing page does, and wait for both the listing and the CSRF token.
 */
async function renderWithListing<T>(useMutationHook: () => T) {
  const { Wrapper, queryClient } = createWrapper();
  const rendered = renderHook(
    () => ({ listing: useGitHubProjects(), mutation: useMutationHook() }),
    { wrapper: Wrapper }
  );
  await waitFor(() => {
    expect(rendered.result.current.listing.projects).toBeDefined();
  });
  await waitForCsrf(queryClient);
  return { ...rendered, queryClient };
}

describe('useGitHubProjects', () => {
  it('lists the projects under the unfiltered listing key', async () => {
    server.use(
      http.get(`${BASE}/github/projects`, () =>
        HttpResponse.json(mockGitHubProjects)
      )
    );
    const { Wrapper, queryClient } = createWrapper();

    const { result } = renderHook(() => useGitHubProjects(), {
      wrapper: Wrapper,
    });

    await waitFor(() => {
      expect(result.current.projects).toEqual(mockGitHubProjects);
    });
    expect(result.current.isNotConfigured).toBe(false);
    expect(result.current.error).toBeNull();
    expect(
      queryClient.getQueryData(gafaelfawrKeys.githubProjectsList(KEY_BASE, {}))
    ).toEqual(mockGitHubProjects);
  });

  it('filters the listing on the server and keys it by the filters', async () => {
    let template: string | null = null;
    server.use(
      http.get(`${BASE}/github/projects`, ({ request }) => {
        template = new URL(request.url).searchParams.get('template');
        return HttpResponse.json(mockGitHubProjects.slice(0, 2));
      })
    );
    const { Wrapper, queryClient } = createWrapper();

    const { result } = renderHook(
      () => useGitHubProjects({ template: 'technote' }),
      { wrapper: Wrapper }
    );

    await waitFor(() => {
      expect(result.current.projects).toHaveLength(2);
    });
    expect(template).toBe('technote');
    expect(
      queryClient.getQueryData(
        gafaelfawrKeys.githubProjectsList(KEY_BASE, { template: 'technote' })
      )
    ).toHaveLength(2);
  });

  it('flags a collection 404 as token exchange not configured', async () => {
    server.use(
      http.get(`${BASE}/github/projects`, () =>
        HttpResponse.json(
          errorModel('GitHub Actions token exchange not configured', 'x'),
          { status: 404 }
        )
      )
    );
    const { Wrapper } = createWrapper();

    const { result } = renderHook(
      () => useGitHubProjects({}, undefined, { logger }),
      { wrapper: Wrapper }
    );

    await waitFor(() => {
      expect(result.current.isNotConfigured).toBe(true);
    });
    expect(result.current.projects).toBeUndefined();
  });

  it('surfaces a 403 as an error with its status and type, not as unconfigured', async () => {
    server.use(
      http.get(`${BASE}/github/projects`, () =>
        HttpResponse.json(
          errorModel('Permission denied', 'permission_denied'),
          {
            status: 403,
          }
        )
      )
    );
    const { Wrapper } = createWrapper();

    const { result } = renderHook(
      () => useGitHubProjects({}, undefined, { logger }),
      { wrapper: Wrapper }
    );

    await waitFor(() => {
      expect(result.current.error).toBeTruthy();
    });
    expect(result.current.isNotConfigured).toBe(false);
    const error = result.current.error as GafaelfawrError;
    expect(error.statusCode).toBe(403);
    expect(error.errorType).toBe('permission_denied');
    expect(error.message).toBe('Permission denied');
  });
});

describe('useGitHubProject', () => {
  it('fetches one project under the detail key', async () => {
    server.use(
      http.get(`${BASE}/github/projects/3`, () =>
        HttpResponse.json(mockGitHubProjects[2])
      )
    );
    const { Wrapper, queryClient } = createWrapper();

    const { result } = renderHook(() => useGitHubProject(3), {
      wrapper: Wrapper,
    });

    await waitFor(() => {
      expect(result.current.project).toEqual(mockGitHubProjects[2]);
    });
    expect(result.current.isNotFound).toBe(false);
    expect(
      queryClient.getQueryData(gafaelfawrKeys.githubProject(KEY_BASE, 3))
    ).toEqual(mockGitHubProjects[2]);
  });

  it('stays idle without a project id', () => {
    const { Wrapper } = createWrapper();

    const { result } = renderHook(() => useGitHubProject(undefined), {
      wrapper: Wrapper,
    });

    expect(result.current.project).toBeUndefined();
    expect(result.current.isLoading).toBe(false);
  });

  it('stays idle while paused with enabled: false', () => {
    const { Wrapper } = createWrapper();

    // No handler for the detail route: a request would fail the test.
    const { result } = renderHook(
      () => useGitHubProject(3, undefined, { enabled: false }),
      { wrapper: Wrapper }
    );

    expect(result.current.isLoading).toBe(false);
    expect(result.current.project).toBeUndefined();
  });

  it('flags a missing project', async () => {
    server.use(
      http.get(`${BASE}/github/projects/99`, () =>
        HttpResponse.json(errorModel('GitHub project 99 not found', 'x'), {
          status: 404,
        })
      )
    );
    const { Wrapper } = createWrapper();

    const { result } = renderHook(
      () => useGitHubProject(99, undefined, { logger }),
      { wrapper: Wrapper }
    );

    await waitFor(() => {
      expect(result.current.isNotFound).toBe(true);
    });
  });

  it('does not take a 403 for a missing project', async () => {
    server.use(
      http.get(`${BASE}/github/projects/3`, () =>
        HttpResponse.json(
          errorModel('Permission denied', 'permission_denied'),
          {
            status: 403,
          }
        )
      )
    );
    const { Wrapper } = createWrapper();

    const { result } = renderHook(
      () => useGitHubProject(3, undefined, { logger }),
      { wrapper: Wrapper }
    );

    await waitFor(() => {
      expect(result.current.error).toBeTruthy();
    });
    expect(result.current.isNotFound).toBe(false);
  });
});

describe('useCreateGitHubProject', () => {
  const request = {
    repository: 'lsst-sqre/sqr-120',
    scopes: ['exec:linkcheck'],
  };

  it('creates a project with the CSRF token and invalidates the listings and its detail', async () => {
    let csrf: string | null = null;
    server.use(
      http.post(`${BASE}/github/projects`, ({ request: req }) => {
        csrf = req.headers.get('x-csrf-token');
        return HttpResponse.json(mockGitHubProjects[1], { status: 201 });
      })
    );
    const { Wrapper, queryClient } = createWrapper();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

    const { result } = renderHook(() => useCreateGitHubProject(), {
      wrapper: Wrapper,
    });
    await waitForCsrf(queryClient);

    let createdId: number | undefined;
    await act(async () => {
      createdId = (await result.current.createGitHubProject(request)).id;
    });

    expect(createdId).toBe(mockGitHubProjects[1].id);
    expect(csrf).toBe(mockLoginInfo.csrf);
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: gafaelfawrKeys.githubProjects(KEY_BASE),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: gafaelfawrKeys.githubProject(
        KEY_BASE,
        mockGitHubProjects[1].id
      ),
    });
    expect(result.current.error).toBeNull();
  });

  it('exposes a 409 with its status, error type and message', async () => {
    server.use(
      http.post(`${BASE}/github/projects`, () =>
        HttpResponse.json(
          errorModel('Overlaps GitHub project 2', 'github_project_overlap'),
          { status: 409 }
        )
      )
    );
    const { Wrapper, queryClient } = createWrapper();

    const { result } = renderHook(() => useCreateGitHubProject(), {
      wrapper: Wrapper,
    });
    await waitForCsrf(queryClient);

    await act(async () => {
      await result.current.createGitHubProject(request).catch(() => undefined);
    });

    expect(result.current.error).toMatchObject({
      status: 409,
      message: 'Overlaps GitHub project 2',
      errorType: 'github_project_overlap',
      loc: null,
    });

    act(() => {
      result.current.reset();
    });
    expect(result.current.error).toBeNull();
  });

  it('refuses to create without a CSRF token', async () => {
    server.use(
      http.get(`${BASE}/login`, () =>
        HttpResponse.text('nope', { status: 401 })
      )
    );
    const { Wrapper } = createWrapper();

    const { result } = renderHook(() => useCreateGitHubProject(), {
      wrapper: Wrapper,
    });

    await act(async () => {
      await expect(result.current.createGitHubProject(request)).rejects.toThrow(
        /CSRF/
      );
    });
    expect(result.current.error?.status).toBe(401);
  });
});

describe('useUpdateGitHubProject', () => {
  it('PATCHes the project and invalidates the listings and its detail', async () => {
    let sent: unknown;
    server.use(
      http.patch(`${BASE}/github/projects/4`, async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ ...mockGitHubProjects[3], enabled: true });
      })
    );
    const { Wrapper, queryClient } = createWrapper();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

    const { result } = renderHook(() => useUpdateGitHubProject(), {
      wrapper: Wrapper,
    });
    await waitForCsrf(queryClient);

    await act(async () => {
      await result.current.updateGitHubProject(4, { enabled: true });
    });

    expect(sent).toEqual({ enabled: true });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: gafaelfawrKeys.githubProjects(KEY_BASE),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: gafaelfawrKeys.githubProject(KEY_BASE, 4),
    });
  });

  it('writes the updated project into cached listings before invalidating them', async () => {
    const enabled = { ...mockGitHubProjects[3], enabled: true };
    server.use(
      http.patch(`${BASE}/github/projects/4`, () => HttpResponse.json(enabled))
    );
    const { Wrapper, queryClient } = createWrapper();
    const listKey = gafaelfawrKeys.githubProjectsList(KEY_BASE, {});
    const otherKey = gafaelfawrKeys.githubProjectsList(KEY_BASE, {
      template: 'technote',
    });
    queryClient.setQueryData(listKey, mockGitHubProjects);
    queryClient.setQueryData(otherKey, mockGitHubProjects.slice(0, 2));
    const untouched = queryClient.getQueryData(otherKey);

    const { result } = renderHook(() => useUpdateGitHubProject(), {
      wrapper: Wrapper,
    });
    await waitForCsrf(queryClient);

    await act(async () => {
      await result.current.updateGitHubProject(4, { enabled: true });
    });

    // The listing shows the change at once, without waiting for a refetch.
    expect(
      queryClient
        .getQueryData<typeof mockGitHubProjects>(listKey)
        ?.find((project) => project.id === 4)
    ).toEqual(enabled);
    // A listing that never held the project keeps its data as it was.
    expect(queryClient.getQueryData(otherKey)).toBe(untouched);
    // Written before invalidating, so the listings still refetch when shown.
    expect(queryClient.getQueryState(listKey)?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(otherKey)?.isInvalidated).toBe(true);
  });

  it('writes the updated project into its cached detail before invalidating it', async () => {
    const disabled = { ...mockGitHubProjects[2], enabled: false };
    server.use(
      http.patch(`${BASE}/github/projects/3`, () => HttpResponse.json(disabled))
    );
    const { Wrapper, queryClient } = createWrapper();
    const detailKey = gafaelfawrKeys.githubProject(KEY_BASE, 3);
    queryClient.setQueryData(detailKey, mockGitHubProjects[2]);

    const { result } = renderHook(() => useUpdateGitHubProject(), {
      wrapper: Wrapper,
    });
    await waitForCsrf(queryClient);

    await act(async () => {
      await result.current.updateGitHubProject(3, { enabled: false });
    });

    // A detail page shows the change at once, without waiting for a refetch.
    expect(queryClient.getQueryData(detailKey)).toEqual(disabled);
    // Written before invalidating, so the detail still refetches when shown.
    expect(queryClient.getQueryState(detailKey)?.isInvalidated).toBe(true);
  });

  it('exposes a 422 with the field location it names', async () => {
    server.use(
      http.patch(`${BASE}/github/projects/3`, () =>
        HttpResponse.json(
          errorModel('Lifetime above the maximum', 'invalid_max_lifetime', [
            'body',
            'max_lifetime',
          ]),
          { status: 422 }
        )
      )
    );
    const { Wrapper, queryClient } = createWrapper();

    const { result } = renderHook(() => useUpdateGitHubProject(), {
      wrapper: Wrapper,
    });
    await waitForCsrf(queryClient);

    await act(async () => {
      await result.current
        .updateGitHubProject(3, { max_lifetime: 86400 })
        .catch(() => undefined);
    });

    expect(result.current.error).toMatchObject({
      status: 422,
      message: 'Lifetime above the maximum',
      errorType: 'invalid_max_lifetime',
      loc: ['body', 'max_lifetime'],
    });
  });

  it('refetches the listings and its detail when the project is gone (404)', async () => {
    const listing = serveListing();
    server.use(http.patch(`${BASE}/github/projects/4`, () => projectGone(4)));
    const { result, queryClient } = await renderWithListing(() =>
      useUpdateGitHubProject()
    );
    const detailKey = gafaelfawrKeys.githubProject(KEY_BASE, 4);
    queryClient.setQueryData(detailKey, mockGitHubProjects[3]);
    // Another administrator deletes the project behind the page's back.
    listing.stored = mockGitHubProjects.filter((project) => project.id !== 4);

    await act(async () => {
      await result.current.mutation
        .updateGitHubProject(4, { enabled: true })
        .catch(() => undefined);
    });

    // The listing refetches at once, without waiting for window focus, and
    // drops the project.
    await waitFor(() => {
      expect(
        result.current.listing.projects?.map((project) => project.id)
      ).toEqual([1, 2, 3, 5]);
    });
    expect(listing.requests).toBe(2);
    expect(queryClient.getQueryState(detailKey)?.isInvalidated).toBe(true);
    expect(result.current.mutation.error?.status).toBe(404);
  });

  it.each(failuresOtherThanNotFound)(
    'invalidates nothing on %s',
    async (_label, respond) => {
      server.use(http.patch(`${BASE}/github/projects/4`, respond));
      const { Wrapper, queryClient } = createWrapper();
      const listKey = gafaelfawrKeys.githubProjectsList(KEY_BASE, {});
      const detailKey = gafaelfawrKeys.githubProject(KEY_BASE, 4);
      queryClient.setQueryData(listKey, mockGitHubProjects);
      queryClient.setQueryData(detailKey, mockGitHubProjects[3]);

      const { result } = renderHook(() => useUpdateGitHubProject(), {
        wrapper: Wrapper,
      });
      await waitForCsrf(queryClient);

      await act(async () => {
        await result.current
          .updateGitHubProject(4, { enabled: true })
          .catch(() => undefined);
      });

      expect(result.current.error).not.toBeNull();
      expect(queryClient.getQueryState(listKey)?.isInvalidated).toBe(false);
      expect(queryClient.getQueryState(detailKey)?.isInvalidated).toBe(false);
    }
  );
});

describe('useDeleteGitHubProject', () => {
  it('drops the project from cached listings, invalidates them, and removes its detail', async () => {
    server.use(
      http.delete(
        `${BASE}/github/projects/4`,
        () => new HttpResponse(null, { status: 204 })
      )
    );
    const { Wrapper, queryClient } = createWrapper();
    const listKey = gafaelfawrKeys.githubProjectsList(KEY_BASE, {});
    const otherKey = gafaelfawrKeys.githubProjectsList(KEY_BASE, {
      template: 'technote',
    });
    queryClient.setQueryData(listKey, mockGitHubProjects);
    queryClient.setQueryData(otherKey, mockGitHubProjects.slice(0, 2));
    queryClient.setQueryData(
      gafaelfawrKeys.githubProject(KEY_BASE, 4),
      mockGitHubProjects[3]
    );
    const untouched = queryClient.getQueryData(otherKey);

    const { result } = renderHook(() => useDeleteGitHubProject(), {
      wrapper: Wrapper,
    });
    await waitForCsrf(queryClient);

    await act(async () => {
      await result.current.deleteGitHubProject(4);
    });

    expect(
      queryClient
        .getQueryData<typeof mockGitHubProjects>(listKey)
        ?.map((project) => project.id)
    ).toEqual([1, 2, 3, 5]);
    // A listing that never held the project keeps its data as it was.
    expect(queryClient.getQueryData(otherKey)).toBe(untouched);
    // Pruned before invalidating, so the listings still refetch when shown.
    expect(queryClient.getQueryState(listKey)?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(otherKey)?.isInvalidated).toBe(true);
    expect(
      queryClient.getQueryState(gafaelfawrKeys.githubProject(KEY_BASE, 4))
    ).toBeUndefined();
  });

  it('exposes a 404 for a project that is already gone', async () => {
    server.use(
      http.delete(`${BASE}/github/projects/99`, () =>
        HttpResponse.json(errorModel('GitHub project 99 not found', 'x'), {
          status: 404,
        })
      )
    );
    const { Wrapper, queryClient } = createWrapper();

    const { result } = renderHook(() => useDeleteGitHubProject(), {
      wrapper: Wrapper,
    });
    await waitForCsrf(queryClient);

    await act(async () => {
      await result.current.deleteGitHubProject(99).catch(() => undefined);
    });

    expect(result.current.error).toMatchObject({
      status: 404,
      message: 'GitHub project 99 not found',
    });
  });

  it('refetches the listings and its detail when the project is gone (404)', async () => {
    const listing = serveListing();
    server.use(http.delete(`${BASE}/github/projects/4`, () => projectGone(4)));
    const { result, queryClient } = await renderWithListing(() =>
      useDeleteGitHubProject()
    );
    const detailKey = gafaelfawrKeys.githubProject(KEY_BASE, 4);
    queryClient.setQueryData(detailKey, mockGitHubProjects[3]);
    // Another administrator deletes the project behind the page's back.
    listing.stored = mockGitHubProjects.filter((project) => project.id !== 4);

    await act(async () => {
      await result.current.mutation
        .deleteGitHubProject(4)
        .catch(() => undefined);
    });

    // The listing refetches at once, without waiting for window focus, and
    // drops the project.
    await waitFor(() => {
      expect(
        result.current.listing.projects?.map((project) => project.id)
      ).toEqual([1, 2, 3, 5]);
    });
    expect(listing.requests).toBe(2);
    // Invalidated rather than removed, so a detail page showing the project
    // refetches it into its not-found state.
    expect(queryClient.getQueryState(detailKey)?.isInvalidated).toBe(true);
    expect(result.current.mutation.error?.status).toBe(404);
  });

  it.each(failuresOtherThanNotFound)(
    'invalidates nothing on %s',
    async (_label, respond) => {
      server.use(http.delete(`${BASE}/github/projects/4`, respond));
      const { Wrapper, queryClient } = createWrapper();
      const listKey = gafaelfawrKeys.githubProjectsList(KEY_BASE, {});
      const detailKey = gafaelfawrKeys.githubProject(KEY_BASE, 4);
      queryClient.setQueryData(listKey, mockGitHubProjects);
      queryClient.setQueryData(detailKey, mockGitHubProjects[3]);

      const { result } = renderHook(() => useDeleteGitHubProject(), {
        wrapper: Wrapper,
      });
      await waitForCsrf(queryClient);

      await act(async () => {
        await result.current.deleteGitHubProject(4).catch(() => undefined);
      });

      expect(result.current.error).not.toBeNull();
      expect(queryClient.getQueryData(listKey)).toEqual(mockGitHubProjects);
      expect(queryClient.getQueryState(listKey)?.isInvalidated).toBe(false);
      expect(queryClient.getQueryState(detailKey)?.isInvalidated).toBe(false);
    }
  );
});
