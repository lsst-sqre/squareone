import {
  createGitHubProject,
  fetchGitHubProjects,
  GafaelfawrError,
  type GitHubProject,
  GitHubProjectSchema,
} from '@lsst-sqre/gafaelfawr-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getDevState, setDevState } from '@/lib/mocks/devstate';
import { DEV_UNKNOWN_GITHUB_REPOSITORY } from '@/lib/mocks/githubProjectRules';
import {
  getDevGitHubProjectById,
  getDevGitHubProjects,
  resetDevGitHubProjects,
} from '@/lib/mocks/githubProjectsStore';

import { GET, POST } from './route.dev';

const ORIGIN = 'http://localhost:3000';
// Next.js hands the handler the rewritten URL.
const ROUTE_URL = `${ORIGIN}/api/dev/gafaelfawr/v1/github/projects`;

const initialDevState = getDevState();

type ErrorBody = {
  detail: { loc: (string | number)[] | null; msg: string; type: string }[];
};

function get(query = '') {
  return GET(new Request(`${ROUTE_URL}${query ? `?${query}` : ''}`));
}

function post(body: unknown, raw?: string) {
  return POST(
    new Request(ROUTE_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: raw ?? JSON.stringify(body),
    })
  );
}

async function listed(query: string): Promise<GitHubProject[]> {
  const response = await get(query);
  expect(response.status).toBe(200);
  return (await response.json()) as GitHubProject[];
}

async function errorOf(response: Response) {
  return ((await response.json()) as ErrorBody).detail[0];
}

beforeEach(() => {
  resetDevGitHubProjects();
  setDevState({ ...initialDevState });
});

afterEach(() => {
  resetDevGitHubProjects();
  setDevState({ ...initialDevState });
});

describe('GET /api/dev/gafaelfawr/v1/github/projects authorization', () => {
  it('answers 401 when the dev session is logged out', async () => {
    setDevState({ loggedIn: false });

    const response = await get();

    expect(response.status).toBe(401);
  });

  it('answers 403 with an ErrorModel body without admin:token', async () => {
    setDevState({ scopes: ['admin:oidc', 'read:tap'] });

    const response = await get();

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      detail: [
        {
          loc: null,
          msg: 'Token does not have required scope admin:token',
          type: 'permission_denied',
        },
      ],
    });
  });
});

describe('GET /api/dev/gafaelfawr/v1/github/projects listing', () => {
  it('lists every stored project in the API shape', async () => {
    const projects = await listed('');

    expect(projects).toHaveLength(getDevGitHubProjects().length);
    for (const project of projects) {
      expect(() => GitHubProjectSchema.parse(project)).not.toThrow();
    }
  });

  it('filters by repository, case-insensitively', async () => {
    const projects = await listed('repository=LSST-SQRE%2Fphalanx');

    expect(projects.map((project) => project.repository)).toEqual([
      'lsst-sqre/phalanx',
    ]);
  });

  it('filters by username', async () => {
    const projects = await listed('username=bot-gh-lsst-sqre-sqr-062');

    expect(projects.map((project) => project.id)).toEqual([1]);
  });

  it('filters by template', async () => {
    const projects = await listed('template=technote');

    expect(projects.length).toBeGreaterThan(1);
    for (const project of projects) {
      expect(project.template).toBe('technote');
    }
  });

  it('filters by requested_by', async () => {
    const projects = await listed('requested_by=gafaelfawr%3Avera');

    expect(projects.map((project) => project.requested_by)).toEqual([
      'gafaelfawr:vera',
    ]);
  });

  it('applies every filter given', async () => {
    expect(
      await listed('template=technote&requested_by=gafaelfawr%3Avera')
    ).toHaveLength(1);
    expect(
      await listed('template=technote&repository=lsst-sqre%2Fphalanx')
    ).toEqual([]);
  });

  it('works end to end through the client’s fetchGitHubProjects', async () => {
    // Route the real client's requests to the mock, as the dev rewrite does.
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) =>
      get(new URL(String(input)).search.slice(1))
    );

    const projects = await fetchGitHubProjects(
      { template: 'technote', requestedBy: 'gafaelfawr:vera' },
      `${ORIGIN}/auth/api/v1`
    );

    expect(projects.map((project) => project.repository)).toEqual([
      'lsst-sqre/sqr-120',
    ]);
  });
});

