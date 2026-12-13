/**
 * Tests for the GitHub project and project template query options.
 *
 * Kept apart from `query-options.test.ts` for the same reason as
 * `client.github.test.ts`: msw and a global `fetch` stub cannot share a file.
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
import { mockGitHubProjects, mockGitHubProjectTemplates } from './mock-data';
import { gafaelfawrKeys } from './query-keys';
import {
  githubProjectQueryOptions,
  githubProjectsQueryOptions,
  githubProjectTemplateQueryOptions,
  githubProjectTemplatesQueryOptions,
} from './query-options';

const BASE = 'https://gafaelfawr.example.org/auth/api/v1';

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

/** A silent logger so expected failures do not spam the test output. */
const logger = { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() };

/** Run a query function, resolving with what it rejected with. */
async function rejection(queryFn: unknown): Promise<unknown> {
  return Promise.resolve((queryFn as (ctx: never) => unknown)({} as never))
    .then(() => undefined)
    .catch((err: unknown) => err);
}

describe('githubProjectsQueryOptions', () => {
  it('uses the listing key for the filters', () => {
    expect(
      githubProjectsQueryOptions({ template: 'technote' }, BASE).queryKey
    ).toEqual(
      gafaelfawrKeys.githubProjectsList(BASE, { template: 'technote' })
    );
  });

  it('resolves with the projects matching the filters', async () => {
    let template: string | null = null;
    server.use(
      http.get(`${BASE}/github/projects`, ({ request }) => {
        template = new URL(request.url).searchParams.get('template');
        return HttpResponse.json(mockGitHubProjects.slice(0, 2));
      })
    );

    const opts = githubProjectsQueryOptions({ template: 'technote' }, BASE);
    // biome-ignore lint/style/noNonNullAssertion: test assertion
    const projects = await opts.queryFn!({} as never);

    expect(template).toBe('technote');
    expect(projects).toEqual(mockGitHubProjects.slice(0, 2));
  });

  it('rejects with the 404 rather than degrading to an empty list', async () => {
    server.use(
      http.get(`${BASE}/github/projects`, () =>
        HttpResponse.json(
          { detail: [{ msg: 'not configured', type: 'not_supported' }] },
          { status: 404 }
        )
      )
    );

    const opts = githubProjectsQueryOptions({}, BASE, { logger });
    const error = await rejection(opts.queryFn);

    expect(error).toBeInstanceOf(GafaelfawrError);
    expect((error as GafaelfawrError).statusCode).toBe(404);
  });

  it('logs but does not report an expected 403', async () => {
    server.use(
      http.get(`${BASE}/github/projects`, () =>
        HttpResponse.json(
          { detail: [{ msg: 'denied', type: 'permission_denied' }] },
          { status: 403 }
        )
      )
    );

    const reportError = vi.fn();
    const opts = githubProjectsQueryOptions({}, BASE, { logger, reportError });
    await rejection(opts.queryFn);

    expect(reportError).not.toHaveBeenCalled();
    expect(logger.error).toHaveBeenCalled();
  });

  it('reports contract drift to the injected reporter and still rejects', async () => {
    server.use(
      http.get(`${BASE}/github/projects`, () => HttpResponse.json([{ id: 1 }]))
    );

    const reportError = vi.fn();
    const opts = githubProjectsQueryOptions({}, BASE, {
      logger,
      reportError,
      context: { site: 'github-projects' },
    });
    // biome-ignore lint/style/noNonNullAssertion: test assertion
    await expect(opts.queryFn!({} as never)).rejects.toThrow();

    expect(reportError).toHaveBeenCalledTimes(1);
    expect(reportError.mock.calls[0][1]).toEqual({ site: 'github-projects' });
  });

  it('does not retry a client error but does retry a server error', () => {
    const opts = githubProjectsQueryOptions({}, BASE);
    const retry = opts.retry as (count: number, error: Error) => boolean;

    expect(retry(0, new GafaelfawrError('denied', 403))).toBe(false);
    expect(retry(0, new GafaelfawrError('not configured', 404))).toBe(false);
    expect(retry(0, new GafaelfawrError('boom', 503))).toBe(true);
    expect(retry(3, new TypeError('fetch failed'))).toBe(false);
  });
});

describe('githubProjectQueryOptions', () => {
  it('uses the detail key', () => {
    expect(githubProjectQueryOptions(42, BASE).queryKey).toEqual(
      gafaelfawrKeys.githubProject(BASE, 42)
    );
  });

  it('is disabled until a valid project id is known', () => {
    expect(githubProjectQueryOptions(undefined, BASE).enabled).toBe(false);
    expect(githubProjectQueryOptions(Number.NaN, BASE).enabled).toBe(false);
    expect(githubProjectQueryOptions(0, BASE).enabled).toBe(false);
    expect(githubProjectQueryOptions(1.5, BASE).enabled).toBe(false);
    expect(githubProjectQueryOptions(42, BASE).enabled).toBe(true);
  });

  it('pauses on a false enabled override without moving the query key', () => {
    const paused = githubProjectQueryOptions(42, BASE, { enabled: false });

    expect(paused.enabled).toBe(false);
    expect(paused.queryKey).toEqual(gafaelfawrKeys.githubProject(BASE, 42));
  });

  it('resolves with the project', async () => {
    server.use(
      http.get(`${BASE}/github/projects/:id`, () =>
        HttpResponse.json(mockGitHubProjects[2])
      )
    );

    const opts = githubProjectQueryOptions(3, BASE);
    // biome-ignore lint/style/noNonNullAssertion: test assertion
    const project = await opts.queryFn!({} as never);

    expect(project).toEqual(mockGitHubProjects[2]);
  });

  it('rejects with the 404 of an unknown project', async () => {
    server.use(
      http.get(`${BASE}/github/projects/:id`, () =>
        HttpResponse.json(
          {
            detail: [{ msg: 'GitHub project 99 not found', type: 'not_found' }],
          },
          { status: 404 }
        )
      )
    );

    const opts = githubProjectQueryOptions(99, BASE, { logger });
    const error = await rejection(opts.queryFn);

    expect((error as GafaelfawrError).statusCode).toBe(404);
    expect((error as GafaelfawrError).message).toBe(
      'GitHub project 99 not found'
    );
  });
});

