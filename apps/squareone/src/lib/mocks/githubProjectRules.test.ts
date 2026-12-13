import {
  mockGitHubProjects,
  mockGitHubProjectTemplates,
} from '@lsst-sqre/gafaelfawr-client';
import { describe, expect, it } from 'vitest';

import {
  checkRepositoryAllowedByTemplate,
  DEV_UNKNOWN_GITHUB_OWNER,
  DEV_UNKNOWN_GITHUB_REPOSITORY,
  DevGitHubApiError,
  deriveGitHubBotUsername,
  formatIsoDuration,
  type GitHubProjectConstraints,
  githubProjectsOverlap,
  lookupDevGitHubOwner,
  lookupDevGitHubRepository,
  normalizeScopes,
  parseDevGitHubProjectCreate,
  parseDevGitHubProjectProvision,
  parseDevGitHubProjectTemplateCreate,
  parseDevGitHubProjectTemplateUpdate,
  parseDevGitHubProjectUpdate,
  resolveMaxLifetime,
  validateGitHubProjectScopes,
} from './githubProjectRules';

/** Run `fn` and return the DevGitHubApiError it throws. */
function caught(fn: () => unknown): DevGitHubApiError {
  try {
    fn();
  } catch (error) {
    if (error instanceof DevGitHubApiError) {
      return error;
    }
    throw error;
  }
  throw new Error('expected a DevGitHubApiError');
}

describe('formatIsoDuration', () => {
  it.each([
    [3600, 'PT1H'],
    [1800, 'PT30M'],
    [5400, 'PT1H30M'],
    [90, 'PT1M30S'],
    [86405, 'P1DT5S'],
    [0, 'PT0S'],
  ])(
    'formats %i seconds as %s, as Pydantic serializes a timedelta',
    (seconds, iso) => {
      expect(formatIsoDuration(seconds)).toBe(iso);
    }
  );
});

describe('resolveMaxLifetime', () => {
  it('defaults to one hour when no lifetime is given', () => {
    expect(resolveMaxLifetime(undefined)).toBe('PT1H');
    expect(resolveMaxLifetime(null)).toBe('PT1H');
  });

  it('returns a lifetime in seconds as an ISO 8601 duration', () => {
    expect(resolveMaxLifetime(1800)).toBe('PT30M');
  });

  it('accepts the six-hour cap itself', () => {
    expect(resolveMaxLifetime(6 * 3600)).toBe('PT6H');
  });

  it('answers 422 invalid_max_lifetime above six hours', () => {
    const error = caught(() => resolveMaxLifetime(6 * 3600 + 1));

    expect(error.status).toBe(422);
    expect(error.type).toBe('invalid_max_lifetime');
    expect(error.loc).toEqual(['body', 'max_lifetime']);
    expect(error.message).toBe('max_lifetime must be at most 21600s');
  });

  it('answers 422 invalid_max_lifetime below Gafaelfawr’s five-minute minimum', () => {
    const error = caught(() => resolveMaxLifetime(299));

    expect(error.type).toBe('invalid_max_lifetime');
    expect(error.message).toBe('max_lifetime must be at least 300s');
  });
});

describe('validateGitHubProjectScopes', () => {
  it('accepts ordinary and empty scope lists', () => {
    expect(() =>
      validateGitHubProjectScopes(['exec:linkcheck', 'write:docverse'])
    ).not.toThrow();
    expect(() => validateGitHubProjectScopes([])).not.toThrow();
  });

  it('answers 422 invalid_scopes for admin: and user: scopes', () => {
    const error = caught(() =>
      validateGitHubProjectScopes(['read:tap', 'user:token', 'admin:token'])
    );

    expect(error.status).toBe(422);
    expect(error.type).toBe('invalid_scopes');
    expect(error.loc).toEqual(['body', 'scopes']);
    expect(error.message).toBe(
      'Reserved scopes not allowed: admin:token, user:token'
    );
  });
});

describe('normalizeScopes', () => {
  it('sorts and de-duplicates scopes as Gafaelfawr serializes them', () => {
    expect(
      normalizeScopes(['write:docverse', 'exec:linkcheck', 'write:docverse'])
    ).toEqual(['exec:linkcheck', 'write:docverse']);
  });
});

