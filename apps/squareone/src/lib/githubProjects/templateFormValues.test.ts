import { describe, expect, test } from 'vitest';

import {
  EMPTY_GITHUB_PROJECT_TEMPLATE_FORM_VALUES,
  type GitHubProjectTemplateFormValues,
  parseTemplateOwners,
  toGitHubProjectTemplateCreate,
} from './templateFormValues';

function values(
  overrides: Partial<GitHubProjectTemplateFormValues>
): GitHubProjectTemplateFormValues {
  return { ...EMPTY_GITHUB_PROJECT_TEMPLATE_FORM_VALUES, ...overrides };
}

describe('parseTemplateOwners', () => {
  test('reads one owner per line, trimmed, without blank lines', () => {
    expect(parseTemplateOwners('  lsst-sqre \n\n lsst-dm\n')).toEqual([
      'lsst-sqre',
      'lsst-dm',
    ]);
  });

  test('also splits on commas and spaces', () => {
    expect(parseTemplateOwners('lsst-sqre, lsst-dm lsst')).toEqual([
      'lsst-sqre',
      'lsst-dm',
      'lsst',
    ]);
  });

  test('reads a blank field as no owners', () => {
    expect(parseTemplateOwners(' \n ')).toEqual([]);
  });
});

describe('EMPTY_GITHUB_PROJECT_TEMPLATE_FORM_VALUES', () => {
  test('starts blank, with no scopes and the one-hour lifetime', () => {
    expect(EMPTY_GITHUB_PROJECT_TEMPLATE_FORM_VALUES).toMatchObject({
      name: '',
      owners: '',
      repository_pattern: '',
      scopes: [],
      max_lifetime: { type: 'preset', seconds: 3600 },
    });
  });
});

describe('toGitHubProjectTemplateCreate', () => {
  test('sends only the name, owners, scopes and lifetime when nothing else is set', () => {
    expect(
      toGitHubProjectTemplateCreate(
        values({
          name: 'technote',
          owners: 'lsst-sqre',
          scopes: ['write:docverse'],
        })
      )
    ).toEqual({
      name: 'technote',
      owners: ['lsst-sqre'],
      scopes: ['write:docverse'],
      max_lifetime: 3600,
    });
  });

  test('sends each owner of the owners field', () => {
    expect(
      toGitHubProjectTemplateCreate(
        values({ name: 'technote', owners: 'lsst-sqre\n lsst-dm \n' })
      ).owners
    ).toEqual(['lsst-sqre', 'lsst-dm']);
  });

  test('trims the text fields and sends those that are set', () => {
    expect(
      toGitHubProjectTemplateCreate(
        values({
          name: ' technote ',
          description: ' Technote documentation builds ',
          owners: 'lsst-sqre',
          repository_pattern: ' ^[a-z]+-[0-9]{3,}$ ',
          workflow:
            ' lsst-sqre/rubin-sphinx-technote-workflows/.github/workflows/ci.yaml ',
          environment: ' production ',
          ref: ' refs/heads/main ',
        })
      )
    ).toEqual({
      name: 'technote',
      description: 'Technote documentation builds',
      owners: ['lsst-sqre'],
      repository_pattern: '^[a-z]+-[0-9]{3,}$',
      workflow:
        'lsst-sqre/rubin-sphinx-technote-workflows/.github/workflows/ci.yaml',
      environment: 'production',
      ref: 'refs/heads/main',
      scopes: [],
      max_lifetime: 3600,
    });
  });

  test('leaves out a blank repository pattern, which allows any name', () => {
    expect(
      toGitHubProjectTemplateCreate(
        values({
          name: 'technote',
          owners: 'lsst-sqre',
          repository_pattern: ' ',
        })
      )
    ).not.toHaveProperty('repository_pattern');
  });

  test('sends a custom lifetime as seconds', () => {
    expect(
      toGitHubProjectTemplateCreate(
        values({
          name: 'technote',
          owners: 'lsst-sqre',
          max_lifetime: { type: 'custom', amount: '3', unit: 'hours' },
        })
      ).max_lifetime
    ).toBe(10800);
  });

  test('sends the identity fields as numbers and groups', () => {
    expect(
      toGitHubProjectTemplateCreate(
        values({
          name: 'technote',
          owners: 'lsst-sqre',
          uid: '90000',
          gid: ' 90001 ',
          groups: 'g_docs:1001',
        })
      )
    ).toMatchObject({
      uid: 90000,
      gid: 90001,
      groups: [{ name: 'g_docs', id: 1001 }],
    });
  });

  test('leaves out blank identity fields', () => {
    const body = toGitHubProjectTemplateCreate(
      values({ name: 'technote', owners: 'lsst-sqre' })
    );

    expect(body).not.toHaveProperty('uid');
    expect(body).not.toHaveProperty('gid');
    expect(body).not.toHaveProperty('groups');
  });
});
