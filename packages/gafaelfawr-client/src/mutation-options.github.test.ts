/**
 * Tests for the GitHub project mutation configurations.
 *
 * Kept apart from `mutation-options.test.ts` because msw and a global `fetch`
 * stub cannot share a file.
 */
import { HttpResponse, http } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { mockGitHubProjects } from './mock-data';
import {
  createGitHubProjectMutationConfig,
  deleteGitHubProjectMutationConfig,
  pruneGitHubProjectList,
  updateGitHubProjectMutationConfig,
} from './mutation-options';
import { gafaelfawrKeys } from './query-keys';

const BASE = 'https://gafaelfawr.example.org/auth/api/v1';
const CSRF = 'csrf-token-value';

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('createGitHubProjectMutationConfig', () => {
  it('creates the project from the request', async () => {
    let sent: unknown;
    server.use(
      http.post(`${BASE}/github/projects`, async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(mockGitHubProjects[1], { status: 201 });
      })
    );

    const request = { repository: 'lsst-sqre/sqr-120', scopes: [] };
    const created = await createGitHubProjectMutationConfig.mutationFn({
      request,
      csrfToken: CSRF,
      baseUrl: BASE,
    });

    expect(sent).toEqual(request);
    expect(created).toEqual(mockGitHubProjects[1]);
  });

  it('invalidates the project listings and the new project detail', () => {
    expect(
      createGitHubProjectMutationConfig.getInvalidateKeys(BASE, 7)
    ).toEqual([
      gafaelfawrKeys.githubProjects(BASE),
      gafaelfawrKeys.githubProject(BASE, 7),
    ]);
  });
});

describe('updateGitHubProjectMutationConfig', () => {
  it('sends the sparse patch for the project', async () => {
    let path: string | undefined;
    let sent: unknown;
    server.use(
      http.patch(`${BASE}/github/projects/:id`, async ({ request }) => {
        path = new URL(request.url).pathname;
        sent = await request.json();
        return HttpResponse.json({ ...mockGitHubProjects[3], enabled: true });
      })
    );

    const updated = await updateGitHubProjectMutationConfig.mutationFn({
      projectId: 4,
      patch: { enabled: true },
      csrfToken: CSRF,
      baseUrl: BASE,
    });

    expect(path).toBe('/auth/api/v1/github/projects/4');
    expect(sent).toEqual({ enabled: true });
    expect(updated.enabled).toBe(true);
  });

  it('invalidates the project listings and the edited project detail', () => {
    expect(
      updateGitHubProjectMutationConfig.getInvalidateKeys(BASE, 4)
    ).toEqual([
      gafaelfawrKeys.githubProjects(BASE),
      gafaelfawrKeys.githubProject(BASE, 4),
    ]);
  });
});

describe('deleteGitHubProjectMutationConfig', () => {
  it('deletes the project', async () => {
    let path: string | undefined;
    server.use(
      http.delete(`${BASE}/github/projects/:id`, ({ request }) => {
        path = new URL(request.url).pathname;
        return new HttpResponse(null, { status: 204 });
      })
    );

    await expect(
      deleteGitHubProjectMutationConfig.mutationFn({
        projectId: 4,
        csrfToken: CSRF,
        baseUrl: BASE,
      })
    ).resolves.toBeUndefined();
    expect(path).toBe('/auth/api/v1/github/projects/4');
  });

  it('invalidates the listings and removes the deleted project detail', () => {
    expect(deleteGitHubProjectMutationConfig.getInvalidateKeys(BASE)).toEqual([
      gafaelfawrKeys.githubProjects(BASE),
    ]);
    expect(deleteGitHubProjectMutationConfig.getRemoveKeys(BASE, 4)).toEqual([
      gafaelfawrKeys.githubProject(BASE, 4),
    ]);
  });
});

describe('pruneGitHubProjectList', () => {
  it('drops the deleted project from a cached listing', () => {
    const pruned = pruneGitHubProjectList(mockGitHubProjects, 4);

    expect(pruned?.map((project) => project.id)).toEqual([1, 2, 3, 5]);
  });

  it('leaves a listing without the project alone', () => {
    expect(
      pruneGitHubProjectList(mockGitHubProjects.slice(0, 2), 4)
    ).toBeUndefined();
  });

  it('leaves data that is not a listing alone', () => {
    expect(pruneGitHubProjectList(undefined, 4)).toBeUndefined();
    expect(pruneGitHubProjectList({ pages: [] }, 4)).toBeUndefined();
  });
});
