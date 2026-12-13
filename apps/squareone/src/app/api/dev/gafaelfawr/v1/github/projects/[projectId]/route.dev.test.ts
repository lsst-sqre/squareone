import {
  deleteGitHubProject,
  fetchGitHubProject,
  GafaelfawrError,
  type GitHubProject,
  GitHubProjectSchema,
  updateGitHubProject,
} from '@lsst-sqre/gafaelfawr-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getDevState, setDevState } from '@/lib/mocks/devstate';
import {
  addDevGitHubProject,
  getDevGitHubProjectById,
  resetDevGitHubProjects,
} from '@/lib/mocks/githubProjectsStore';

import { DELETE, GET, PATCH } from './route.dev';

const ORIGIN = 'http://localhost:3000';
const ROUTE_URL = `${ORIGIN}/api/dev/gafaelfawr/v1/github/projects`;

/** The seeded Phalanx project: hand-registered, with ref and identity. */
const PHALANX_ID = 3;

const initialDevState = getDevState();

type ErrorBody = {
  detail: { loc: (string | number)[] | null; msg: string; type: string }[];
};

/** Build the route context Next.js passes, with its promised params. */
function context(projectId: string | number) {
  return { params: Promise.resolve({ projectId: String(projectId) }) };
}

function get(projectId: string | number) {
  return GET(new Request(`${ROUTE_URL}/${projectId}`), context(projectId));
}

