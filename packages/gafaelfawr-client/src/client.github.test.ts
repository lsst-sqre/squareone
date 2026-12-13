/**
 * Tests for the GitHub project functions in `client.ts`.
 *
 * Like `client.oidc.test.ts`, these drive a real msw server rather than a
 * `fetch` stub, because the contract is about HTTP details: methods, query
 * strings, CSRF headers, empty 204 bodies, and the status and `ErrorModel`
 * carried by each failure.
 */
import { HttpResponse, http } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import {
  createGitHubProject,
  deleteGitHubProject,
  fetchGitHubProject,
  fetchGitHubProjects,
  updateGitHubProject,
} from './client';
import { GafaelfawrError } from './errors';
import { mockGitHubProjects } from './mock-data';

const BASE = 'https://gafaelfawr.example.org/auth/api/v1';
const CSRF = 'csrf-token-value';

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

/** A Gafaelfawr `ErrorModel` body with one entry. */
function errorModel(msg: string, type: string, loc: string[] | null = null) {
  return { detail: [{ loc, msg, type }] };
}

/** Await a promise expected to reject, returning what it rejected with. */
async function failure(promise: Promise<unknown>): Promise<GafaelfawrError> {
  const error = await promise.then(
    () => undefined,
    (err: unknown) => err
  );
  expect(error).toBeInstanceOf(GafaelfawrError);
  return error as GafaelfawrError;
}

describe('fetchGitHubProjects', () => {
  it('GETs the project list without a query string when unfiltered', async () => {
    let url: URL | undefined;
    let credentials: RequestCredentials | undefined;
    server.use(
      http.get(`${BASE}/github/projects`, ({ request }) => {
        url = new URL(request.url);
        credentials = request.credentials;
        return HttpResponse.json(mockGitHubProjects);
      })
    );

    const projects = await fetchGitHubProjects({}, BASE);

    expect(projects).toEqual(mockGitHubProjects);
    expect(url?.search).toBe('');
    expect(credentials).toBe('include');
  });

  it('sends each filter as its API query parameter', async () => {
    let params: URLSearchParams | undefined;
    server.use(
      http.get(`${BASE}/github/projects`, ({ request }) => {
        params = new URL(request.url).searchParams;
        return HttpResponse.json([]);
      })
    );

    await fetchGitHubProjects(
      {
        repository: 'lsst-sqre/sqr-062',
        username: 'bot-gh-lsst-sqre-sqr-062',
        template: 'technote',
        requestedBy: 'slack:U024BE7LH',
      },
      BASE
    );

    expect(Object.fromEntries(params ?? [])).toEqual({
      repository: 'lsst-sqre/sqr-062',
      username: 'bot-gh-lsst-sqre-sqr-062',
      template: 'technote',
      requested_by: 'slack:U024BE7LH',
    });
  });

  it('leaves out filters that are empty', async () => {
    let search: string | undefined;
    server.use(
      http.get(`${BASE}/github/projects`, ({ request }) => {
        search = new URL(request.url).search;
        return HttpResponse.json([]);
      })
    );

    await fetchGitHubProjects({ repository: '', template: 'technote' }, BASE);

    expect(search).toBe('?template=technote');
  });

  it('normalizes a trailing slash on the base URL', async () => {
    server.use(
      http.get(`${BASE}/github/projects`, () => HttpResponse.json([]))
    );

    await expect(fetchGitHubProjects({}, `${BASE}/`)).resolves.toEqual([]);
  });

  it('raises a 404 (token exchange not configured) with its ErrorModel', async () => {
    server.use(
      http.get(`${BASE}/github/projects`, () =>
        HttpResponse.json(
          errorModel(
            'GitHub Actions token exchange is not configured',
            'not_supported'
          ),
          { status: 404 }
        )
      )
    );

    const error = await failure(fetchGitHubProjects({}, BASE));

    expect(error.statusCode).toBe(404);
    expect(error.message).toBe(
      'GitHub Actions token exchange is not configured'
    );
    expect(error.errorType).toBe('not_supported');
    expect(error.loc).toBeNull();
  });

  it('raises a 403 carrying the status, type and message', async () => {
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

    const error = await failure(fetchGitHubProjects({}, BASE));

    expect(error.statusCode).toBe(403);
    expect(error.errorType).toBe('permission_denied');
    expect(error.message).toBe('Permission denied');
  });

  it('rejects a list that drifts from the schema', async () => {
    server.use(
      http.get(`${BASE}/github/projects`, () =>
        HttpResponse.json([{ id: 1, repository: 'lsst-sqre/sqr-062' }])
      )
    );

    await expect(fetchGitHubProjects({}, BASE)).rejects.toThrow();
  });
});