describe('deriveGitHubBotUsername', () => {
  it('derives bot-gh-<owner>-<repo>', () => {
    expect(deriveGitHubBotUsername('lsst-sqre/sqr-120')).toBe(
      'bot-gh-lsst-sqre-sqr-120'
    );
  });

  it('lowercases and turns runs of other characters into one hyphen', () => {
    expect(deriveGitHubBotUsername('LSST-SQRE/My__Repo.v2')).toBe(
      'bot-gh-lsst-sqre-my-repo-v2'
    );
  });

  it('trims hyphens left at either end', () => {
    expect(deriveGitHubBotUsername('lsst-sqre/_private_')).toBe(
      'bot-gh-lsst-sqre-private'
    );
  });

  it('answers 422 invalid_username when the result is longer than 64 characters', () => {
    const repository = `lsst-sqre/${'a'.repeat(60)}`;

    const error = caught(() => deriveGitHubBotUsername(repository));

    expect(error.status).toBe(422);
    expect(error.type).toBe('invalid_username');
    expect(error.loc).toEqual(['body', 'username']);
  });
});

describe('lookupDevGitHubRepository', () => {
  it('returns the pinned ids of a seeded repository under its own spelling', () => {
    const seeded = mockGitHubProjects[0];

    expect(lookupDevGitHubRepository(seeded.repository.toUpperCase())).toEqual({
      full_name: seeded.repository,
      id: seeded.repository_id,
      owner_id: seeded.repository_owner_id,
    });
  });

  it('gives a new repository stable ids, and its owner the seeded owner id', () => {
    const first = lookupDevGitHubRepository('lsst-sqre/brand-new');
    const again = lookupDevGitHubRepository('lsst-sqre/brand-new');
    const other = lookupDevGitHubRepository('lsst-sqre/another-one');

    expect(again).toEqual(first);
    expect(first.full_name).toBe('lsst-sqre/brand-new');
    expect(first.owner_id).toBe(mockGitHubProjects[0].repository_owner_id);
    expect(other.id).not.toBe(first.id);
    expect(Number.isInteger(first.id)).toBe(true);
  });

  it('gives an unseen owner a stable id that ignores case', () => {
    const lower = lookupDevGitHubRepository('example-org/widgets');
    const upper = lookupDevGitHubRepository('Example-Org/Widgets');

    expect(upper.owner_id).toBe(lower.owner_id);
    expect(upper.id).toBe(lower.id);
  });

  it('answers 422 unknown_repository for the sentinel repository', () => {
    const error = caught(() =>
      lookupDevGitHubRepository(DEV_UNKNOWN_GITHUB_REPOSITORY.toUpperCase())
    );

    expect(error.status).toBe(422);
    expect(error.type).toBe('unknown_repository');
    expect(error.loc).toEqual(['body', 'repository']);
  });
});

describe('lookupDevGitHubOwner', () => {
  it('returns a seeded owner under its own spelling with its pinned id', () => {
    const technote = mockGitHubProjectTemplates[0];
    const [owner] = technote.owners;

    expect(lookupDevGitHubOwner(owner.name.toUpperCase())).toEqual(owner);
  });

  it('pins an unseen owner the id its repositories report as owner_id', () => {
    const owner = lookupDevGitHubOwner('example-org');

    expect(lookupDevGitHubOwner('Example-Org').id).toBe(owner.id);
    expect(owner).toEqual({
      name: 'example-org',
      id: lookupDevGitHubRepository('example-org/widgets').owner_id,
    });
  });

  it('answers 422 unknown_owner for the sentinel owner', () => {
    const error = caught(() =>
      lookupDevGitHubOwner(DEV_UNKNOWN_GITHUB_OWNER.toUpperCase())
    );

    expect(error.status).toBe(422);
    expect(error.type).toBe('unknown_owner');
    expect(error.message).toBe(
      `GitHub owner ${DEV_UNKNOWN_GITHUB_OWNER.toUpperCase()} not found`
    );
    expect(error.loc).toEqual(['body', 'owners']);
  });
});