describe('POST /api/dev/gafaelfawr/v1/github/projects', () => {
  it('creates a project with a derived username and pinned ids', async () => {
    const response = await post({
      repository: 'lsst-sqre/sqr-120-extra',
      scopes: ['exec:linkcheck'],
    });

    expect(response.status).toBe(201);
    const project = GitHubProjectSchema.parse(await response.json());
    expect(project.username).toBe('bot-gh-lsst-sqre-sqr-120-extra');
    expect(project.repository_id).toBeGreaterThan(0);
    expect(project.repository_owner_id).toBe(21232254);
    expect(project.max_lifetime).toBe('PT1H');
    expect(project.created_by).toBe(initialDevState.username);
    expect(project.modified_by).toBe(initialDevState.username);
    expect(response.headers.get('Location')).toBe(
      `/auth/api/v1/github/projects/${project.id}`
    );
    expect(getDevGitHubProjectById(project.id)).toEqual(project);
  });

  it('takes max_lifetime as an ISO 8601 duration and returns it as one', async () => {
    const response = await post({
      repository: 'lsst-sqre/sqr-201',
      scopes: [],
      max_lifetime: 'PT90M',
    });

    expect(response.status).toBe(201);
    expect(((await response.json()) as GitHubProject).max_lifetime).toBe(
      'PT1H30M'
    );
  });

  it('takes max_lifetime as seconds and returns it as ISO 8601', async () => {
    const response = await post({
      repository: 'lsst-sqre/sqr-201',
      scopes: [],
      max_lifetime: 7200,
    });

    expect(((await response.json()) as GitHubProject).max_lifetime).toBe(
      'PT2H'
    );
  });

  it('answers 422 invalid_max_lifetime above six hours', async () => {
    const response = await post({
      repository: 'lsst-sqre/sqr-201',
      scopes: [],
      max_lifetime: 'PT7H',
    });

    expect(response.status).toBe(422);
    expect(await errorOf(response)).toEqual({
      loc: ['body', 'max_lifetime'],
      msg: 'max_lifetime must be at most 21600s',
      type: 'invalid_max_lifetime',
    });
  });

  it('answers 422 invalid_scopes for admin: and user: scopes', async () => {
    const response = await post({
      repository: 'lsst-sqre/sqr-201',
      scopes: ['user:token'],
    });

    expect(response.status).toBe(422);
    const error = await errorOf(response);
    expect(error.type).toBe('invalid_scopes');
    expect(error.loc).toEqual(['body', 'scopes']);
  });

  it('answers 422 unknown_repository for the sentinel repository', async () => {
    const response = await post({
      repository: DEV_UNKNOWN_GITHUB_REPOSITORY,
      scopes: [],
    });

    expect(response.status).toBe(422);
    expect((await errorOf(response)).type).toBe('unknown_repository');
  });

  it('answers 409 duplicate_username when the derived name is taken', async () => {
    // Derives bot-gh-lsst-sqre-sqr-062, which project 1 (lsst-sqre/sqr-062)
    // already has.
    const response = await post({
      repository: 'lsst-sqre/sqr.062',
      scopes: [],
    });

    expect(response.status).toBe(409);
    const error = await errorOf(response);
    expect(error.type).toBe('duplicate_username');
    expect(error.loc).toEqual(['body', 'username']);
  });

  it('answers 409 github_project_overlap when an enabled project overlaps', async () => {
    const before = getDevGitHubProjects().length;

    const response = await post({
      repository: 'lsst-sqre/phalanx',
      scopes: [],
    });

    expect(response.status).toBe(409);
    const error = await errorOf(response);
    expect(error.type).toBe('github_project_overlap');
    expect(error.msg).toContain('GitHub project 3');
    expect(getDevGitHubProjects()).toHaveLength(before);
  });

  it('answers 422 for a malformed JSON body', async () => {
    const response = await post(null, 'not json');

    expect(response.status).toBe(422);
  });

  it('answers 422 at the offending field for a schema-invalid body', async () => {
    const response = await post({ repository: 'lsst-sqre/sqr-201' });

    expect(response.status).toBe(422);
    expect((await errorOf(response)).loc).toEqual(['body', 'scopes']);
  });

  it('answers 403 without admin:token and stores nothing', async () => {
    setDevState({ scopes: ['admin:oidc'] });
    const before = getDevGitHubProjects().length;

    const response = await post({
      repository: 'lsst-sqre/sqr-201',
      scopes: [],
    });

    expect(response.status).toBe(403);
    expect(getDevGitHubProjects()).toHaveLength(before);
  });

  it('answers 401 when the dev session is logged out', async () => {
    setDevState({ loggedIn: false });

    const response = await post({
      repository: 'lsst-sqre/sqr-201',
      scopes: [],
    });

    expect(response.status).toBe(401);
  });

  it('works end to end through the client’s createGitHubProject', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) =>
      POST(new Request(String(input), init))
    );

    const project = await createGitHubProject(
      {
        repository: 'lsst-sqre/sqr-202',
        scopes: ['write:docverse'],
        max_lifetime: 1800,
      },
      'csrf-token',
      `${ORIGIN}/auth/api/v1`
    );

    expect(project.username).toBe('bot-gh-lsst-sqre-sqr-202');
    expect(project.max_lifetime).toBe('PT30M');
  });

  it('gives the client the error type and location of a rejection', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) =>
      POST(new Request(String(input), init))
    );

    const failure = await createGitHubProject(
      { repository: 'lsst-sqre/phalanx', scopes: [] },
      'csrf-token',
      `${ORIGIN}/auth/api/v1`
    ).catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(GafaelfawrError);
    expect((failure as GafaelfawrError).statusCode).toBe(409);
    expect((failure as GafaelfawrError).errorType).toBe(
      'github_project_overlap'
    );
    expect((failure as GafaelfawrError).loc).toEqual(['body', 'repository']);
  });
});