describe('fetchGitHubProject', () => {
  it('GETs one project by id', async () => {
    let path: string | undefined;
    server.use(
      http.get(`${BASE}/github/projects/:id`, ({ request }) => {
        path = new URL(request.url).pathname;
        return HttpResponse.json(mockGitHubProjects[2]);
      })
    );

    const project = await fetchGitHubProject(3, BASE);

    expect(path).toBe('/auth/api/v1/github/projects/3');
    expect(project).toEqual(mockGitHubProjects[2]);
  });

  it('raises a 404 for an unknown project', async () => {
    server.use(
      http.get(`${BASE}/github/projects/:id`, () =>
        HttpResponse.json(
          errorModel('GitHub project 99 not found', 'not_found'),
          {
            status: 404,
          }
        )
      )
    );

    const error = await failure(fetchGitHubProject(99, BASE));

    expect(error.statusCode).toBe(404);
    expect(error.message).toBe('GitHub project 99 not found');
    expect(error.errorType).toBe('not_found');
  });
});

describe('createGitHubProject', () => {
  const body = {
    repository: 'lsst-sqre/sqr-120',
    scopes: ['exec:linkcheck'],
    requested_by: 'gafaelfawr:vera',
    max_lifetime: 3600,
  };

  it('POSTs the body as JSON with the CSRF header and parses the project', async () => {
    let method: string | undefined;
    let csrf: string | null = null;
    let contentType: string | null = null;
    let sent: unknown;
    server.use(
      http.post(`${BASE}/github/projects`, async ({ request }) => {
        method = request.method;
        csrf = request.headers.get('x-csrf-token');
        contentType = request.headers.get('content-type');
        sent = await request.json();
        return HttpResponse.json(mockGitHubProjects[1], { status: 201 });
      })
    );

    const created = await createGitHubProject(body, CSRF, BASE);

    expect(method).toBe('POST');
    expect(csrf).toBe(CSRF);
    expect(contentType).toBe('application/json');
    expect(sent).toEqual(body);
    expect(created).toEqual(mockGitHubProjects[1]);
  });

  it('raises a 409 overlap with its type and message intact', async () => {
    const msg =
      'Constraints overlap GitHub project 2 for repository lsst-sqre/sqr-120';
    server.use(
      http.post(`${BASE}/github/projects`, () =>
        HttpResponse.json(errorModel(msg, 'github_project_overlap'), {
          status: 409,
        })
      )
    );

    const error = await failure(createGitHubProject(body, CSRF, BASE));

    expect(error.statusCode).toBe(409);
    expect(error.errorType).toBe('github_project_overlap');
    expect(error.message).toBe(msg);
  });

  it('raises a 422 with the field location kept apart from the message', async () => {
    server.use(
      http.post(`${BASE}/github/projects`, () =>
        HttpResponse.json(
          errorModel(
            'Repository lsst-sqre/sqr-120 not found on GitHub',
            'unknown_repository',
            ['body', 'repository']
          ),
          { status: 422 }
        )
      )
    );

    const error = await failure(createGitHubProject(body, CSRF, BASE));

    expect(error.statusCode).toBe(422);
    expect(error.errorType).toBe('unknown_repository');
    expect(error.loc).toEqual(['body', 'repository']);
    expect(error.message).toBe(
      'Repository lsst-sqre/sqr-120 not found on GitHub'
    );
  });

  it('raises a 502 when GitHub is unavailable', async () => {
    server.use(
      http.post(`${BASE}/github/projects`, () =>
        HttpResponse.json(
          errorModel('Unable to contact GitHub', 'github_unavailable'),
          { status: 502 }
        )
      )
    );

    const error = await failure(createGitHubProject(body, CSRF, BASE));

    expect(error.statusCode).toBe(502);
    expect(error.errorType).toBe('github_unavailable');
    expect(error.message).toBe('Unable to contact GitHub');
  });

  it('joins the messages of a multi-entry validation error', async () => {
    server.use(
      http.post(`${BASE}/github/projects`, () =>
        HttpResponse.json(
          {
            detail: [
              {
                loc: ['body', 'ref'],
                msg: "String should match pattern '^refs/'",
                type: 'string_pattern_mismatch',
              },
              {
                loc: ['body', 'uid'],
                msg: 'Input should be greater than or equal to 1',
                type: 'greater_than_equal',
              },
            ],
          },
          { status: 422 }
        )
      )
    );

    const error = await failure(createGitHubProject(body, CSRF, BASE));

    expect(error.message).toBe(
      "String should match pattern '^refs/'; Input should be greater than or equal to 1"
    );
    expect(error.errorType).toBe('string_pattern_mismatch');
    expect(error.loc).toEqual(['body', 'ref']);
  });

  it('falls back to the status line when the body is not an ErrorModel', async () => {
    server.use(
      http.post(`${BASE}/github/projects`, () =>
        HttpResponse.text('<html>Bad Gateway</html>', { status: 502 })
      )
    );

    const error = await failure(createGitHubProject(body, CSRF, BASE));

    expect(error.statusCode).toBe(502);
    expect(error.message).toContain('502');
    expect(error.errorType).toBeUndefined();
    expect(error.loc).toBeUndefined();
  });
});