describe('checkRepositoryAllowedByTemplate', () => {
  /** technote: owners lsst-sqre and lsst-dm, pattern ^[a-z]+-[0-9]{3,}$ */
  const technote = mockGitHubProjectTemplates[0];
  /** times-square: owner lsst, no pattern */
  const timesSquare = mockGitHubProjectTemplates[1];

  it('allows a listed owner’s repository whose name matches the pattern', () => {
    expect(() =>
      checkRepositoryAllowedByTemplate(
        technote,
        lookupDevGitHubRepository('lsst-dm/dmtn-999')
      )
    ).not.toThrow();
  });

  it('compares the owner and the pattern case-insensitively', () => {
    expect(() =>
      checkRepositoryAllowedByTemplate(
        technote,
        lookupDevGitHubRepository('LSST-SQRE/SQR-200')
      )
    ).not.toThrow();
  });

  it('allows any name when the template has no pattern', () => {
    expect(() =>
      checkRepositoryAllowedByTemplate(
        timesSquare,
        lookupDevGitHubRepository('lsst/Anything_Goes.here')
      )
    ).not.toThrow();
  });

  it('answers 422 repository_not_allowed for an owner the template does not list', () => {
    const error = caught(() =>
      checkRepositoryAllowedByTemplate(
        technote,
        lookupDevGitHubRepository('lsst/sqr-200')
      )
    );

    expect(error.status).toBe(422);
    expect(error.type).toBe('repository_not_allowed');
    expect(error.message).toBe(
      'Owner lsst of repository lsst/sqr-200 is not allowed by GitHub project template technote'
    );
    expect(error.loc).toEqual(['body', 'repository']);
  });

  it('answers 422 repository_not_allowed for an owner whose pinned id differs', () => {
    const error = caught(() =>
      checkRepositoryAllowedByTemplate(
        { ...technote, owners: [{ name: 'lsst-sqre', id: 1 }] },
        lookupDevGitHubRepository('lsst-sqre/sqr-200')
      )
    );

    expect(error.type).toBe('repository_not_allowed');
  });

  it('answers 422 repository_not_allowed for a name that only partly matches the pattern', () => {
    const error = caught(() =>
      checkRepositoryAllowedByTemplate(
        technote,
        lookupDevGitHubRepository('lsst-sqre/sqr-200-extra')
      )
    );

    expect(error.status).toBe(422);
    expect(error.type).toBe('repository_not_allowed');
    expect(error.message).toBe(
      'Name sqr-200-extra of repository lsst-sqre/sqr-200-extra does not match the repository pattern of GitHub project template technote'
    );
    expect(error.loc).toEqual(['body', 'repository']);
  });
});

describe('githubProjectsOverlap', () => {
  const base: GitHubProjectConstraints = {
    repository: 'lsst-sqre/sqr-120',
    workflow: null,
    environment: null,
    ref: null,
  };

  it('treats projects for different repositories as disjoint', () => {
    expect(
      githubProjectsOverlap(base, { ...base, repository: 'lsst-sqre/other' })
    ).toBe(false);
  });

  it('compares repositories case-insensitively', () => {
    expect(
      githubProjectsOverlap(base, {
        ...base,
        repository: 'LSST-SQRE/SQR-120',
      })
    ).toBe(true);
  });

  it('lets an unset constraint on either side overlap anything', () => {
    expect(
      githubProjectsOverlap(base, {
        ...base,
        workflow: '.github/workflows/ci.yaml',
        environment: 'production',
        ref: 'refs/heads/main',
      })
    ).toBe(true);
  });

  it('separates projects whose workflows differ', () => {
    expect(
      githubProjectsOverlap(
        { ...base, workflow: '.github/workflows/ci.yaml' },
        { ...base, workflow: '.github/workflows/docs.yaml' }
      )
    ).toBe(false);
  });

  it('matches a relative workflow with the same workflow spelled in full', () => {
    expect(
      githubProjectsOverlap(
        { ...base, workflow: '.github/workflows/ci.yaml' },
        {
          ...base,
          workflow: 'LSST-SQRE/sqr-120/.github/workflows/ci.yaml',
        }
      )
    ).toBe(true);
  });

  it('separates projects whose environments differ', () => {
    expect(
      githubProjectsOverlap(
        { ...base, environment: 'production' },
        { ...base, environment: 'staging' }
      )
    ).toBe(false);
  });

  it('separates projects whose refs differ', () => {
    expect(
      githubProjectsOverlap(
        { ...base, ref: 'refs/heads/main' },
        { ...base, ref: 'refs/heads/dev' }
      )
    ).toBe(false);
  });

  it('overlaps when one ref is a prefix of the other', () => {
    expect(
      githubProjectsOverlap(
        { ...base, ref: 'refs/tags/' },
        { ...base, ref: 'refs/tags/v1.0.0' }
      )
    ).toBe(true);
    expect(
      githubProjectsOverlap(
        { ...base, ref: 'refs/tags/v1.0.0' },
        { ...base, ref: 'refs/tags/' }
      )
    ).toBe(true);
  });

  it('does not treat an exact ref as a prefix', () => {
    expect(
      githubProjectsOverlap(
        { ...base, ref: 'refs/heads/main' },
        { ...base, ref: 'refs/heads/main-2' }
      )
    ).toBe(false);
  });
});