function patch(projectId: string | number, body: unknown, raw?: string) {
  return PATCH(
    new Request(`${ROUTE_URL}/${projectId}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: raw ?? JSON.stringify(body),
    }),
    context(projectId)
  );
}

function del(projectId: string | number) {
  return DELETE(
    new Request(`${ROUTE_URL}/${projectId}`, { method: 'DELETE' }),
    context(projectId)
  );
}

async function errorOf(response: Response) {
  return ((await response.json()) as ErrorBody).detail[0];
}

/**
 * Route the real client's requests to this route's handlers, as the dev
 * rewrite does, taking the project id from the last path segment.
 */
function routeClientToMock() {
  vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const request = new Request(String(input), init);
    const projectId = new URL(request.url).pathname.split('/').at(-1) ?? '';
    const handler = { GET, PATCH, DELETE }[request.method as 'GET'];
    return handler(request, context(decodeURIComponent(projectId)));
  });
}

beforeEach(() => {
  resetDevGitHubProjects();
  setDevState({ ...initialDevState });
});

afterEach(() => {
  resetDevGitHubProjects();
  setDevState({ ...initialDevState });
});

describe('GET /api/dev/gafaelfawr/v1/github/projects/:projectId', () => {
  it('returns the requested project', async () => {
    const response = await get(PHALANX_ID);

    expect(response.status).toBe(200);
    const project = GitHubProjectSchema.parse(await response.json());
    expect(project.repository).toBe('lsst-sqre/phalanx');
  });

  it('answers 404 not_found for an unknown id', async () => {
    const response = await get(9999);

    expect(response.status).toBe(404);
    expect(await errorOf(response)).toEqual({
      loc: null,
      msg: 'GitHub project 9999 not found',
      type: 'not_found',
    });
  });

  it('answers 422 for an id that is not a positive integer', async () => {
    for (const projectId of ['abc', '0', '-1', '1.5']) {
      const response = await get(projectId);

      expect(response.status).toBe(422);
      expect((await errorOf(response)).loc).toEqual(['path', 'project_id']);
    }
  });

  it('answers 403 without admin:token', async () => {
    setDevState({ scopes: ['admin:oidc'] });

    expect((await get(PHALANX_ID)).status).toBe(403);
  });

  it('answers 401 when the dev session is logged out', async () => {
    setDevState({ loggedIn: false });

    expect((await get(PHALANX_ID)).status).toBe(401);
  });
});

describe('PATCH /api/dev/gafaelfawr/v1/github/projects/:projectId', () => {
  it('changes only the fields present and attributes the change', async () => {
    const before = getDevGitHubProjectById(PHALANX_ID);

    const response = await patch(PHALANX_ID, {
      scopes: ['exec:linkcheck', 'write:docverse'],
    });

    expect(response.status).toBe(200);
    const project = GitHubProjectSchema.parse(await response.json());
    expect(project.scopes).toEqual(['exec:linkcheck', 'write:docverse']);
    expect(project.ref).toBe(before?.ref);
    expect(project.description).toBe(before?.description);
    expect(project.modified_by).toBe(initialDevState.username);
    expect(getDevGitHubProjectById(PHALANX_ID)).toEqual(project);
  });

  it('clears optional fields set to null', async () => {
    const response = await patch(PHALANX_ID, {
      ref: null,
      workflow: null,
      description: null,
    });

    const project = (await response.json()) as GitHubProject;
    expect(project.ref).toBeNull();
    expect(project.workflow).toBeNull();
    expect(project.description).toBeNull();
  });

  it('derives the username again from username: null', async () => {
    const custom = addDevGitHubProject(
      { repository: 'lsst-sqre/sqr-300', scopes: [], username: 'bot-gh-x' },
      'vera'
    );

    const response = await patch(custom.id, { username: null });

    expect(((await response.json()) as GitHubProject).username).toBe(
      'bot-gh-lsst-sqre-sqr-300'
    );
  });

  it('returns max_lifetime as ISO 8601 whichever form it was sent in', async () => {
    const seconds = await patch(PHALANX_ID, { max_lifetime: 900 });
    expect(((await seconds.json()) as GitHubProject).max_lifetime).toBe(
      'PT15M'
    );

    const iso = await patch(PHALANX_ID, { max_lifetime: 'PT2H' });
    expect(((await iso.json()) as GitHubProject).max_lifetime).toBe('PT2H');
  });

  it('refuses with 409 to enable a project into an overlap', async () => {
    const disabled = addDevGitHubProject(
      { repository: 'lsst-sqre/phalanx', scopes: [], enabled: false },
      'vera'
    );

    const response = await patch(disabled.id, { enabled: true });

    expect(response.status).toBe(409);
    expect((await errorOf(response)).type).toBe('github_project_overlap');
    expect(getDevGitHubProjectById(disabled.id)?.enabled).toBe(false);
  });

  it('answers 422 invalid_max_lifetime above six hours', async () => {
    const response = await patch(PHALANX_ID, { max_lifetime: 'PT12H' });

    expect(response.status).toBe(422);
    expect((await errorOf(response)).type).toBe('invalid_max_lifetime');
  });

  it('answers 422 invalid_scopes for an admin: scope', async () => {
    const response = await patch(PHALANX_ID, { scopes: ['admin:token'] });

    expect(response.status).toBe(422);
    expect((await errorOf(response)).type).toBe('invalid_scopes');
  });

  it('answers 422 for null in a field that may only be changed', async () => {
    const response = await patch(PHALANX_ID, { repository: null });

    expect(response.status).toBe(422);
    expect(await errorOf(response)).toEqual({
      loc: ['body'],
      msg: 'Value error, repository may not be null',
      type: 'value_error',
    });
  });

  it('answers 422 for a malformed JSON body', async () => {
    const response = await patch(PHALANX_ID, null, 'not json');

    expect(response.status).toBe(422);
  });

  it('answers 404 for an unknown id', async () => {
    const response = await patch(9999, { description: 'x' });

    expect(response.status).toBe(404);
    expect((await errorOf(response)).type).toBe('not_found');
  });

  it('answers 403 without admin:token and leaves the project alone', async () => {
    setDevState({ scopes: ['read:tap'] });
    const before = getDevGitHubProjectById(PHALANX_ID);

    const response = await patch(PHALANX_ID, { description: 'x' });

    expect(response.status).toBe(403);
    expect(getDevGitHubProjectById(PHALANX_ID)).toEqual(before);
  });

  it('works end to end through the client’s updateGitHubProject', async () => {
    routeClientToMock();

    const project = await updateGitHubProject(
      PHALANX_ID,
      { ref: null, max_lifetime: 3600 },
      'csrf-token',
      `${ORIGIN}/auth/api/v1`
    );

    expect(project.ref).toBeNull();
    expect(project.max_lifetime).toBe('PT1H');
  });
});

describe('DELETE /api/dev/gafaelfawr/v1/github/projects/:projectId', () => {
  it('removes the project and answers 204 with no body', async () => {
    const response = await del(PHALANX_ID);

    expect(response.status).toBe(204);
    expect(await response.text()).toBe('');
    expect(getDevGitHubProjectById(PHALANX_ID)).toBeUndefined();
  });

  it('answers 404 for an unknown id', async () => {
    expect((await del(9999)).status).toBe(404);
  });

  it('answers 403 without admin:token and leaves the project in place', async () => {
    setDevState({ scopes: [] });

    const response = await del(PHALANX_ID);

    expect(response.status).toBe(403);
    expect(getDevGitHubProjectById(PHALANX_ID)).toBeDefined();
  });

  it('works end to end through the client, which then sees a 404', async () => {
    routeClientToMock();
    const baseUrl = `${ORIGIN}/auth/api/v1`;

    await deleteGitHubProject(PHALANX_ID, 'csrf-token', baseUrl);
    const failure = await fetchGitHubProject(PHALANX_ID, baseUrl).catch(
      (error: unknown) => error
    );

    expect(failure).toBeInstanceOf(GafaelfawrError);
    expect((failure as GafaelfawrError).statusCode).toBe(404);
    expect((failure as GafaelfawrError).errorType).toBe('not_found');
  });
});
