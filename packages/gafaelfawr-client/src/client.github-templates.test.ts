/**
 * Tests for the GitHub project template and provisioning functions in
 * `client.ts`.
 *
 * Like `client.github.test.ts`, these drive a real msw server, because the
 * contract is about HTTP details: methods, URL-encoded template names, CSRF
 * headers, empty 204 bodies, the 201 / 200 split on provisioning, and the
 * status and `ErrorModel` carried by each failure.
 */
import { HttpResponse, http } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import {
  createGitHubProjectTemplate,
  deleteGitHubProjectTemplate,
  fetchGitHubProjectTemplate,
  fetchGitHubProjectTemplates,
  provisionGitHubProject,
  updateGitHubProjectTemplate,
} from './client';
import { GafaelfawrError } from './errors';
import { mockGitHubProjects, mockGitHubProjectTemplates } from './mock-data';

const BASE = 'https://gafaelfawr.example.org/auth/api/v1';
const TEMPLATES = `${BASE}/github/project-templates`;
const CSRF = 'csrf-token-value';

/** A name that only reaches the server intact if it is URL-encoded. */
const AWKWARD_NAME = 'odd/name?x#y';
const AWKWARD_PATH = '/auth/api/v1/github/project-templates/odd%2Fname%3Fx%23y';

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

describe('fetchGitHubProjectTemplates', () => {
  it('GETs the template list with credentials', async () => {
    let credentials: RequestCredentials | undefined;
    server.use(
      http.get(TEMPLATES, ({ request }) => {
        credentials = request.credentials;
        return HttpResponse.json(mockGitHubProjectTemplates);
      })
    );

    const templates = await fetchGitHubProjectTemplates(BASE);

    expect(templates).toEqual(mockGitHubProjectTemplates);
    expect(credentials).toBe('include');
  });

  it('normalizes a trailing slash on the base URL', async () => {
    server.use(http.get(TEMPLATES, () => HttpResponse.json([])));

    await expect(fetchGitHubProjectTemplates(`${BASE}/`)).resolves.toEqual([]);
  });

  it('raises a 404 (token exchange not configured) with its ErrorModel', async () => {
    server.use(
      http.get(TEMPLATES, () =>
        HttpResponse.json(
          errorModel(
            'GitHub Actions token exchange is not configured',
            'not_supported'
          ),
          { status: 404 }
        )
      )
    );

    const error = await failure(fetchGitHubProjectTemplates(BASE));

    expect(error.statusCode).toBe(404);
    expect(error.errorType).toBe('not_supported');
    expect(error.message).toBe(
      'GitHub Actions token exchange is not configured'
    );
  });

  it('rejects a list that drifts from the schema', async () => {
    server.use(
      http.get(TEMPLATES, () =>
        HttpResponse.json([{ ...mockGitHubProjectTemplates[0], owners: [] }])
      )
    );

    await expect(fetchGitHubProjectTemplates(BASE)).rejects.toThrow();
  });
});

describe('fetchGitHubProjectTemplate', () => {
  it('GETs one template by name', async () => {
    let path: string | undefined;
    server.use(
      http.get(`${TEMPLATES}/:name`, ({ request }) => {
        path = new URL(request.url).pathname;
        return HttpResponse.json(mockGitHubProjectTemplates[0]);
      })
    );

    const template = await fetchGitHubProjectTemplate('technote', BASE);

    expect(path).toBe('/auth/api/v1/github/project-templates/technote');
    expect(template).toEqual(mockGitHubProjectTemplates[0]);
  });

  it('URL-encodes the template name', async () => {
    let path: string | undefined;
    server.use(
      http.get(`${TEMPLATES}/:name`, ({ request }) => {
        path = new URL(request.url).pathname;
        return HttpResponse.json(mockGitHubProjectTemplates[0]);
      })
    );

    await fetchGitHubProjectTemplate(AWKWARD_NAME, BASE);

    expect(path).toBe(AWKWARD_PATH);
  });

  it('raises a 404 for an unknown template', async () => {
    server.use(
      http.get(`${TEMPLATES}/:name`, () =>
        HttpResponse.json(
          errorModel('GitHub project template nope not found', 'not_found'),
          { status: 404 }
        )
      )
    );

    const error = await failure(fetchGitHubProjectTemplate('nope', BASE));

    expect(error.statusCode).toBe(404);
    expect(error.errorType).toBe('not_found');
    expect(error.message).toBe('GitHub project template nope not found');
  });
});

