/**
 * Tests for the GitHub project, project template and provisioning mutation
 * configurations.
 *
 * Kept apart from `mutation-options.test.ts` because msw and a global `fetch`
 * stub cannot share a file.
 */
import { HttpResponse, http } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { mockGitHubProjects, mockGitHubProjectTemplates } from './mock-data';
import {
  createGitHubProjectMutationConfig,
  createGitHubProjectTemplateMutationConfig,
  deleteGitHubProjectMutationConfig,
  deleteGitHubProjectTemplateMutationConfig,
  provisionGitHubProjectMutationConfig,
  pruneGitHubProjectList,
  pruneGitHubProjectTemplateList,
  replaceGitHubProjectInList,
  replaceGitHubProjectTemplateInList,
  updateGitHubProjectMutationConfig,
  updateGitHubProjectTemplateMutationConfig,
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

describe('replaceGitHubProjectInList', () => {
  it('puts the updated project in place of the cached one', () => {
    const updated = { ...mockGitHubProjects[3], enabled: true };

    const replaced = replaceGitHubProjectInList(mockGitHubProjects, updated);

    expect(replaced?.map((project) => project.id)).toEqual([1, 2, 3, 4, 5]);
    expect(replaced?.[3]).toEqual(updated);
    expect(replaced?.[0]).toBe(mockGitHubProjects[0]);
  });

  it('leaves a listing without the project alone', () => {
    expect(
      replaceGitHubProjectInList(
        mockGitHubProjects.slice(0, 2),
        mockGitHubProjects[3]
      )
    ).toBeUndefined();
  });

  it('leaves data that is not a listing alone', () => {
    expect(
      replaceGitHubProjectInList(undefined, mockGitHubProjects[3])
    ).toBeUndefined();
    expect(
      replaceGitHubProjectInList({ pages: [] }, mockGitHubProjects[3])
    ).toBeUndefined();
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

  it('invalidates the listings and the project detail on a 404', () => {
    expect(
      deleteGitHubProjectMutationConfig.getNotFoundInvalidateKeys(BASE, 4)
    ).toEqual([
      gafaelfawrKeys.githubProjects(BASE),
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

describe('createGitHubProjectTemplateMutationConfig', () => {
  it('creates the template from the request', async () => {
    let sent: unknown;
    server.use(
      http.post(`${BASE}/github/project-templates`, async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(mockGitHubProjectTemplates[1], {
          status: 201,
        });
      })
    );

    const request = {
      name: 'times-square',
      owners: ['lsst'],
      scopes: ['exec:notebook'],
    };
    const created = await createGitHubProjectTemplateMutationConfig.mutationFn({
      request,
      csrfToken: CSRF,
      baseUrl: BASE,
    });

    expect(sent).toEqual(request);
    expect(created).toEqual(mockGitHubProjectTemplates[1]);
  });

  it('invalidates the template listing and the new template detail', () => {
    expect(
      createGitHubProjectTemplateMutationConfig.getInvalidateKeys(
        BASE,
        'times-square'
      )
    ).toEqual([
      gafaelfawrKeys.githubProjectTemplates(BASE),
      gafaelfawrKeys.githubProjectTemplate(BASE, 'times-square'),
    ]);
  });
});

describe('updateGitHubProjectTemplateMutationConfig', () => {
  it('sends the sparse patch for the template', async () => {
    let path: string | undefined;
    let sent: unknown;
    server.use(
      http.patch(
        `${BASE}/github/project-templates/:name`,
        async ({ request }) => {
          path = new URL(request.url).pathname;
          sent = await request.json();
          return HttpResponse.json({
            ...mockGitHubProjectTemplates[0],
            enabled: false,
          });
        }
      )
    );

    const updated = await updateGitHubProjectTemplateMutationConfig.mutationFn({
      name: 'technote',
      patch: { enabled: false },
      csrfToken: CSRF,
      baseUrl: BASE,
    });

    expect(path).toBe('/auth/api/v1/github/project-templates/technote');
    expect(sent).toEqual({ enabled: false });
    expect(updated.enabled).toBe(false);
  });

  it('invalidates the template listing and the edited template detail', () => {
    expect(
      updateGitHubProjectTemplateMutationConfig.getInvalidateKeys(
        BASE,
        'technote'
      )
    ).toEqual([
      gafaelfawrKeys.githubProjectTemplates(BASE),
      gafaelfawrKeys.githubProjectTemplate(BASE, 'technote'),
    ]);
  });
});

describe('deleteGitHubProjectTemplateMutationConfig', () => {
  it('deletes the template', async () => {
    let path: string | undefined;
    server.use(
      http.delete(`${BASE}/github/project-templates/:name`, ({ request }) => {
        path = new URL(request.url).pathname;
        return new HttpResponse(null, { status: 204 });
      })
    );

    await expect(
      deleteGitHubProjectTemplateMutationConfig.mutationFn({
        name: 'legacy-docs',
        csrfToken: CSRF,
        baseUrl: BASE,
      })
    ).resolves.toBeUndefined();
    expect(path).toBe('/auth/api/v1/github/project-templates/legacy-docs');
  });

  it('invalidates the listing and removes the deleted template detail', () => {
    expect(
      deleteGitHubProjectTemplateMutationConfig.getInvalidateKeys(BASE)
    ).toEqual([gafaelfawrKeys.githubProjectTemplates(BASE)]);
    expect(
      deleteGitHubProjectTemplateMutationConfig.getRemoveKeys(
        BASE,
        'legacy-docs'
      )
    ).toEqual([gafaelfawrKeys.githubProjectTemplate(BASE, 'legacy-docs')]);
  });

  it('invalidates the listing and the template detail on a 404', () => {
    expect(
      deleteGitHubProjectTemplateMutationConfig.getNotFoundInvalidateKeys(
        BASE,
        'legacy-docs'
      )
    ).toEqual([
      gafaelfawrKeys.githubProjectTemplates(BASE),
      gafaelfawrKeys.githubProjectTemplate(BASE, 'legacy-docs'),
    ]);
  });
});

describe('replaceGitHubProjectTemplateInList', () => {
  it('puts the updated template in place of the cached one', () => {
    const updated = { ...mockGitHubProjectTemplates[0], enabled: false };

    const replaced = replaceGitHubProjectTemplateInList(
      mockGitHubProjectTemplates,
      updated
    );

    expect(replaced?.map((template) => template.name)).toEqual([
      'technote',
      'times-square',
      'legacy-docs',
    ]);
    expect(replaced?.[0]).toEqual(updated);
    expect(replaced?.[1]).toBe(mockGitHubProjectTemplates[1]);
  });

  it('leaves a listing without the template alone', () => {
    expect(
      replaceGitHubProjectTemplateInList(
        mockGitHubProjectTemplates.slice(1),
        mockGitHubProjectTemplates[0]
      )
    ).toBeUndefined();
  });

  it('leaves data that is not a listing alone', () => {
    expect(
      replaceGitHubProjectTemplateInList(
        undefined,
        mockGitHubProjectTemplates[0]
      )
    ).toBeUndefined();
    expect(
      replaceGitHubProjectTemplateInList(
        { pages: [] },
        mockGitHubProjectTemplates[0]
      )
    ).toBeUndefined();
  });
});

describe('pruneGitHubProjectTemplateList', () => {
  it('drops the deleted template from a cached listing', () => {
    const pruned = pruneGitHubProjectTemplateList(
      mockGitHubProjectTemplates,
      'legacy-docs'
    );

    expect(pruned?.map((template) => template.name)).toEqual([
      'technote',
      'times-square',
    ]);
  });

  it('leaves a listing without the template alone', () => {
    expect(
      pruneGitHubProjectTemplateList(
        mockGitHubProjectTemplates.slice(0, 2),
        'legacy-docs'
      )
    ).toBeUndefined();
  });

  it('leaves data that is not a listing alone', () => {
    expect(
      pruneGitHubProjectTemplateList(undefined, 'legacy-docs')
    ).toBeUndefined();
    expect(
      pruneGitHubProjectTemplateList({ pages: [] }, 'legacy-docs')
    ).toBeUndefined();
  });
});

describe('provisionGitHubProjectMutationConfig', () => {
  it('provisions from the template and reports whether it created the project', async () => {
    let path: string | undefined;
    let sent: unknown;
    server.use(
      http.post(
        `${BASE}/github/project-templates/:name/projects`,
        async ({ request }) => {
          path = new URL(request.url).pathname;
          sent = await request.json();
          return HttpResponse.json(mockGitHubProjects[1], { status: 201 });
        }
      )
    );

    const request = { repository: 'lsst-sqre/sqr-120' };
    const result = await provisionGitHubProjectMutationConfig.mutationFn({
      templateName: 'technote',
      request,
      csrfToken: CSRF,
      baseUrl: BASE,
    });

    expect(path).toBe(
      '/auth/api/v1/github/project-templates/technote/projects'
    );
    expect(sent).toEqual(request);
    expect(result).toEqual({ project: mockGitHubProjects[1], created: true });
  });

  it('invalidates the project listings and the provisioned project detail', () => {
    expect(
      provisionGitHubProjectMutationConfig.getInvalidateKeys(BASE, 2)
    ).toEqual([
      gafaelfawrKeys.githubProjects(BASE),
      gafaelfawrKeys.githubProject(BASE, 2),
    ]);
  });
});
