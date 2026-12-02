import { mockGitHubProjects } from '@lsst-sqre/gafaelfawr-client';
import { describe, expect, test } from 'vitest';

import {
  EMPTY_GITHUB_PROJECT_FORM_VALUES,
  type GitHubProjectFormValues,
  githubProjectScopeOptions,
  toGitHubProjectCreate,
  toGitHubProjectFormValues,
  toGitHubProjectProvision,
  toGitHubProjectUpdate,
} from './formValues';

function values(
  overrides: Partial<GitHubProjectFormValues> = {}
): GitHubProjectFormValues {
  return { ...EMPTY_GITHUB_PROJECT_FORM_VALUES, ...overrides };
}

/** The mock project with this id. */
function mockProject(id: number) {
  const project = mockGitHubProjects.find((candidate) => candidate.id === id);
  if (!project) throw new Error(`No mock GitHub project ${id}`);
  return project;
}

describe('toGitHubProjectFormValues', () => {
  test('seeds every field from a project, with blanks for the unset ones', () => {
    expect(toGitHubProjectFormValues(mockProject(3))).toEqual({
      repository: 'lsst-sqre/phalanx',
      description: 'Nightly link checks for the Phalanx docs',
      requested_by: '',
      username: 'bot-gh-lsst-sqre-phalanx',
      workflow: '.github/workflows/linkcheck.yaml',
      environment: '',
      ref: 'refs/heads/main',
      scopes: ['exec:linkcheck'],
      max_lifetime: { type: 'preset', seconds: 1800 },
      uid: '4200001',
      gid: '4200001',
      groups: 'g_linkcheck:4200002',
    });
  });

  test('opens a lifetime that is not a preset as a custom amount', () => {
    expect(
      toGitHubProjectFormValues({ ...mockProject(1), max_lifetime: 'PT45M' })
        .max_lifetime
    ).toEqual({ type: 'custom', amount: '45', unit: 'minutes' });
  });
});

