import {
  GafaelfawrError,
  type GitHubProject,
  GitHubProjectSchema,
  provisionGitHubProject,
} from '@lsst-sqre/gafaelfawr-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getDevState, setDevState } from '@/lib/mocks/devstate';
import {
  getDevGitHubProjectById,
  getDevGitHubProjects,
  resetDevGitHubProjects,
} from '@/lib/mocks/githubProjectsStore';
import {
  getDevGitHubProjectTemplate,
  resetDevGitHubProjectTemplates,
} from '@/lib/mocks/githubProjectTemplatesStore';

import { GET as getProjects } from '../../../projects/route.dev';
import { GET as getTemplates } from '../../route.dev';
import { GET as getTemplate } from '../route.dev';
import { POST } from './route.dev';

const ORIGIN = 'http://localhost:3000';
const ROUTE_URL = `${ORIGIN}/api/dev/gafaelfawr/v1/github/project-templates`;

const PROVISION_SCOPE = 'admin:github-oidc-provision';

const initialDevState = getDevState();

type ErrorBody = {
  detail: { loc: (string | number)[] | null; msg: string; type: string }[];
};

function context(name: string) {
  return { params: Promise.resolve({ name }) };
}

function provision(name: string, body: unknown) {
  return POST(
    new Request(`${ROUTE_URL}/${name}/projects`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
    context(name)
  );
}

async function errorOf(response: Response) {
  return ((await response.json()) as ErrorBody).detail[0];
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

describe('POST /api/dev/gafaelfawr/v1/github/project-templates/:name/projects', () => {
  it('answers 201 with a project that records the template and carries its fields', async () => {
    const technote = getDevGitHubProjectTemplate('technote');

    const response = await provision('technote', {
      repository: 'lsst-sqre/sqr-200',
      description: 'A technote',
      requested_by: 'slack:U012345',
    });

    expect(response.status).toBe(201);
    const project = GitHubProjectSchema.parse(await response.json());
    expect(project).toMatchObject({
      template: 'technote',
      repository: 'lsst-sqre/sqr-200',
      username: 'bot-gh-lsst-sqre-sqr-200',
      description: 'A technote',
      requested_by: 'slack:U012345',
      workflow: technote?.workflow,
      scopes: technote?.scopes,
      max_lifetime: technote?.max_lifetime,
      created_by: initialDevState.username,
    });
    expect(response.headers.get('Location')).toBe(
      `/auth/api/v1/github/projects/${project.id}`
    );
    expect(getDevGitHubProjectById(project.id)).toEqual(project);
  });

  it('answers 200 with the same project when the call is repeated', async () => {
    const first = (await (
      await provision('technote', { repository: 'lsst-sqre/sqr-200' })
    ).json()) as GitHubProject;
    const count = getDevGitHubProjects().length;

    const response = await provision('technote', {
      repository: 'lsst-sqre/sqr-200',
    });

    expect(response.status).toBe(200);
    expect(response.headers.get('Location')).toBeNull();
    expect(await response.json()).toEqual(first);
    expect(getDevGitHubProjects()).toHaveLength(count);
  });

  it('answers 409 template_disabled for a disabled template', async () => {
    const response = await provision('legacy-docs', {
      repository: 'lsst-sqre/sqr-200',
    });

    expect(response.status).toBe(409);
    expect(await errorOf(response)).toEqual({
      loc: ['path', 'name'],
      msg: 'GitHub project template legacy-docs is disabled',
      type: 'template_disabled',
    });
  });

  it('answers 422 repository_not_allowed for an owner the template does not list', async () => {
    const response = await provision('technote', {
      repository: 'lsst/sqr-200',
    });

    expect(response.status).toBe(422);
    const error = await errorOf(response);
    expect(error.type).toBe('repository_not_allowed');
    expect(error.loc).toEqual(['body', 'repository']);
  });

  it('answers 422 repository_not_allowed for a name the pattern does not match', async () => {
    const before = getDevGitHubProjects().length;

    const response = await provision('technote', {
      repository: 'lsst-sqre/sqr-200x',
    });

    expect(response.status).toBe(422);
    expect((await errorOf(response)).type).toBe('repository_not_allowed');
    expect(getDevGitHubProjects()).toHaveLength(before);
  });

  it('answers 404 not_found for an unknown template', async () => {
    const response = await provision('no-such-template', {
      repository: 'lsst-sqre/sqr-200',
    });

    expect(response.status).toBe(404);
    expect((await errorOf(response)).type).toBe('not_found');
  });

  it('answers 422 at the path for a name that is not a lowercase slug', async () => {
    const response = await provision('TechNote', {
      repository: 'lsst-sqre/sqr-200',
    });

    expect(response.status).toBe(422);
    expect((await errorOf(response)).loc).toEqual(['path', 'name']);
  });

  it('answers 422 at repository for a body without one', async () => {
    const response = await provision('technote', { description: 'x' });

    expect(response.status).toBe(422);
    expect((await errorOf(response)).loc).toEqual(['body', 'repository']);
  });

  it('answers 401 when the dev session is logged out', async () => {
    setDevState({ loggedIn: false });

    const response = await provision('technote', {
      repository: 'lsst-sqre/sqr-200',
    });

    expect(response.status).toBe(401);
  });

  it('answers 403 naming both scopes without admin:token or the provisioning scope', async () => {
    setDevState({ scopes: ['admin:oidc', 'read:tap'] });

    const response = await provision('technote', {
      repository: 'lsst-sqre/sqr-200',
    });

    expect(response.status).toBe(403);
    expect(await errorOf(response)).toEqual({
      loc: null,
      msg: `Missing required admin:token or ${PROVISION_SCOPE} scope`,
      type: 'permission_denied',
    });
  });

  it('lets a provisioner with only admin:github-oidc-provision provision', async () => {
    setDevState({ scopes: [PROVISION_SCOPE] });

    const response = await provision('technote', {
      repository: 'lsst-sqre/sqr-200',
    });

    expect(response.status).toBe(201);
  });

  it('gives a provisioner 403 on the other template and project routes', async () => {
    setDevState({ scopes: [PROVISION_SCOPE] });

    expect((await getTemplates()).status).toBe(403);
    expect(
      (
        await getTemplate(
          new Request(`${ROUTE_URL}/technote`),
          context('technote')
        )
      ).status
    ).toBe(403);
    expect(
      (
        await getProjects(
          new Request(`${ORIGIN}/api/dev/gafaelfawr/v1/github/projects`)
        )
      ).status
    ).toBe(403);
  });

  it('works end to end through the client’s provisionGitHubProject', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const request = new Request(String(input), init);
      const name = new URL(request.url).pathname.split('/').at(-2) ?? '';
      return POST(request, context(decodeURIComponent(name)));
    });
    const baseUrl = `${ORIGIN}/auth/api/v1`;
    const body = { repository: 'lsst-dm/dmtn-400' };

    const first = await provisionGitHubProject(
      'technote',
      body,
      'csrf-token',
      baseUrl
    );
    const again = await provisionGitHubProject(
      'technote',
      body,
      'csrf-token',
      baseUrl
    );

    expect(first.created).toBe(true);
    expect(again).toEqual({ project: first.project, created: false });
  });

  it('gives the client the error type of a rejection', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) =>
      POST(new Request(String(input), init), context('legacy-docs'))
    );

    const failure = await provisionGitHubProject(
      'legacy-docs',
      { repository: 'lsst-sqre/sqr-200' },
      'csrf-token',
      `${ORIGIN}/auth/api/v1`
    ).catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(GafaelfawrError);
    expect((failure as GafaelfawrError).statusCode).toBe(409);
    expect((failure as GafaelfawrError).errorType).toBe('template_disabled');
  });
});