describe('githubProjectTemplatesQueryOptions', () => {
  it('uses the template listing key', () => {
    expect(githubProjectTemplatesQueryOptions(BASE).queryKey).toEqual(
      gafaelfawrKeys.githubProjectTemplates(BASE)
    );
  });

  it('resolves with the templates', async () => {
    server.use(
      http.get(`${BASE}/github/project-templates`, () =>
        HttpResponse.json(mockGitHubProjectTemplates)
      )
    );

    const opts = githubProjectTemplatesQueryOptions(BASE);
    // biome-ignore lint/style/noNonNullAssertion: test assertion
    const templates = await opts.queryFn!({} as never);

    expect(templates).toEqual(mockGitHubProjectTemplates);
  });

  it('rejects with the 404 rather than degrading to an empty list', async () => {
    server.use(
      http.get(`${BASE}/github/project-templates`, () =>
        HttpResponse.json(
          { detail: [{ msg: 'not configured', type: 'not_supported' }] },
          { status: 404 }
        )
      )
    );

    const opts = githubProjectTemplatesQueryOptions(BASE, { logger });
    const error = await rejection(opts.queryFn);

    expect(error).toBeInstanceOf(GafaelfawrError);
    expect((error as GafaelfawrError).statusCode).toBe(404);
  });

  it('reports contract drift to the injected reporter and still rejects', async () => {
    server.use(
      http.get(`${BASE}/github/project-templates`, () =>
        HttpResponse.json([{ name: 'technote' }])
      )
    );

    const reportError = vi.fn();
    const opts = githubProjectTemplatesQueryOptions(BASE, {
      logger,
      reportError,
      context: { site: 'github-project-templates' },
    });
    // biome-ignore lint/style/noNonNullAssertion: test assertion
    await expect(opts.queryFn!({} as never)).rejects.toThrow();

    expect(reportError).toHaveBeenCalledTimes(1);
    expect(reportError.mock.calls[0][1]).toEqual({
      site: 'github-project-templates',
    });
  });

  it('does not retry a client error but does retry a server error', () => {
    const opts = githubProjectTemplatesQueryOptions(BASE);
    const retry = opts.retry as (count: number, error: Error) => boolean;

    expect(retry(0, new GafaelfawrError('denied', 403))).toBe(false);
    expect(retry(0, new GafaelfawrError('not configured', 404))).toBe(false);
    expect(retry(0, new GafaelfawrError('boom', 503))).toBe(true);
  });
});

describe('githubProjectTemplateQueryOptions', () => {
  it('uses the detail key', () => {
    expect(
      githubProjectTemplateQueryOptions('technote', BASE).queryKey
    ).toEqual(gafaelfawrKeys.githubProjectTemplate(BASE, 'technote'));
  });

  it('is disabled until a template name is known', () => {
    expect(githubProjectTemplateQueryOptions(undefined, BASE).enabled).toBe(
      false
    );
    expect(githubProjectTemplateQueryOptions('', BASE).enabled).toBe(false);
    expect(githubProjectTemplateQueryOptions('technote', BASE).enabled).toBe(
      true
    );
  });

  it('pauses on a false enabled override without moving the query key', () => {
    const paused = githubProjectTemplateQueryOptions('technote', BASE, {
      enabled: false,
    });

    expect(paused.enabled).toBe(false);
    expect(paused.queryKey).toEqual(
      gafaelfawrKeys.githubProjectTemplate(BASE, 'technote')
    );
  });

  it('resolves with the template', async () => {
    server.use(
      http.get(`${BASE}/github/project-templates/technote`, () =>
        HttpResponse.json(mockGitHubProjectTemplates[0])
      )
    );

    const opts = githubProjectTemplateQueryOptions('technote', BASE);
    // biome-ignore lint/style/noNonNullAssertion: test assertion
    const template = await opts.queryFn!({} as never);

    expect(template).toEqual(mockGitHubProjectTemplates[0]);
  });

  it('rejects with the 404 of an unknown template', async () => {
    server.use(
      http.get(`${BASE}/github/project-templates/nope`, () =>
        HttpResponse.json(
          {
            detail: [
              {
                msg: 'GitHub project template nope not found',
                type: 'not_found',
              },
            ],
          },
          { status: 404 }
        )
      )
    );

    const opts = githubProjectTemplateQueryOptions('nope', BASE, { logger });
    const error = await rejection(opts.queryFn);

    expect((error as GafaelfawrError).statusCode).toBe(404);
    expect((error as GafaelfawrError).message).toBe(
      'GitHub project template nope not found'
    );
  });
});