describe('parseDevGitHubProjectCreate', () => {
  it('takes max_lifetime as seconds or as an ISO 8601 duration', () => {
    for (const max_lifetime of [5400, 'PT1H30M', 'PT1.5H']) {
      const create = parseDevGitHubProjectCreate({
        repository: 'lsst-sqre/sqr-120',
        scopes: [],
        max_lifetime,
      });
      expect(create.max_lifetime).toBe(5400);
    }
  });

  it('answers 422 for a max_lifetime that is not a duration', () => {
    for (const max_lifetime of ['an hour', 'P', 'PT', '3600', true]) {
      const error = caught(() =>
        parseDevGitHubProjectCreate({
          repository: 'lsst-sqre/sqr-120',
          scopes: [],
          max_lifetime,
        })
      );
      expect(error.status).toBe(422);
      expect(error.loc).toEqual(['body', 'max_lifetime']);
    }
  });

  it('answers 422 at the offending field for a schema-invalid body', () => {
    const error = caught(() =>
      parseDevGitHubProjectCreate({
        repository: 'not a repository',
        scopes: [],
      })
    );

    expect(error.status).toBe(422);
    expect(error.loc).toEqual(['body', 'repository']);
  });

  it('answers 422 for a body that is not an object', () => {
    const error = caught(() => parseDevGitHubProjectCreate(null));

    expect(error.status).toBe(422);
    expect(error.loc?.[0]).toBe('body');
  });

  it('accepts both workflow forms Gafaelfawr accepts', () => {
    for (const workflow of [
      '.github/workflows/ci.yaml',
      'lsst-sqre/rubin-sphinx-technote-workflows/.github/workflows/ci.yaml',
    ]) {
      const create = parseDevGitHubProjectCreate({
        repository: 'lsst-sqre/sqr-120',
        scopes: [],
        workflow,
      });
      expect(create.workflow).toBe(workflow);
    }
  });

  it('answers 422 value_error for a workflow in neither form', () => {
    for (const workflow of [
      'ci.yaml',
      '.github/workflows/',
      '.github/workflows/nested/ci.yaml',
      '.github/workflows/ci.yaml@main',
      'not a repo/x/.github/workflows/ci.yaml',
    ]) {
      const error = caught(() =>
        parseDevGitHubProjectCreate({
          repository: 'lsst-sqre/sqr-120',
          scopes: [],
          workflow,
        })
      );
      expect(error.status).toBe(422);
      expect(error.type).toBe('value_error');
      expect(error.loc).toEqual(['body', 'workflow']);
    }
  });
});

describe('parseDevGitHubProjectUpdate', () => {
  it('keeps only the fields present, with null for cleared ones', () => {
    const update = parseDevGitHubProjectUpdate({
      description: null,
      username: null,
      ref: 'refs/heads/main',
    });

    expect(update).toEqual({
      description: null,
      username: null,
      ref: 'refs/heads/main',
    });
  });

  it('converts an ISO 8601 max_lifetime to seconds', () => {
    expect(parseDevGitHubProjectUpdate({ max_lifetime: 'PT2H' })).toEqual({
      max_lifetime: 7200,
    });
  });

  it.each(['repository', 'scopes', 'max_lifetime', 'enabled'])(
    'answers 422 for null %s, which may only be changed',
    (field) => {
      const error = caught(() =>
        parseDevGitHubProjectUpdate({ [field]: null })
      );

      expect(error.status).toBe(422);
      expect(error.type).toBe('value_error');
      expect(error.message).toBe(`Value error, ${field} may not be null`);
    }
  );
});

