/**
 * Tests for the GitHub project template hooks and the provisioning hook.
 *
 * Drives msw, as `useGitHubProjects.test.tsx` does, so the hooks exercise real
 * status codes and CSRF headers end to end: the collection 404 that means
 * token exchange is not configured, the 201 / 200 split on provisioning, and
 * the 409 / 422 errors the template pages branch on.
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
import {
  mockGitHubProjects,
  mockGitHubProjectTemplates,
  mockLoginInfo,
} from '../mock-data';
import { gafaelfawrKeys } from '../query-keys';
import type { GitHubProjectProvisionResult } from '../types';

import { useCreateGitHubProjectTemplate } from './useCreateGitHubProjectTemplate';
import { useDeleteGitHubProjectTemplate } from './useDeleteGitHubProjectTemplate';
import { useGitHubProjectTemplate } from './useGitHubProjectTemplate';
import { useGitHubProjectTemplates } from './useGitHubProjectTemplates';
import { useProvisionGitHubProject } from './useProvisionGitHubProject';
import { useUpdateGitHubProjectTemplate } from './useUpdateGitHubProjectTemplate';

// The hooks fall back to the relative default base URL when no repertoire URL
// is given; jsdom resolves that against its own origin.
const BASE = 'http://localhost:3000/auth/api/v1';
const KEY_BASE = '/auth/api/v1';
const TEMPLATES = `${BASE}/github/project-templates`;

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

/** Gafaelfawr's answer for a template that does not exist. */
function templateGone(name: string) {
  return HttpResponse.json(
    errorModel(`GitHub project template ${name} not found`, 'not_found'),
    { status: 404 }
  );
}

/**
 * The failures other than a 404 that a template change can meet: refusals
 * that leave the template in place, GitHub being unreachable, and a request
 * that never reached Gafaelfawr.
 */