describe('toGitHubProjectUpdate', () => {
  const seeded = toGitHubProjectFormValues(mockProject(3));

  test('asks for no change when the form is as it was seeded', () => {
    expect(toGitHubProjectUpdate(seeded, { ...seeded })).toEqual({});
  });

  test('sends only the scopes and a cleared ref', () => {
    expect(
      toGitHubProjectUpdate(seeded, {
        ...seeded,
        scopes: ['exec:linkcheck', 'write:docverse'],
        ref: '',
      })
    ).toEqual({ scopes: ['exec:linkcheck', 'write:docverse'], ref: null });
  });

  test('sends a changed text field trimmed', () => {
    expect(
      toGitHubProjectUpdate(seeded, {
        ...seeded,
        workflow: ' .github/workflows/docs.yaml ',
      })
    ).toEqual({ workflow: '.github/workflows/docs.yaml' });
  });

  test('ignores whitespace added around an unchanged value', () => {
    expect(
      toGitHubProjectUpdate(seeded, {
        ...seeded,
        description: ` ${seeded.description} `,
        uid: ` ${seeded.uid}`,
      })
    ).toEqual({});
  });

  test('sets an optional field that was unset', () => {
    expect(
      toGitHubProjectUpdate(seeded, {
        ...seeded,
        environment: 'production',
        requested_by: 'slack:U024BE7LH',
      })
    ).toEqual({ environment: 'production', requested_by: 'slack:U024BE7LH' });
  });

  test('clears the bot username with null, so Gafaelfawr derives it again', () => {
    expect(toGitHubProjectUpdate(seeded, { ...seeded, username: ' ' })).toEqual(
      { username: null }
    );
  });

  test('sends a changed repository without touching the username', () => {
    expect(
      toGitHubProjectUpdate(seeded, {
        ...seeded,
        repository: 'lsst-sqre/phalanx-docs',
      })
    ).toEqual({ repository: 'lsst-sqre/phalanx-docs' });
  });

  test('treats the same scopes in another order as unchanged', () => {
    const twoScopes = { ...seeded, scopes: ['a:one', 'b:two'] };

    expect(
      toGitHubProjectUpdate(twoScopes, {
        ...twoScopes,
        scopes: ['b:two', 'a:one'],
      })
    ).toEqual({});
  });

  test('sends an emptied scope list', () => {
    expect(toGitHubProjectUpdate(seeded, { ...seeded, scopes: [] })).toEqual({
      scopes: [],
    });
  });

  test('sends a changed lifetime in seconds', () => {
    expect(
      toGitHubProjectUpdate(seeded, {
        ...seeded,
        max_lifetime: { type: 'custom', amount: '2', unit: 'hours' },
      })
    ).toEqual({ max_lifetime: 7200 });
  });

  test('treats the same lifetime entered as a custom amount as unchanged', () => {
    expect(
      toGitHubProjectUpdate(seeded, {
        ...seeded,
        max_lifetime: { type: 'custom', amount: '30', unit: 'minutes' },
      })
    ).toEqual({});
  });

  test('sends changed identity fields as numbers and groups', () => {
    expect(
      toGitHubProjectUpdate(seeded, {
        ...seeded,
        uid: '4200010',
        groups: 'g_linkcheck:4200002\ng_docs:1001',
      })
    ).toEqual({
      uid: 4200010,
      groups: [
        { name: 'g_linkcheck', id: 4200002 },
        { name: 'g_docs', id: 1001 },
      ],
    });
  });

  test('clears emptied identity fields with null', () => {
    expect(
      toGitHubProjectUpdate(seeded, { ...seeded, gid: '', groups: '' })
    ).toEqual({ gid: null, groups: null });
  });

  test('treats the same groups in another order as unchanged', () => {
    const twoGroups = { ...seeded, groups: 'g_a:1\ng_b:2' };

    expect(
      toGitHubProjectUpdate(twoGroups, { ...twoGroups, groups: 'g_b:2\ng_a:1' })
    ).toEqual({});
  });
});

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

describe('toGitHubProjectProvision', () => {
  test('sends the repository, description and requested-by, trimmed', () => {
    expect(
      toGitHubProjectProvision(
        values({
          repository: ' lsst-sqre/sqr-120 ',
          description: ' Docs for SQR-120 ',
          requested_by: ' gafaelfawr:vera ',
        })
      )
    ).toEqual({
      repository: 'lsst-sqre/sqr-120',
      description: 'Docs for SQR-120',
      requested_by: 'gafaelfawr:vera',
    });
  });

  test('leaves out a blank description and a cleared requested-by', () => {
    expect(
      toGitHubProjectProvision(
        values({
          repository: 'lsst-sqre/sqr-120',
          description: '  ',
          requested_by: '',
        })
      )
    ).toEqual({ repository: 'lsst-sqre/sqr-120' });
  });

  test('sends none of the fields the template sets', () => {
    expect(
      toGitHubProjectProvision(
        values({
          repository: 'lsst-sqre/sqr-120',
          username: 'bot-gh-docs',
          workflow: '.github/workflows/ci.yaml',
          environment: 'production',
          ref: 'refs/heads/main',
          scopes: ['exec:linkcheck'],
          max_lifetime: { type: 'preset', seconds: 1800 },
          uid: '90000',
          gid: '90001',
          groups: 'g_docs:1001',
        })
      )
    ).toEqual({ repository: 'lsst-sqre/sqr-120' });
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

  test('also offers the scopes a project already carries', () => {
    expect(
      githubProjectScopeOptions(
        [
          { name: 'admin:token', description: 'Administer tokens' },
          { name: 'exec:linkcheck', description: 'Check links' },
        ],
        ['write:docverse', 'exec:linkcheck']
      )
    ).toEqual([
      { name: 'exec:linkcheck', description: 'Check links' },
      {
        name: 'write:docverse',
        description: 'Not a configured scope in this environment',
      },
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