describe('updateGitHubProject', () => {
  it('PATCHes only the given fields, keeping nulls, with the CSRF header', async () => {
    let method: string | undefined;
    let path: string | undefined;
    let csrf: string | null = null;
    let sent: unknown;
    server.use(
      http.patch(`${BASE}/github/projects/:id`, async ({ request }) => {
        method = request.method;
        path = new URL(request.url).pathname;
        csrf = request.headers.get('x-csrf-token');
        sent = await request.json();
        return HttpResponse.json({ ...mockGitHubProjects[2], ref: null });
      })
    );

    const patch = { scopes: ['exec:linkcheck', 'write:docverse'], ref: null };
    const updated = await updateGitHubProject(3, patch, CSRF, BASE);

    expect(method).toBe('PATCH');
    expect(path).toBe('/auth/api/v1/github/projects/3');
    expect(csrf).toBe(CSRF);
    expect(sent).toEqual(patch);
    expect(updated.ref).toBeNull();
  });

  it('raises a 409 when re-enabling would overlap another project', async () => {
    server.use(
      http.patch(`${BASE}/github/projects/:id`, () =>
        HttpResponse.json(
          errorModel('Overlaps GitHub project 1', 'github_project_overlap'),
          { status: 409 }
        )
      )
    );

    const error = await failure(
      updateGitHubProject(4, { enabled: true }, CSRF, BASE)
    );

    expect(error.statusCode).toBe(409);
    expect(error.errorType).toBe('github_project_overlap');
    expect(error.message).toBe('Overlaps GitHub project 1');
  });

  it('raises a 422 for a lifetime above the cap, naming the field', async () => {
    server.use(
      http.patch(`${BASE}/github/projects/:id`, () =>
        HttpResponse.json(
          errorModel(
            'Maximum lifetime must be at most 6h',
            'invalid_max_lifetime',
            ['body', 'max_lifetime']
          ),
          { status: 422 }
        )
      )
    );

    const error = await failure(
      updateGitHubProject(3, { max_lifetime: 86400 }, CSRF, BASE)
    );

    expect(error.statusCode).toBe(422);
    expect(error.errorType).toBe('invalid_max_lifetime');
    expect(error.loc).toEqual(['body', 'max_lifetime']);
  });
});

describe('deleteGitHubProject', () => {
  it('DELETEs with the CSRF header and resolves on an empty 204', async () => {
    let method: string | undefined;
    let path: string | undefined;
    let csrf: string | null = null;
    server.use(
      http.delete(`${BASE}/github/projects/:id`, ({ request }) => {
        method = request.method;
        path = new URL(request.url).pathname;
        csrf = request.headers.get('x-csrf-token');
        return new HttpResponse(null, { status: 204 });
      })
    );

    await expect(deleteGitHubProject(4, CSRF, BASE)).resolves.toBeUndefined();
    expect(method).toBe('DELETE');
    expect(path).toBe('/auth/api/v1/github/projects/4');
    expect(csrf).toBe(CSRF);
  });

  it('raises a 404 for an unknown project', async () => {
    server.use(
      http.delete(`${BASE}/github/projects/:id`, () =>
        HttpResponse.json(
          errorModel('GitHub project 99 not found', 'not_found'),
          {
            status: 404,
          }
        )
      )
    );

    const error = await failure(deleteGitHubProject(99, CSRF, BASE));

    expect(error.statusCode).toBe(404);
    expect(error.message).toBe('GitHub project 99 not found');
  });
});
