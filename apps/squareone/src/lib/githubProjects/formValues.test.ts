import { describe, expect, test } from 'vitest';

import {
  EMPTY_GITHUB_PROJECT_FORM_VALUES,
  type GitHubProjectFormValues,
  githubProjectScopeOptions,
  toGitHubProjectCreate,
} from './formValues';

function values(
  overrides: Partial<GitHubProjectFormValues> = {}
): GitHubProjectFormValues {
  return { ...EMPTY_GITHUB_PROJECT_FORM_VALUES, ...overrides };
}

describe('EMPTY_GITHUB_PROJECT_FORM_VALUES', () => {
  test('starts with no scopes and the one-hour lifetime', () => {
    expect(EMPTY_GITHUB_PROJECT_FORM_VALUES.scopes).toEqual([]);
    expect(EMPTY_GITHUB_PROJECT_FORM_VALUES.max_lifetime).toEqual({
      type: 'preset',
      seconds: 3600,
    });
  });
});

describe('toGitHubProjectCreate', () => {
  test('sends only the repository, scopes and lifetime when nothing else is set', () => {
    expect(
      toGitHubProjectCreate(
        values({ repository: 'lsst-sqre/sqr-120', scopes: ['exec:linkcheck'] })
      )
    ).toEqual({
      repository: 'lsst-sqre/sqr-120',
      scopes: ['exec:linkcheck'],
      max_lifetime: 3600,
    });
  });

  test('sends an empty scope list', () => {
    expect(
      toGitHubProjectCreate(values({ repository: 'lsst-sqre/sqr-120' })).scopes
    ).toEqual([]);
  });

  test('trims the text fields and sends those that are set', () => {
    expect(
      toGitHubProjectCreate(
        values({
          repository: ' lsst-sqre/sqr-120 ',
          description: ' Docs for SQR-120 ',
          requested_by: ' gafaelfawr:vera ',
          username: ' bot-gh-sqr-120 ',
          workflow: ' .github/workflows/ci.yaml ',
          environment: ' production ',
          ref: ' refs/heads/main ',
        })
      )
    ).toEqual({
      repository: 'lsst-sqre/sqr-120',
      description: 'Docs for SQR-120',
      requested_by: 'gafaelfawr:vera',
      username: 'bot-gh-sqr-120',
      workflow: '.github/workflows/ci.yaml',
      environment: 'production',
      ref: 'refs/heads/main',
      scopes: [],
      max_lifetime: 3600,
    });
  });

  test('leaves out a cleared requested-by rather than sending a blank one', () => {
    const body = toGitHubProjectCreate(
      values({ repository: 'lsst-sqre/sqr-120', requested_by: '   ' })
    );

    expect(body).not.toHaveProperty('requested_by');
  });

  test('sends a custom lifetime as seconds', () => {
    expect(
      toGitHubProjectCreate(
        values({
          repository: 'lsst-sqre/sqr-120',
          max_lifetime: { type: 'custom', amount: '45', unit: 'minutes' },
        })
      ).max_lifetime
    ).toBe(2700);
  });

  test('sends the identity fields as numbers and groups', () => {
    expect(
      toGitHubProjectCreate(
        values({
          repository: 'lsst-sqre/sqr-120',
          uid: ' 90000 ',
          gid: '90001',
          groups: 'g_docs:1001\ng_ops:1002',
        })
      )
    ).toMatchObject({
      uid: 90000,
      gid: 90001,
      groups: [
        { name: 'g_docs', id: 1001 },
        { name: 'g_ops', id: 1002 },
      ],
    });
  });

  test('leaves out blank identity fields', () => {
    const body = toGitHubProjectCreate(
      values({ repository: 'lsst-sqre/sqr-120' })
    );

    expect(body).not.toHaveProperty('uid');
    expect(body).not.toHaveProperty('gid');
    expect(body).not.toHaveProperty('groups');
  });
});

describe('githubProjectScopeOptions', () => {
  test('offers every configured scope except admin: and user: scopes', () => {
    expect(
      githubProjectScopeOptions([
        { name: 'admin:token', description: 'Administer tokens' },
        { name: 'exec:linkcheck', description: 'Check links' },
        { name: 'user:token', description: 'Manage own tokens' },
        { name: 'write:docverse', description: 'Publish documentation' },
      ])
    ).toEqual([
      { name: 'exec:linkcheck', description: 'Check links' },
      { name: 'write:docverse', description: 'Publish documentation' },
    ]);
  });

  test('may offer no scopes at all', () => {
    expect(
      githubProjectScopeOptions([
        { name: 'admin:token', description: 'Administer tokens' },
      ])
    ).toEqual([]);
  });
});
