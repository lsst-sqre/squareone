import {
  deleteGitHubProjectTemplate,
  fetchGitHubProjectTemplate,
  GafaelfawrError,
  type GitHubProjectTemplate,
  GitHubProjectTemplateSchema,
  updateGitHubProjectTemplate,
} from '@lsst-sqre/gafaelfawr-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getDevState, setDevState } from '@/lib/mocks/devstate';
import {
  getDevGitHubProjects,
  resetDevGitHubProjects,
} from '@/lib/mocks/githubProjectsStore';
import {
  getDevGitHubProjectTemplate,
  resetDevGitHubProjectTemplates,
} from '@/lib/mocks/githubProjectTemplatesStore';

import { DELETE, GET, PATCH } from './route.dev';

const ORIGIN = 'http://localhost:3000';
const ROUTE_URL = `${ORIGIN}/api/dev/gafaelfawr/v1/github/project-templates`;

const initialDevState = getDevState();

type ErrorBody = {
  detail: { loc: (string | number)[] | null; msg: string; type: string }[];
};

function context(name: string) {
  return { params: Promise.resolve({ name }) };
}

function get(name: string) {
  return GET(new Request(`${ROUTE_URL}/${name}`), context(name));
}

function patch(name: string, body: unknown) {
  return PATCH(
    new Request(`${ROUTE_URL}/${name}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
    context(name)
  );
}

function del(name: string) {
  return DELETE(
    new Request(`${ROUTE_URL}/${name}`, { method: 'DELETE' }),
    context(name)
  );
}

async function errorOf(response: Response) {
  return ((await response.json()) as ErrorBody).detail[0];
}

/** Route the real client's requests to the handlers, as the rewrite does. */
function routeClientToMock() {
  vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const request = new Request(String(input), init);
    const name = decodeURIComponent(
      new URL(request.url).pathname.split('/').pop() ?? ''
    );
    const handler = { GET, PATCH, DELETE }[request.method] ?? GET;
    return handler(request, context(name));
  });
}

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

describe('GET /api/dev/gafaelfawr/v1/github/project-templates/:name', () => {
  it('returns the template in the API shape', async () => {
    const response = await get('technote');

    expect(response.status).toBe(200);
    const template = GitHubProjectTemplateSchema.parse(await response.json());
    expect(template).toEqual(getDevGitHubProjectTemplate('technote'));
  });

  it('answers 404 not_found for an unknown name', async () => {
    const response = await get('no-such-template');

    expect(response.status).toBe(404);
    expect(await errorOf(response)).toEqual({
      loc: null,
      msg: 'GitHub project template no-such-template not found',
      type: 'not_found',
    });
  });

  it('answers 422 at the path for a name that is not a lowercase slug', async () => {
    const response = await get('Technote');

    expect(response.status).toBe(422);
    expect(await errorOf(response)).toEqual({
      loc: ['path', 'name'],
      msg: "String should match pattern '^[a-z0-9](?:[a-z0-9]|-[a-z0-9])*$'",
      type: 'string_pattern_mismatch',
    });
  });

  it('answers 422 at the path for a name longer than 64 characters', async () => {
    const response = await get('a'.repeat(65));

    expect(response.status).toBe(422);
    expect((await errorOf(response)).type).toBe('string_too_long');
  });

  it('answers 401 when logged out and 403 without admin:token', async () => {
    setDevState({ loggedIn: false });
    expect((await get('technote')).status).toBe(401);

    setDevState({ loggedIn: true, scopes: ['admin:github-oidc-provision'] });
    expect((await get('technote')).status).toBe(403);
  });

  it('works end to end through the client’s fetchGitHubProjectTemplate', async () => {
    routeClientToMock();

    const template = await fetchGitHubProjectTemplate(
      'technote',
      `${ORIGIN}/auth/api/v1`
    );

    expect(template.name).toBe('technote');
  });
});

describe('PATCH /api/dev/gafaelfawr/v1/github/project-templates/:name', () => {
  it('changes only the fields present and clears those set to null', async () => {
    const before = getDevGitHubProjectTemplate('technote');

    const response = await patch('technote', {
      description: null,
      enabled: false,
      max_lifetime: 'PT2H',
    });

    expect(response.status).toBe(200);
    const template = (await response.json()) as GitHubProjectTemplate;
    expect(template.description).toBeNull();
    expect(template.enabled).toBe(false);
    expect(template.max_lifetime).toBe('PT2H');
    expect(template.owners).toEqual(before?.owners);
    expect(template.modified_by).toBe(initialDevState.username);
    expect(getDevGitHubProjectTemplate('technote')).toEqual(template);
  });

  it('keeps the name, which cannot be changed', async () => {
    const response = await patch('technote', { name: 'renamed' });

    expect(response.status).toBe(200);
    expect(((await response.json()) as GitHubProjectTemplate).name).toBe(
      'technote'
    );
    expect(getDevGitHubProjectTemplate('renamed')).toBeUndefined();
  });

  it('answers 422 for null in a field that may only be changed', async () => {
    const response = await patch('technote', { owners: null });

    expect(response.status).toBe(422);
    expect((await errorOf(response)).msg).toBe(
      'Value error, owners may not be null'
    );
  });

  it('answers 422 unknown_owner for a new owner GitHub does not know', async () => {
    const response = await patch('technote', {
      owners: ['lsst-sqre', 'no-such-owner'],
    });

    expect(response.status).toBe(422);
    expect((await errorOf(response)).type).toBe('unknown_owner');
  });

  it('answers 404 not_found for an unknown name', async () => {
    expect((await patch('no-such-template', { enabled: false })).status).toBe(
      404
    );
  });

  it('answers 403 without admin:token and changes nothing', async () => {
    setDevState({ scopes: ['admin:github-oidc-provision'] });
    const before = getDevGitHubProjectTemplate('technote');

    expect((await patch('technote', { enabled: false })).status).toBe(403);
    expect(getDevGitHubProjectTemplate('technote')).toEqual(before);
  });

  it('works end to end through the client’s updateGitHubProjectTemplate', async () => {
    routeClientToMock();

    const template = await updateGitHubProjectTemplate(
      'times-square',
      { ref: null, scopes: ['exec:notebook', 'read:tap'] },
      'csrf-token',
      `${ORIGIN}/auth/api/v1`
    );

    expect(template.ref).toBeNull();
    expect(template.scopes).toEqual(['exec:notebook', 'read:tap']);
  });
});

describe('DELETE /api/dev/gafaelfawr/v1/github/project-templates/:name', () => {
  it('deletes a template with no projects and answers 204', async () => {
    const response = await del('legacy-docs');

    expect(response.status).toBe(204);
    expect(await response.text()).toBe('');
    expect(getDevGitHubProjectTemplate('legacy-docs')).toBeUndefined();
  });

  it('answers 409 template_in_use naming the count while projects record it', async () => {
    const count = getDevGitHubProjects({ template: 'technote' }).length;

    const response = await del('technote');

    expect(response.status).toBe(409);
    expect(await errorOf(response)).toEqual({
      loc: ['path', 'name'],
      msg: `GitHub project template technote is used by ${count} projects and cannot be deleted, disable it instead`,
      type: 'template_in_use',
    });
    expect(getDevGitHubProjectTemplate('technote')).toBeDefined();
  });

  it('answers 404 not_found for an unknown name', async () => {
    expect((await del('no-such-template')).status).toBe(404);
  });

  it('answers 403 without admin:token and deletes nothing', async () => {
    setDevState({ scopes: ['admin:github-oidc-provision'] });

    expect((await del('legacy-docs')).status).toBe(403);
    expect(getDevGitHubProjectTemplate('legacy-docs')).toBeDefined();
  });

  it('gives the client’s deleteGitHubProjectTemplate the 409 to show', async () => {
    routeClientToMock();

    const failure = await deleteGitHubProjectTemplate(
      'technote',
      'csrf-token',
      `${ORIGIN}/auth/api/v1`
    ).catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(GafaelfawrError);
    expect((failure as GafaelfawrError).statusCode).toBe(409);
    expect((failure as GafaelfawrError).errorType).toBe('template_in_use');
  });
});
