import {
  createGitHubProjectTemplate,
  fetchGitHubProjectTemplates,
  GafaelfawrError,
  type GitHubProjectTemplate,
  GitHubProjectTemplateSchema,
} from '@lsst-sqre/gafaelfawr-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getDevState, setDevState } from '@/lib/mocks/devstate';
import { DEV_UNKNOWN_GITHUB_OWNER } from '@/lib/mocks/githubProjectRules';
import { resetDevGitHubProjects } from '@/lib/mocks/githubProjectsStore';
import {
  getDevGitHubProjectTemplate,
  getDevGitHubProjectTemplates,
  resetDevGitHubProjectTemplates,
} from '@/lib/mocks/githubProjectTemplatesStore';

import { GET, POST } from './route.dev';

const ORIGIN = 'http://localhost:3000';
// Next.js hands the handler the rewritten URL.
const ROUTE_URL = `${ORIGIN}/api/dev/gafaelfawr/v1/github/project-templates`;

const initialDevState = getDevState();

type ErrorBody = {
  detail: { loc: (string | number)[] | null; msg: string; type: string }[];
};

function get() {
  return GET();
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

async function errorOf(response: Response) {
  return ((await response.json()) as ErrorBody).detail[0];
}

const newTemplate = {
  name: 'docs',
  owners: ['lsst-sqre'],
  scopes: ['write:docverse'],
};

beforeEach(() => {
  resetDevGitHubProjects();
  resetDevGitHubProjectTemplates();
  setDevState({ ...initialDevState });
});

afterEach(() => {
  resetDevGitHubProjects();
  resetDevGitHubProjectTemplates();
  setDevState({ ...initialDevState });
});

describe('GET /api/dev/gafaelfawr/v1/github/project-templates', () => {
  it('lists every stored template in the API shape, ordered by name', async () => {
    const response = await get();

    expect(response.status).toBe(200);
    const templates = (await response.json()) as GitHubProjectTemplate[];
    expect(templates.map((template) => template.name)).toEqual(
      getDevGitHubProjectTemplates().map((template) => template.name)
    );
    for (const template of templates) {
      expect(() => GitHubProjectTemplateSchema.parse(template)).not.toThrow();
    }
  });

  it('answers 401 when the dev session is logged out', async () => {
    setDevState({ loggedIn: false });

    expect((await get()).status).toBe(401);
  });

  it('answers 403 without admin:token', async () => {
    setDevState({ scopes: ['admin:oidc'] });

    const response = await get();

    expect(response.status).toBe(403);
    expect(await errorOf(response)).toEqual({
      loc: null,
      msg: 'Token does not have required scope admin:token',
      type: 'permission_denied',
    });
  });

  it('answers 403 to a provisioner without admin:token', async () => {
    setDevState({ scopes: ['admin:github-oidc-provision'] });

    expect((await get()).status).toBe(403);
  });

  it('works end to end through the client’s fetchGitHubProjectTemplates', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => get());

    const templates = await fetchGitHubProjectTemplates(
      `${ORIGIN}/auth/api/v1`
    );

    expect(templates.map((template) => template.name)).toContain('technote');
  });
});

describe('POST /api/dev/gafaelfawr/v1/github/project-templates', () => {
  it('creates a template with pinned owners and a Location header', async () => {
    const response = await post({ ...newTemplate, max_lifetime: 'PT30M' });

    expect(response.status).toBe(201);
    const template = GitHubProjectTemplateSchema.parse(await response.json());
    expect(template.owners).toEqual([{ name: 'lsst-sqre', id: 21232254 }]);
    expect(template.max_lifetime).toBe('PT30M');
    expect(template.created_by).toBe(initialDevState.username);
    expect(response.headers.get('Location')).toBe(
      '/auth/api/v1/github/project-templates/docs'
    );
    expect(getDevGitHubProjectTemplate('docs')).toEqual(template);
  });

  it('answers 409 duplicate_template for a name already in use', async () => {
    const response = await post({ ...newTemplate, name: 'technote' });

    expect(response.status).toBe(409);
    expect(await errorOf(response)).toEqual({
      loc: ['body', 'name'],
      msg: 'GitHub project template technote already exists',
      type: 'duplicate_template',
    });
  });

  it('answers 422 unknown_owner for the sentinel owner', async () => {
    const response = await post({
      ...newTemplate,
      owners: [DEV_UNKNOWN_GITHUB_OWNER],
    });

    expect(response.status).toBe(422);
    const error = await errorOf(response);
    expect(error.type).toBe('unknown_owner');
    expect(error.loc).toEqual(['body', 'owners']);
  });

  it('answers 422 invalid_scopes and invalid_max_lifetime as for projects', async () => {
    expect(
      (await errorOf(await post({ ...newTemplate, scopes: ['admin:token'] })))
        .type
    ).toBe('invalid_scopes');
    expect(
      (await errorOf(await post({ ...newTemplate, max_lifetime: 'PT7H' }))).type
    ).toBe('invalid_max_lifetime');
  });

  it('answers 422 for a malformed or schema-invalid body', async () => {
    expect((await post(null, 'not json')).status).toBe(422);
    const response = await post({ name: 'docs', scopes: [] });
    expect(response.status).toBe(422);
    expect((await errorOf(response)).loc).toEqual(['body', 'owners']);
  });

  it('answers 403 without admin:token and stores nothing', async () => {
    setDevState({ scopes: ['admin:github-oidc-provision'] });

    const response = await post(newTemplate);

    expect(response.status).toBe(403);
    expect(getDevGitHubProjectTemplate('docs')).toBeUndefined();
  });

  it('works end to end through the client’s createGitHubProjectTemplate', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) =>
      POST(new Request(String(input), init))
    );

    const template = await createGitHubProjectTemplate(
      { ...newTemplate, max_lifetime: 7200 },
      'csrf-token',
      `${ORIGIN}/auth/api/v1`
    );

    expect(template.name).toBe('docs');
    expect(template.max_lifetime).toBe('PT2H');
  });

  it('gives the client the error type and location of a rejection', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) =>
      POST(new Request(String(input), init))
    );

    const failure = await createGitHubProjectTemplate(
      { ...newTemplate, name: 'technote' },
      'csrf-token',
      `${ORIGIN}/auth/api/v1`
    ).catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(GafaelfawrError);
    expect((failure as GafaelfawrError).statusCode).toBe(409);
    expect((failure as GafaelfawrError).errorType).toBe('duplicate_template');
    expect((failure as GafaelfawrError).loc).toEqual(['body', 'name']);
  });
});
