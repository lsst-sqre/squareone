import {
  type GitHubProjectTemplate,
  mockGitHubProjectTemplates,
} from '@lsst-sqre/gafaelfawr-client';
import { describe, expect, test } from 'vitest';

import {
  EMPTY_GITHUB_PROJECT_TEMPLATE_FORM_VALUES,
  type GitHubProjectTemplateFormValues,
  parseTemplateOwners,
  toGitHubProjectTemplateCreate,
  toGitHubProjectTemplateFormValues,
  toGitHubProjectTemplateUpdate,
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

/** The mock template with this name. */
function mockTemplate(name: string): GitHubProjectTemplate {
  const found = mockGitHubProjectTemplates.find(
    (template) => template.name === name
  );
  if (!found) throw new Error(`No mock GitHub project template ${name}`);
  return found;
}

/** Constrained to a shared workflow, with a repository pattern. */
const technote = mockTemplate('technote');
/** Disabled, with a ref prefix and identity fields. */
const legacyDocs = mockTemplate('legacy-docs');

describe('toGitHubProjectTemplateFormValues', () => {
  test('seeds every field from a template, with blanks for the unset ones', () => {
    expect(toGitHubProjectTemplateFormValues(technote)).toEqual({
      name: 'technote',
      description: 'Documentation builds for technotes created by Templatebot',
      owners: 'lsst-sqre\nlsst-dm',
      repository_pattern: '^[a-z]+-[0-9]{3,}$',
      workflow:
        'lsst-sqre/rubin-sphinx-technote-workflows/.github/workflows/ci.yaml',
      environment: '',
      ref: '',
      scopes: ['write:docverse', 'exec:linkcheck'],
      max_lifetime: { type: 'preset', seconds: 3600 },
      uid: '',
      gid: '',
      groups: '',
    });
  });

  test('seeds the identity fields as their input strings', () => {
    expect(toGitHubProjectTemplateFormValues(legacyDocs)).toMatchObject({
      owners: 'lsst-sqre',
      ref: 'refs/tags/',
      uid: '4200001',
      gid: '4200001',
      groups: 'g_docs:4200003',
    });
  });

  test('opens a lifetime that is not a preset as a custom amount', () => {
    expect(
      toGitHubProjectTemplateFormValues({
        ...technote,
        max_lifetime: 'PT45M',
      }).max_lifetime
    ).toEqual({ type: 'custom', amount: '45', unit: 'minutes' });
  });
});

describe('toGitHubProjectTemplateUpdate', () => {
  const initial = toGitHubProjectTemplateFormValues(technote);

  test('asks for no change when the form is as it was seeded', () => {
    expect(toGitHubProjectTemplateUpdate(initial, initial)).toEqual({});
  });

  test('sends only the changed scopes', () => {
    expect(
      toGitHubProjectTemplateUpdate(initial, {
        ...initial,
        scopes: ['write:docverse'],
      })
    ).toEqual({ scopes: ['write:docverse'] });
  });

  test('never sends the name, which cannot change', () => {
    expect(
      toGitHubProjectTemplateUpdate(initial, { ...initial, name: 'renamed' })
    ).toEqual({});
  });

  test('sends a changed owner list as names', () => {
    expect(
      toGitHubProjectTemplateUpdate(initial, {
        ...initial,
        owners: 'lsst-sqre\nlsst-dm\nlsst',
      })
    ).toEqual({ owners: ['lsst-sqre', 'lsst-dm', 'lsst'] });
  });

  test('treats the same owners in another order or spacing as unchanged', () => {
    expect(
      toGitHubProjectTemplateUpdate(initial, {
        ...initial,
        owners: ' lsst-dm, lsst-sqre \n',
      })
    ).toEqual({});
  });

  test('clears an emptied repository pattern with null, allowing any name', () => {
    expect(
      toGitHubProjectTemplateUpdate(initial, {
        ...initial,
        repository_pattern: '  ',
      })
    ).toEqual({ repository_pattern: null });
  });

  test('sends a changed repository pattern trimmed', () => {
    expect(
      toGitHubProjectTemplateUpdate(initial, {
        ...initial,
        repository_pattern: ' ^sqr-[0-9]+$ ',
      })
    ).toEqual({ repository_pattern: '^sqr-[0-9]+$' });
  });

  test('clears an emptied constraint with null and sets a new one', () => {
    expect(
      toGitHubProjectTemplateUpdate(initial, {
        ...initial,
        workflow: '',
        ref: 'refs/heads/main',
      })
    ).toEqual({ workflow: null, ref: 'refs/heads/main' });
  });

  test('sends a changed lifetime in seconds', () => {
    expect(
      toGitHubProjectTemplateUpdate(initial, {
        ...initial,
        max_lifetime: { type: 'preset', seconds: 1800 },
      })
    ).toEqual({ max_lifetime: 1800 });
  });

  test('clears emptied identity fields with null', () => {
    const seeded = toGitHubProjectTemplateFormValues(legacyDocs);

    expect(
      toGitHubProjectTemplateUpdate(seeded, {
        ...seeded,
        uid: '',
        gid: '',
        groups: '',
      })
    ).toEqual({ uid: null, gid: null, groups: null });
  });
});