describe('createGitHubProjectTemplate', () => {
  const body = {
    name: 'technote',
    owners: ['lsst-sqre', 'lsst-dm'],
    scopes: ['write:docverse'],
    max_lifetime: 3600,
  };

  it('POSTs the body as JSON with the CSRF header and parses the template', async () => {
    let method: string | undefined;
    let csrf: string | null = null;
    let contentType: string | null = null;
    let sent: unknown;
    server.use(
      http.post(TEMPLATES, async ({ request }) => {
        method = request.method;
        csrf = request.headers.get('x-csrf-token');
        contentType = request.headers.get('content-type');
        sent = await request.json();
        return HttpResponse.json(mockGitHubProjectTemplates[0], {
          status: 201,
        });
      })
    );

    const created = await createGitHubProjectTemplate(body, CSRF, BASE);

    expect(method).toBe('POST');
    expect(csrf).toBe(CSRF);
    expect(contentType).toBe('application/json');
    expect(sent).toEqual(body);
    expect(created).toEqual(mockGitHubProjectTemplates[0]);
  });

  it('raises a 409 for a duplicate name with its message intact', async () => {
    const msg = 'GitHub project template technote already exists';
    server.use(
      http.post(TEMPLATES, () =>
        HttpResponse.json(errorModel(msg, 'duplicate_template'), {
          status: 409,
        })
      )
    );

    const error = await failure(createGitHubProjectTemplate(body, CSRF, BASE));

    expect(error.statusCode).toBe(409);
    expect(error.errorType).toBe('duplicate_template');
    expect(error.message).toBe(msg);
  });

  it('raises a 422 unknown_owner naming the owners field', async () => {
    server.use(
      http.post(TEMPLATES, () =>
        HttpResponse.json(
          errorModel('GitHub owner lsst-nope not found', 'unknown_owner', [
            'body',
            'owners',
          ]),
          { status: 422 }
        )
      )
    );

    const error = await failure(createGitHubProjectTemplate(body, CSRF, BASE));

    expect(error.statusCode).toBe(422);
    expect(error.errorType).toBe('unknown_owner');
    expect(error.loc).toEqual(['body', 'owners']);
    expect(error.message).toBe('GitHub owner lsst-nope not found');
  });
});