describe('parseDevGitHubProjectTemplateCreate', () => {
  const minimal = {
    name: 'docs',
    owners: ['lsst-sqre'],
    scopes: ['write:docverse'],
  };

  it('takes max_lifetime as seconds or as an ISO 8601 duration', () => {
    expect(
      parseDevGitHubProjectTemplateCreate({ ...minimal, max_lifetime: 1800 })
        .max_lifetime
    ).toBe(1800);
    expect(
      parseDevGitHubProjectTemplateCreate({ ...minimal, max_lifetime: 'PT2H' })
        .max_lifetime
    ).toBe(7200);
  });

  it('answers 422 at the offending field for a schema-invalid body', () => {
    const { owners: _owners, ...withoutOwners } = minimal;

    const error = caught(() =>
      parseDevGitHubProjectTemplateCreate(withoutOwners)
    );

    expect(error.status).toBe(422);
    expect(error.loc).toEqual(['body', 'owners']);
  });

  it('answers 422 at name for a name that is not a lowercase slug', () => {
    const error = caught(() =>
      parseDevGitHubProjectTemplateCreate({ ...minimal, name: 'Docs' })
    );

    expect(error.status).toBe(422);
    expect(error.loc).toEqual(['body', 'name']);
  });

  it('answers 422 value_error for owners repeated in another case', () => {
    const error = caught(() =>
      parseDevGitHubProjectTemplateCreate({
        ...minimal,
        owners: ['lsst-sqre', 'LSST-SQRE'],
      })
    );

    expect(error.status).toBe(422);
    expect(error.type).toBe('value_error');
    expect(error.message).toBe('Value error, Duplicate owner LSST-SQRE');
    expect(error.loc).toEqual(['body', 'owners']);
  });

  it('answers 422 value_error for a repository pattern that does not compile', () => {
    const error = caught(() =>
      parseDevGitHubProjectTemplateCreate({
        ...minimal,
        repository_pattern: '^sqr-(',
      })
    );

    expect(error.status).toBe(422);
    expect(error.type).toBe('value_error');
    expect(error.message).toMatch(
      /^Value error, repository_pattern is not a valid regular expression: /
    );
    expect(error.loc).toEqual(['body', 'repository_pattern']);
  });

  it('applies the project workflow rule', () => {
    const error = caught(() =>
      parseDevGitHubProjectTemplateCreate({ ...minimal, workflow: 'ci.yaml' })
    );

    expect(error.type).toBe('value_error');
    expect(error.loc).toEqual(['body', 'workflow']);
  });
});

describe('parseDevGitHubProjectTemplateUpdate', () => {
  it('keeps only the fields present, with null for cleared ones', () => {
    expect(
      parseDevGitHubProjectTemplateUpdate({
        description: null,
        repository_pattern: null,
        owners: ['lsst'],
      })
    ).toEqual({
      description: null,
      repository_pattern: null,
      owners: ['lsst'],
    });
  });

  it('ignores a name, which cannot be changed', () => {
    expect(parseDevGitHubProjectTemplateUpdate({ name: 'renamed' })).toEqual(
      {}
    );
  });

  it('converts an ISO 8601 max_lifetime to seconds', () => {
    expect(
      parseDevGitHubProjectTemplateUpdate({ max_lifetime: 'PT30M' })
    ).toEqual({ max_lifetime: 1800 });
  });

  it.each(['owners', 'scopes', 'max_lifetime', 'enabled'])(
    'answers 422 for null %s, which may only be changed',
    (field) => {
      const error = caught(() =>
        parseDevGitHubProjectTemplateUpdate({ [field]: null })
      );

      expect(error.status).toBe(422);
      expect(error.type).toBe('value_error');
      expect(error.message).toBe(`Value error, ${field} may not be null`);
    }
  );

  it('answers 422 for an empty owner list', () => {
    const error = caught(() =>
      parseDevGitHubProjectTemplateUpdate({ owners: [] })
    );

    expect(error.status).toBe(422);
    expect(error.loc).toEqual(['body', 'owners']);
  });

  it('applies the owner and pattern rules of a create', () => {
    expect(
      caught(() =>
        parseDevGitHubProjectTemplateUpdate({ owners: ['lsst', 'Lsst'] })
      ).loc
    ).toEqual(['body', 'owners']);
    expect(
      caught(() =>
        parseDevGitHubProjectTemplateUpdate({ repository_pattern: '[' })
      ).loc
    ).toEqual(['body', 'repository_pattern']);
  });
});

describe('parseDevGitHubProjectProvision', () => {
  it('keeps the repository and descriptive fields', () => {
    expect(
      parseDevGitHubProjectProvision({
        repository: 'lsst-sqre/sqr-200',
        description: 'A technote',
        requested_by: 'slack:U012345',
      })
    ).toEqual({
      repository: 'lsst-sqre/sqr-200',
      description: 'A technote',
      requested_by: 'slack:U012345',
    });
  });

  it('drops fields the template fixes', () => {
    expect(
      parseDevGitHubProjectProvision({
        repository: 'lsst-sqre/sqr-200',
        scopes: ['admin:token'],
        username: 'bot-gh-chosen',
      })
    ).toEqual({ repository: 'lsst-sqre/sqr-200' });
  });

  it('answers 422 at repository when it is missing or malformed', () => {
    expect(caught(() => parseDevGitHubProjectProvision({})).loc).toEqual([
      'body',
      'repository',
    ]);
    expect(
      caught(() => parseDevGitHubProjectProvision({ repository: 'sqr-200' }))
        .loc
    ).toEqual(['body', 'repository']);
  });
});