const failuresOtherThanNotFound = [
  [
    'a 409',
    () =>
      HttpResponse.json(
        errorModel(
          '2 GitHub projects were provisioned from template technote',
          'template_in_use'
        ),
        { status: 409 }
      ),
  ],
  [
    'a 422',
    () =>
      HttpResponse.json(
        errorModel('Unknown owner', 'unknown_owner', ['body', 'owners']),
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
 * Serve the template listing from `stored`, which a test replaces to change
 * what Gafaelfawr holds behind the page's back, counting requests.
 */
function serveListing(initial = mockGitHubProjectTemplates) {
  const listing = { stored: initial, requests: 0 };
  server.use(
    http.get(TEMPLATES, () => {
      listing.requests += 1;
      return HttpResponse.json(listing.stored);
    })
  );
  return listing;
}

/**
 * Render `useMutationHook` beside the template listing, as the listing page
 * does, and wait for both the listing and the CSRF token.
 */
async function renderWithListing<T>(useMutationHook: () => T) {
  const { Wrapper, queryClient } = createWrapper();
  const rendered = renderHook(
    () => ({
      listing: useGitHubProjectTemplates(),
      mutation: useMutationHook(),
    }),
    { wrapper: Wrapper }
  );
  await waitFor(() => {
    expect(rendered.result.current.listing.templates).toBeDefined();
  });
  await waitForCsrf(queryClient);
  return { ...rendered, queryClient };
}

describe('useGitHubProjectTemplates', () => {
  it('lists the templates under the listing key', async () => {
    server.use(
      http.get(TEMPLATES, () => HttpResponse.json(mockGitHubProjectTemplates))
    );
    const { Wrapper, queryClient } = createWrapper();

    const { result } = renderHook(() => useGitHubProjectTemplates(), {
      wrapper: Wrapper,
    });

    await waitFor(() => {
      expect(result.current.templates).toEqual(mockGitHubProjectTemplates);
    });
    expect(result.current.isNotConfigured).toBe(false);
    expect(result.current.error).toBeNull();
    expect(
      queryClient.getQueryData(gafaelfawrKeys.githubProjectTemplates(KEY_BASE))
    ).toEqual(mockGitHubProjectTemplates);
  });

  it('flags a collection 404 as token exchange not configured', async () => {
    server.use(
      http.get(TEMPLATES, () =>
        HttpResponse.json(
          errorModel('GitHub Actions token exchange not configured', 'x'),
          { status: 404 }
        )
      )
    );
    const { Wrapper } = createWrapper();

    const { result } = renderHook(
      () => useGitHubProjectTemplates(undefined, { logger }),
      { wrapper: Wrapper }
    );

    await waitFor(() => {
      expect(result.current.isNotConfigured).toBe(true);
    });
    expect(result.current.templates).toBeUndefined();
  });

  it('surfaces a 403 as an error with its status and type, not as unconfigured', async () => {
    server.use(
      http.get(TEMPLATES, () =>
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
      () => useGitHubProjectTemplates(undefined, { logger }),
      { wrapper: Wrapper }
    );

    await waitFor(() => {
      expect(result.current.error).toBeTruthy();
    });
    expect(result.current.isNotConfigured).toBe(false);
    const error = result.current.error as GafaelfawrError;
    expect(error.statusCode).toBe(403);
    expect(error.errorType).toBe('permission_denied');
  });

  it('invalidates the template listing on request', async () => {
    server.use(
      http.get(TEMPLATES, () => HttpResponse.json(mockGitHubProjectTemplates))
    );
    const { Wrapper, queryClient } = createWrapper();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

    const { result } = renderHook(() => useGitHubProjectTemplates(), {
      wrapper: Wrapper,
    });
    await waitFor(() => {
      expect(result.current.templates).toBeDefined();
    });

    act(() => {
      result.current.invalidate();
    });

    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: gafaelfawrKeys.githubProjectTemplates(KEY_BASE),
    });
  });
});

describe('useGitHubProjectTemplate', () => {
  it('fetches one template under the detail key', async () => {
    server.use(
      http.get(`${TEMPLATES}/technote`, () =>
        HttpResponse.json(mockGitHubProjectTemplates[0])
      )
    );
    const { Wrapper, queryClient } = createWrapper();

    const { result } = renderHook(() => useGitHubProjectTemplate('technote'), {
      wrapper: Wrapper,
    });

    await waitFor(() => {
      expect(result.current.template).toEqual(mockGitHubProjectTemplates[0]);
    });
    expect(result.current.isNotFound).toBe(false);
    expect(
      queryClient.getQueryData(
        gafaelfawrKeys.githubProjectTemplate(KEY_BASE, 'technote')
      )
    ).toEqual(mockGitHubProjectTemplates[0]);
  });

  it('stays idle without a template name', () => {
    const { Wrapper } = createWrapper();

    const { result } = renderHook(() => useGitHubProjectTemplate(undefined), {
      wrapper: Wrapper,
    });

    expect(result.current.template).toBeUndefined();
    expect(result.current.isLoading).toBe(false);
  });

  it('stays idle while paused with enabled: false', () => {
    const { Wrapper } = createWrapper();

    // No handler for the detail route: a request would fail the test.
    const { result } = renderHook(
      () => useGitHubProjectTemplate('technote', undefined, { enabled: false }),
      { wrapper: Wrapper }
    );

    expect(result.current.isLoading).toBe(false);
    expect(result.current.template).toBeUndefined();
  });

  it('flags a missing template', async () => {
    server.use(
      http.get(`${TEMPLATES}/nope`, () =>
        HttpResponse.json(
          errorModel('GitHub project template nope not found', 'x'),
          { status: 404 }
        )
      )
    );
    const { Wrapper } = createWrapper();

    const { result } = renderHook(
      () => useGitHubProjectTemplate('nope', undefined, { logger }),
      { wrapper: Wrapper }
    );

    await waitFor(() => {
      expect(result.current.isNotFound).toBe(true);
    });
  });

  it('does not take a 403 for a missing template', async () => {
    server.use(
      http.get(`${TEMPLATES}/technote`, () =>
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
      () => useGitHubProjectTemplate('technote', undefined, { logger }),
      { wrapper: Wrapper }
    );

    await waitFor(() => {
      expect(result.current.error).toBeTruthy();
    });
    expect(result.current.isNotFound).toBe(false);
  });
});

describe('useCreateGitHubProjectTemplate', () => {
  const request = {
    name: 'times-square',
    owners: ['lsst'],
    scopes: ['exec:notebook'],
  };

  it('creates a template with the CSRF token and invalidates the listing and its detail', async () => {
    let csrf: string | null = null;
    server.use(
      http.post(TEMPLATES, ({ request: req }) => {
        csrf = req.headers.get('x-csrf-token');
        return HttpResponse.json(mockGitHubProjectTemplates[1], {
          status: 201,
        });
      })
    );
    const { Wrapper, queryClient } = createWrapper();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

    const { result } = renderHook(() => useCreateGitHubProjectTemplate(), {
      wrapper: Wrapper,
    });
    await waitForCsrf(queryClient);

    let createdName: string | undefined;
    await act(async () => {
      createdName = (await result.current.createGitHubProjectTemplate(request))
        .name;
    });

    expect(createdName).toBe('times-square');
    expect(csrf).toBe(mockLoginInfo.csrf);
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: gafaelfawrKeys.githubProjectTemplates(KEY_BASE),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: gafaelfawrKeys.githubProjectTemplate(KEY_BASE, 'times-square'),
    });
    expect(result.current.isCreating).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('exposes a 409 for a duplicate name with its status and message', async () => {
    server.use(
      http.post(TEMPLATES, () =>
        HttpResponse.json(
          errorModel(
            'GitHub project template times-square already exists',
            'duplicate_template'
          ),
          { status: 409 }
        )
      )
    );
    const { Wrapper, queryClient } = createWrapper();

    const { result } = renderHook(() => useCreateGitHubProjectTemplate(), {
      wrapper: Wrapper,
    });
    await waitForCsrf(queryClient);

    await act(async () => {
      await result.current
        .createGitHubProjectTemplate(request)
        .catch(() => undefined);
    });

    expect(result.current.error).toMatchObject({
      status: 409,
      message: 'GitHub project template times-square already exists',
      errorType: 'duplicate_template',
    });

    act(() => {
      result.current.reset();
    });
    expect(result.current.error).toBeNull();
  });

  it('exposes a 422 unknown_owner with the field location it names', async () => {
    server.use(
      http.post(TEMPLATES, () =>
        HttpResponse.json(
          errorModel('GitHub owner lsst not found', 'unknown_owner', [
            'body',
            'owners',
          ]),
          { status: 422 }
        )
      )
    );
    const { Wrapper, queryClient } = createWrapper();

    const { result } = renderHook(() => useCreateGitHubProjectTemplate(), {
      wrapper: Wrapper,
    });
    await waitForCsrf(queryClient);

    await act(async () => {
      await result.current
        .createGitHubProjectTemplate(request)
        .catch(() => undefined);
    });

    expect(result.current.error).toMatchObject({
      status: 422,
      errorType: 'unknown_owner',
      loc: ['body', 'owners'],
    });
  });

  it('refuses to create without a CSRF token', async () => {
    server.use(
      http.get(`${BASE}/login`, () =>
        HttpResponse.text('nope', { status: 401 })
      )
    );
    const { Wrapper } = createWrapper();

    const { result } = renderHook(() => useCreateGitHubProjectTemplate(), {
      wrapper: Wrapper,
    });

    await act(async () => {
      await expect(
        result.current.createGitHubProjectTemplate(request)
      ).rejects.toThrow(/CSRF/);
    });
    expect(result.current.error?.status).toBe(401);
  });
});

describe('useUpdateGitHubProjectTemplate', () => {
  it('PATCHes the template and invalidates the listing and its detail', async () => {
    let sent: unknown;
    server.use(
      http.patch(`${TEMPLATES}/technote`, async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({
          ...mockGitHubProjectTemplates[0],
          enabled: false,
        });
      })
    );
    const { Wrapper, queryClient } = createWrapper();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

    const { result } = renderHook(() => useUpdateGitHubProjectTemplate(), {
      wrapper: Wrapper,
    });
    await waitForCsrf(queryClient);

    let updated: boolean | undefined;
    await act(async () => {
      updated = (
        await result.current.updateGitHubProjectTemplate('technote', {
          enabled: false,
        })
      ).enabled;
    });

    expect(updated).toBe(false);
    expect(sent).toEqual({ enabled: false });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: gafaelfawrKeys.githubProjectTemplates(KEY_BASE),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: gafaelfawrKeys.githubProjectTemplate(KEY_BASE, 'technote'),
    });
    expect(invalidateSpy).not.toHaveBeenCalledWith({
      queryKey: gafaelfawrKeys.githubProjects(KEY_BASE),
    });
  });

  it('writes the updated template into the cached listing and its detail before invalidating them', async () => {
    const disabled = { ...mockGitHubProjectTemplates[0], enabled: false };
    server.use(
      http.patch(`${TEMPLATES}/technote`, () => HttpResponse.json(disabled))
    );
    const { Wrapper, queryClient } = createWrapper();
    const listKey = gafaelfawrKeys.githubProjectTemplates(KEY_BASE);
    const detailKey = gafaelfawrKeys.githubProjectTemplate(
      KEY_BASE,
      'technote'
    );
    queryClient.setQueryData(listKey, mockGitHubProjectTemplates);
    queryClient.setQueryData(detailKey, mockGitHubProjectTemplates[0]);

    const { result } = renderHook(() => useUpdateGitHubProjectTemplate(), {
      wrapper: Wrapper,
    });
    await waitForCsrf(queryClient);

    await act(async () => {
      await result.current.updateGitHubProjectTemplate('technote', {
        enabled: false,
      });
    });

    // The listing's badge and the detail page follow at once, without
    // waiting for a refetch.
    expect(queryClient.getQueryData(listKey)).toEqual([
      disabled,
      mockGitHubProjectTemplates[1],
      mockGitHubProjectTemplates[2],
    ]);
    expect(queryClient.getQueryData(detailKey)).toEqual(disabled);
    // Written before invalidating, so both still refetch when shown.
    expect(queryClient.getQueryState(listKey)?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(detailKey)?.isInvalidated).toBe(true);
  });

  it('exposes a 422 with the field location it names', async () => {
    server.use(
      http.patch(`${TEMPLATES}/technote`, () =>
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

    const { result } = renderHook(() => useUpdateGitHubProjectTemplate(), {
      wrapper: Wrapper,
    });
    await waitForCsrf(queryClient);

    await act(async () => {
      await result.current
        .updateGitHubProjectTemplate('technote', { max_lifetime: 86400 })
        .catch(() => undefined);
    });

    expect(result.current.error).toMatchObject({
      status: 422,
      message: 'Lifetime above the maximum',
      errorType: 'invalid_max_lifetime',
      loc: ['body', 'max_lifetime'],
    });
  });

  it('refetches the listing and its detail when the template is gone (404)', async () => {
    const listing = serveListing();
    server.use(
      http.patch(`${TEMPLATES}/technote`, () => templateGone('technote'))
    );
    const { result, queryClient } = await renderWithListing(() =>
      useUpdateGitHubProjectTemplate()
    );
    const detailKey = gafaelfawrKeys.githubProjectTemplate(
      KEY_BASE,
      'technote'
    );
    queryClient.setQueryData(detailKey, mockGitHubProjectTemplates[0]);
    // Another administrator deletes the template behind the page's back.
    listing.stored = mockGitHubProjectTemplates.slice(1);

    await act(async () => {
      await result.current.mutation
        .updateGitHubProjectTemplate('technote', { enabled: false })
        .catch(() => undefined);
    });

    // The listing refetches at once, without waiting for window focus, and
    // drops the template.
    await waitFor(() => {
      expect(
        result.current.listing.templates?.map((template) => template.name)
      ).toEqual(['times-square', 'legacy-docs']);
    });
    expect(listing.requests).toBe(2);
    expect(queryClient.getQueryState(detailKey)?.isInvalidated).toBe(true);
    expect(result.current.mutation.error?.status).toBe(404);
  });

  it.each(failuresOtherThanNotFound)(
    'invalidates nothing on %s',
    async (_label, respond) => {
      server.use(http.patch(`${TEMPLATES}/technote`, respond));
      const { Wrapper, queryClient } = createWrapper();
      const listKey = gafaelfawrKeys.githubProjectTemplates(KEY_BASE);
      const detailKey = gafaelfawrKeys.githubProjectTemplate(
        KEY_BASE,
        'technote'
      );
      queryClient.setQueryData(listKey, mockGitHubProjectTemplates);
      queryClient.setQueryData(detailKey, mockGitHubProjectTemplates[0]);

      const { result } = renderHook(() => useUpdateGitHubProjectTemplate(), {
        wrapper: Wrapper,
      });
      await waitForCsrf(queryClient);

      await act(async () => {
        await result.current
          .updateGitHubProjectTemplate('technote', { enabled: false })
          .catch(() => undefined);
      });

      expect(result.current.error).not.toBeNull();
      expect(queryClient.getQueryState(listKey)?.isInvalidated).toBe(false);
      expect(queryClient.getQueryState(detailKey)?.isInvalidated).toBe(false);
    }
  );
});

describe('useDeleteGitHubProjectTemplate', () => {
  it('drops the template from the cached listing, invalidates it, and removes its detail', async () => {
    server.use(
      http.delete(
        `${TEMPLATES}/legacy-docs`,
        () => new HttpResponse(null, { status: 204 })
      )
    );
    const { Wrapper, queryClient } = createWrapper();
    const listKey = gafaelfawrKeys.githubProjectTemplates(KEY_BASE);
    const detailKey = gafaelfawrKeys.githubProjectTemplate(
      KEY_BASE,
      'legacy-docs'
    );
    queryClient.setQueryData(listKey, mockGitHubProjectTemplates);
    queryClient.setQueryData(detailKey, mockGitHubProjectTemplates[2]);

    const { result } = renderHook(() => useDeleteGitHubProjectTemplate(), {
      wrapper: Wrapper,
    });
    await waitForCsrf(queryClient);

    await act(async () => {
      await result.current.deleteGitHubProjectTemplate('legacy-docs');
    });

    expect(
      queryClient
        .getQueryData<typeof mockGitHubProjectTemplates>(listKey)
        ?.map((template) => template.name)
    ).toEqual(['technote', 'times-square']);
    // Pruned before invalidating, so the listing still refetches when shown.
    expect(queryClient.getQueryState(listKey)?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(detailKey)).toBeUndefined();
    expect(result.current.error).toBeNull();
  });

  it('exposes a 409 for a template in use and leaves the cache alone', async () => {
    const msg = '2 GitHub projects were provisioned from template technote';
    server.use(
      http.delete(`${TEMPLATES}/technote`, () =>
        HttpResponse.json(errorModel(msg, 'template_in_use'), { status: 409 })
      )
    );
    const { Wrapper, queryClient } = createWrapper();
    const listKey = gafaelfawrKeys.githubProjectTemplates(KEY_BASE);
    queryClient.setQueryData(listKey, mockGitHubProjectTemplates);

    const { result } = renderHook(() => useDeleteGitHubProjectTemplate(), {
      wrapper: Wrapper,
    });
    await waitForCsrf(queryClient);

    await act(async () => {
      await result.current
        .deleteGitHubProjectTemplate('technote')
        .catch(() => undefined);
    });

    expect(result.current.error).toMatchObject({
      status: 409,
      message: msg,
      errorType: 'template_in_use',
    });
    expect(queryClient.getQueryData(listKey)).toEqual(
      mockGitHubProjectTemplates
    );
  });

  it('refetches the listing and its detail when the template is gone (404)', async () => {
    const listing = serveListing();
    server.use(
      http.delete(`${TEMPLATES}/legacy-docs`, () => templateGone('legacy-docs'))
    );
    const { result, queryClient } = await renderWithListing(() =>
      useDeleteGitHubProjectTemplate()
    );
    const detailKey = gafaelfawrKeys.githubProjectTemplate(
      KEY_BASE,
      'legacy-docs'
    );
    queryClient.setQueryData(detailKey, mockGitHubProjectTemplates[2]);
    // Another administrator deletes the template behind the page's back.
    listing.stored = mockGitHubProjectTemplates.slice(0, 2);

    await act(async () => {
      await result.current.mutation
        .deleteGitHubProjectTemplate('legacy-docs')
        .catch(() => undefined);
    });

    // The listing refetches at once, without waiting for window focus, and
    // drops the template.
    await waitFor(() => {
      expect(
        result.current.listing.templates?.map((template) => template.name)
      ).toEqual(['technote', 'times-square']);
    });
    expect(listing.requests).toBe(2);
    // Invalidated rather than removed, so a detail page showing the template
    // refetches it into its not-found state.
    expect(queryClient.getQueryState(detailKey)?.isInvalidated).toBe(true);
    expect(result.current.mutation.error?.status).toBe(404);
  });

  it.each(failuresOtherThanNotFound)(
    'invalidates nothing on %s',
    async (_label, respond) => {
      server.use(http.delete(`${TEMPLATES}/technote`, respond));
      const { Wrapper, queryClient } = createWrapper();
      const listKey = gafaelfawrKeys.githubProjectTemplates(KEY_BASE);
      const detailKey = gafaelfawrKeys.githubProjectTemplate(
        KEY_BASE,
        'technote'
      );
      queryClient.setQueryData(listKey, mockGitHubProjectTemplates);
      queryClient.setQueryData(detailKey, mockGitHubProjectTemplates[0]);

      const { result } = renderHook(() => useDeleteGitHubProjectTemplate(), {
        wrapper: Wrapper,
      });
      await waitForCsrf(queryClient);

      await act(async () => {
        await result.current
          .deleteGitHubProjectTemplate('technote')
          .catch(() => undefined);
      });

      expect(result.current.error).not.toBeNull();
      expect(queryClient.getQueryState(listKey)?.isInvalidated).toBe(false);
      expect(queryClient.getQueryState(detailKey)?.isInvalidated).toBe(false);
    }
  );
});

describe('useProvisionGitHubProject', () => {
  const request = {
    repository: 'lsst-sqre/sqr-120',
    requested_by: 'gafaelfawr:vera',
  };

  it('provisions with the CSRF token, reports a 201 as created, and invalidates the project lists and its detail', async () => {
    let csrf: string | null = null;
    let sent: unknown;
    server.use(
      http.post(`${TEMPLATES}/technote/projects`, async ({ request: req }) => {
        csrf = req.headers.get('x-csrf-token');
        sent = await req.json();
        return HttpResponse.json(mockGitHubProjects[1], { status: 201 });
      })
    );
    const { Wrapper, queryClient } = createWrapper();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

    const { result } = renderHook(() => useProvisionGitHubProject(), {
      wrapper: Wrapper,
    });
    await waitForCsrf(queryClient);

    let outcome: GitHubProjectProvisionResult | undefined;
    await act(async () => {
      outcome = await result.current.provisionGitHubProject(
        'technote',
        request
      );
    });

    expect(outcome).toEqual({ project: mockGitHubProjects[1], created: true });
    expect(csrf).toBe(mockLoginInfo.csrf);
    expect(sent).toEqual(request);
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: gafaelfawrKeys.githubProjects(KEY_BASE),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: gafaelfawrKeys.githubProject(
        KEY_BASE,
        mockGitHubProjects[1].id
      ),
    });
    expect(result.current.isProvisioning).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('reports a 200 as a project that already existed, without an error', async () => {
    server.use(
      http.post(`${TEMPLATES}/technote/projects`, () =>
        HttpResponse.json(mockGitHubProjects[1], { status: 200 })
      )
    );
    const { Wrapper, queryClient } = createWrapper();

    const { result } = renderHook(() => useProvisionGitHubProject(), {
      wrapper: Wrapper,
    });
    await waitForCsrf(queryClient);

    let outcome: GitHubProjectProvisionResult | undefined;
    await act(async () => {
      outcome = await result.current.provisionGitHubProject(
        'technote',
        request
      );
    });

    expect(outcome?.created).toBe(false);
    expect(outcome?.project).toEqual(mockGitHubProjects[1]);
    expect(result.current.error).toBeNull();
  });

  it('exposes a 409 template_disabled with its status and message', async () => {
    const msg = 'GitHub project template legacy-docs is disabled';
    server.use(
      http.post(`${TEMPLATES}/legacy-docs/projects`, () =>
        HttpResponse.json(errorModel(msg, 'template_disabled'), {
          status: 409,
        })
      )
    );
    const { Wrapper, queryClient } = createWrapper();

    const { result } = renderHook(() => useProvisionGitHubProject(), {
      wrapper: Wrapper,
    });
    await waitForCsrf(queryClient);

    await act(async () => {
      await result.current
        .provisionGitHubProject('legacy-docs', request)
        .catch(() => undefined);
    });

    expect(result.current.error).toMatchObject({
      status: 409,
      message: msg,
      errorType: 'template_disabled',
    });

    act(() => {
      result.current.reset();
    });
    expect(result.current.error).toBeNull();
  });

  it('exposes a 422 repository_not_allowed with the field location it names', async () => {
    server.use(
      http.post(`${TEMPLATES}/technote/projects`, () =>
        HttpResponse.json(
          errorModel(
            'Owner lsst is not allowed by template technote',
            'repository_not_allowed',
            ['body', 'repository']
          ),
          { status: 422 }
        )
      )
    );
    const { Wrapper, queryClient } = createWrapper();

    const { result } = renderHook(() => useProvisionGitHubProject(), {
      wrapper: Wrapper,
    });
    await waitForCsrf(queryClient);

    await act(async () => {
      await result.current
        .provisionGitHubProject('technote', { repository: 'lsst/sqr-120' })
        .catch(() => undefined);
    });

    expect(result.current.error).toMatchObject({
      status: 422,
      message: 'Owner lsst is not allowed by template technote',
      errorType: 'repository_not_allowed',
      loc: ['body', 'repository'],
    });
  });

  it('refuses to provision without a CSRF token', async () => {
    server.use(
      http.get(`${BASE}/login`, () =>
        HttpResponse.text('nope', { status: 401 })
      )
    );
    const { Wrapper } = createWrapper();

    const { result } = renderHook(() => useProvisionGitHubProject(), {
      wrapper: Wrapper,
    });

    await act(async () => {
      await expect(
        result.current.provisionGitHubProject('technote', request)
      ).rejects.toThrow(/CSRF/);
    });
    expect(result.current.error?.status).toBe(401);
  });
});