describe('updateGitHubProjectTemplate', () => {
  it('PATCHes only the given fields, keeping nulls, with the CSRF header', async () => {
    let method: string | undefined;
    let path: string | undefined;
    let csrf: string | null = null;
    let sent: unknown;
    server.use(
      http.patch(`${TEMPLATES}/:name`, async ({ request }) => {
        method = request.method;
        path = new URL(request.url).pathname;
        csrf = request.headers.get('x-csrf-token');
        sent = await request.json();
        return HttpResponse.json({
          ...mockGitHubProjectTemplates[1],
          ref: null,
        });
      })
    );

    const patch = { owners: ['lsst', 'lsst-sqre'], ref: null };
    const updated = await updateGitHubProjectTemplate(
      'times-square',
      patch,
      CSRF,
      BASE
    );

    expect(method).toBe('PATCH');
    expect(path).toBe('/auth/api/v1/github/project-templates/times-square');
    expect(csrf).toBe(CSRF);
    expect(sent).toEqual(patch);
    expect(updated.ref).toBeNull();
  });

  it('URL-encodes the template name', async () => {
    let path: string | undefined;
    server.use(
      http.patch(`${TEMPLATES}/:name`, ({ request }) => {
        path = new URL(request.url).pathname;
        return HttpResponse.json(mockGitHubProjectTemplates[0]);
      })
    );

    await updateGitHubProjectTemplate(
      AWKWARD_NAME,
      { enabled: false },
      CSRF,
      BASE
    );

    expect(path).toBe(AWKWARD_PATH);
  });

  it('raises a 422 for a lifetime above the cap, naming the field', async () => {
    server.use(
      http.patch(`${TEMPLATES}/:name`, () =>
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
      updateGitHubProjectTemplate(
        'technote',
        { max_lifetime: 86400 },
        CSRF,
        BASE
      )
    );

    expect(error.statusCode).toBe(422);
    expect(error.errorType).toBe('invalid_max_lifetime');
    expect(error.loc).toEqual(['body', 'max_lifetime']);
  });
});

describe('deleteGitHubProjectTemplate', () => {
  it('DELETEs with the CSRF header and resolves on an empty 204', async () => {
    let method: string | undefined;
    let path: string | undefined;
    let csrf: string | null = null;
    server.use(
      http.delete(`${TEMPLATES}/:name`, ({ request }) => {
        method = request.method;
        path = new URL(request.url).pathname;
        csrf = request.headers.get('x-csrf-token');
        return new HttpResponse(null, { status: 204 });
      })
    );

    await expect(
      deleteGitHubProjectTemplate('legacy-docs', CSRF, BASE)
    ).resolves.toBeUndefined();
    expect(method).toBe('DELETE');
    expect(path).toBe('/auth/api/v1/github/project-templates/legacy-docs');
    expect(csrf).toBe(CSRF);
  });

  it('URL-encodes the template name', async () => {
    let path: string | undefined;
    server.use(
      http.delete(`${TEMPLATES}/:name`, ({ request }) => {
        path = new URL(request.url).pathname;
        return new HttpResponse(null, { status: 204 });
      })
    );

    await deleteGitHubProjectTemplate(AWKWARD_NAME, CSRF, BASE);

    expect(path).toBe(AWKWARD_PATH);
  });

  it('raises a 409 for a template that projects were provisioned from', async () => {
    const msg = '2 GitHub projects were provisioned from template technote';
    server.use(
      http.delete(`${TEMPLATES}/:name`, () =>
        HttpResponse.json(errorModel(msg, 'template_in_use'), { status: 409 })
      )
    );

    const error = await failure(
      deleteGitHubProjectTemplate('technote', CSRF, BASE)
    );

    expect(error.statusCode).toBe(409);
    expect(error.errorType).toBe('template_in_use');
    expect(error.message).toBe(msg);
  });
});

describe('provisionGitHubProject', () => {
  const body = {
    repository: 'lsst-sqre/sqr-120',
    description: 'Documentation builds for SQR-120',
    requested_by: 'gafaelfawr:vera',
  };

  it('POSTs the body to the template projects route with the CSRF header', async () => {
    let method: string | undefined;
    let path: string | undefined;
    let csrf: string | null = null;
    let contentType: string | null = null;
    let sent: unknown;
    server.use(
      http.post(`${TEMPLATES}/:name/projects`, async ({ request }) => {
        method = request.method;
        path = new URL(request.url).pathname;
        csrf = request.headers.get('x-csrf-token');
        contentType = request.headers.get('content-type');
        sent = await request.json();
        return HttpResponse.json(mockGitHubProjects[1], { status: 201 });
      })
    );

    await provisionGitHubProject('technote', body, CSRF, BASE);

    expect(method).toBe('POST');
    expect(path).toBe(
      '/auth/api/v1/github/project-templates/technote/projects'
    );
    expect(csrf).toBe(CSRF);
    expect(contentType).toBe('application/json');
    expect(sent).toEqual(body);
  });

  it('URL-encodes the template name', async () => {
    let path: string | undefined;
    server.use(
      http.post(`${TEMPLATES}/:name/projects`, ({ request }) => {
        path = new URL(request.url).pathname;
        return HttpResponse.json(mockGitHubProjects[1], { status: 201 });
      })
    );

    await provisionGitHubProject(AWKWARD_NAME, body, CSRF, BASE);

    expect(path).toBe(`${AWKWARD_PATH}/projects`);
  });

  it('reports a 201 as a newly created project', async () => {
    server.use(
      http.post(`${TEMPLATES}/:name/projects`, () =>
        HttpResponse.json(mockGitHubProjects[1], { status: 201 })
      )
    );

    const result = await provisionGitHubProject('technote', body, CSRF, BASE);

    expect(result).toEqual({ project: mockGitHubProjects[1], created: true });
  });

  it('reports a 200 as a project that already existed', async () => {
    server.use(
      http.post(`${TEMPLATES}/:name/projects`, () =>
        HttpResponse.json(mockGitHubProjects[1], { status: 200 })
      )
    );

    const result = await provisionGitHubProject('technote', body, CSRF, BASE);

    expect(result).toEqual({ project: mockGitHubProjects[1], created: false });
  });

  it('raises a 409 for a disabled template', async () => {
    const msg = 'GitHub project template legacy-docs is disabled';
    server.use(
      http.post(`${TEMPLATES}/:name/projects`, () =>
        HttpResponse.json(errorModel(msg, 'template_disabled'), {
          status: 409,
        })
      )
    );

    const error = await failure(
      provisionGitHubProject('legacy-docs', body, CSRF, BASE)
    );

    expect(error.statusCode).toBe(409);
    expect(error.errorType).toBe('template_disabled');
    expect(error.message).toBe(msg);
  });

  it('raises a 422 repository_not_allowed naming the repository field', async () => {
    const msg = 'Owner lsst is not allowed by template technote';
    server.use(
      http.post(`${TEMPLATES}/:name/projects`, () =>
        HttpResponse.json(
          errorModel(msg, 'repository_not_allowed', ['body', 'repository']),
          { status: 422 }
        )
      )
    );

    const error = await failure(
      provisionGitHubProject(
        'technote',
        { repository: 'lsst/sqr-120' },
        CSRF,
        BASE
      )
    );

    expect(error.statusCode).toBe(422);
    expect(error.errorType).toBe('repository_not_allowed');
    expect(error.loc).toEqual(['body', 'repository']);
    expect(error.message).toBe(msg);
  });

  it('rejects a project that drifts from the schema', async () => {
    server.use(
      http.post(`${TEMPLATES}/:name/projects`, () =>
        HttpResponse.json({ id: 9 }, { status: 201 })
      )
    );

    await expect(
      provisionGitHubProject('technote', body, CSRF, BASE)
    ).rejects.toThrow();
  });
});
