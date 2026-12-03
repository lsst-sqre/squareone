/**
 * Tests for the GitHub Actions token exchange project and project template
 * schemas.
 */
import { describe, expect, it } from 'vitest';

import { mockGitHubProjects, mockGitHubProjectTemplates } from './mock-data';
import {
  GitHubOwnerSchema,
  GitHubProjectCreateSchema,
  GitHubProjectProvisionSchema,
  GitHubProjectSchema,
  GitHubProjectTemplateCreateSchema,
  GitHubProjectTemplateSchema,
  GitHubProjectTemplateUpdateSchema,
  GitHubProjectUpdateSchema,
} from './schemas';

/** A project as Gafaelfawr returns it, with every optional field set. */
const validProject = {
  id: 42,
  template: 'technote',
  description: 'Documentation builds for SQR-062',
  requested_by: 'slack:U024BE7LH',
  username: 'bot-gh-lsst-sqre-sqr-062',
  repository: 'lsst-sqre/sqr-062',
  repository_id: 123456,
  repository_owner_id: 654321,
  workflow: '.github/workflows/docs.yaml',
  environment: 'production',
  ref: 'refs/heads/main',
  scopes: ['write:docverse', 'exec:linkcheck'],
  max_lifetime: 'PT1H',
  uid: 100000,
  gid: 100000,
  groups: [{ name: 'g_docs', id: 100001 }],
  enabled: true,
  created: '2026-11-02T03:04:05Z',
  created_by: 'someadmin',
  modified: '2026-11-03T04:05:06+00:00',
  modified_by: 'otheradmin',
};

describe('GitHubProjectSchema', () => {
  it('parses a complete project', () => {
    const result = GitHubProjectSchema.parse(validProject);
    expect(result).toEqual(validProject);
  });

  it('parses a project carrying only the required fields', () => {
    const {
      template: _template,
      description: _description,
      requested_by: _requestedBy,
      workflow: _workflow,
      environment: _environment,
      ref: _ref,
      uid: _uid,
      gid: _gid,
      groups: _groups,
      ...required
    } = validProject;

    expect(GitHubProjectSchema.parse(required)).toEqual(required);
  });

  it('accepts null for every unset optional field', () => {
    const result = GitHubProjectSchema.parse({
      ...validProject,
      template: null,
      description: null,
      requested_by: null,
      workflow: null,
      environment: null,
      ref: null,
      uid: null,
      gid: null,
      groups: null,
    });

    expect(result.template).toBeNull();
    expect(result.workflow).toBeNull();
  });

  it('accepts an empty scope list', () => {
    expect(
      GitHubProjectSchema.parse({ ...validProject, scopes: [] }).scopes
    ).toEqual([]);
  });

  it('keeps max_lifetime as the ISO 8601 duration Gafaelfawr sends', () => {
    for (const duration of ['PT15M', 'PT1H30M', 'P1DT1H', 'PT3600S']) {
      expect(
        GitHubProjectSchema.parse({ ...validProject, max_lifetime: duration })
          .max_lifetime
      ).toBe(duration);
    }
  });

  it('rejects a max_lifetime that is not an ISO 8601 duration', () => {
    expect(() =>
      GitHubProjectSchema.parse({ ...validProject, max_lifetime: 3600 })
    ).toThrow();
    expect(() =>
      GitHubProjectSchema.parse({ ...validProject, max_lifetime: '1 hour' })
    ).toThrow();
  });

  it('rejects a project without its pinned GitHub ids', () => {
    const { repository_id: _id, ...withoutId } = validProject;
    expect(() => GitHubProjectSchema.parse(withoutId)).toThrow();
  });

  it('rejects timestamps that are not ISO 8601 date-times', () => {
    expect(() =>
      GitHubProjectSchema.parse({ ...validProject, created: 1762052645 })
    ).toThrow();
  });

  it('accepts every mock project', () => {
    expect(mockGitHubProjects.length).toBeGreaterThan(0);
    for (const project of mockGitHubProjects) {
      expect(() => GitHubProjectSchema.parse(project)).not.toThrow();
    }
  });
});

describe('GitHubProjectCreateSchema', () => {
  it('accepts a body with only a repository and scopes', () => {
    const body = { repository: 'lsst-sqre/sqr-120', scopes: [] };
    expect(GitHubProjectCreateSchema.parse(body)).toEqual(body);
  });

  it('requires a repository and scopes', () => {
    expect(() => GitHubProjectCreateSchema.parse({ scopes: [] })).toThrow();
    expect(() =>
      GitHubProjectCreateSchema.parse({ repository: 'lsst-sqre/sqr-120' })
    ).toThrow();
  });

  it('takes max_lifetime as a number of seconds', () => {
    const base = { repository: 'lsst-sqre/sqr-120', scopes: [] };

    expect(
      GitHubProjectCreateSchema.parse({ ...base, max_lifetime: 3600 })
        .max_lifetime
    ).toBe(3600);
    expect(() =>
      GitHubProjectCreateSchema.parse({ ...base, max_lifetime: 'PT1H' })
    ).toThrow();
    expect(() =>
      GitHubProjectCreateSchema.parse({ ...base, max_lifetime: 0 })
    ).toThrow();
  });

  it('rejects a repository that is not owner/name', () => {
    for (const repository of ['sqr-120', 'lsst-sqre/', '-bad/sqr-120']) {
      expect(() =>
        GitHubProjectCreateSchema.parse({ repository, scopes: [] })
      ).toThrow();
    }
  });

  it('rejects a bot username without the bot-gh- prefix', () => {
    expect(() =>
      GitHubProjectCreateSchema.parse({
        repository: 'lsst-sqre/sqr-120',
        scopes: [],
        username: 'bot-lsst-sqre-sqr-120',
      })
    ).toThrow();
  });

  it('rejects a ref that does not start with refs/', () => {
    expect(() =>
      GitHubProjectCreateSchema.parse({
        repository: 'lsst-sqre/sqr-120',
        scopes: [],
        ref: 'heads/main',
      })
    ).toThrow();
  });
});

describe('GitHubProjectUpdateSchema', () => {
  it('accepts an empty patch', () => {
    expect(GitHubProjectUpdateSchema.parse({})).toEqual({});
  });

  it('accepts null to clear optional fields and re-derive the username', () => {
    const patch = {
      workflow: null,
      environment: null,
      ref: null,
      description: null,
      username: null,
    };
    expect(GitHubProjectUpdateSchema.parse(patch)).toEqual(patch);
  });

  it('takes a partial change of a required field', () => {
    expect(
      GitHubProjectUpdateSchema.parse({ scopes: ['exec:linkcheck'] })
    ).toEqual({ scopes: ['exec:linkcheck'] });
    expect(GitHubProjectUpdateSchema.parse({ enabled: false })).toEqual({
      enabled: false,
    });
  });

  it('takes max_lifetime as a number of seconds', () => {
    expect(GitHubProjectUpdateSchema.parse({ max_lifetime: 900 })).toEqual({
      max_lifetime: 900,
    });
    expect(() =>
      GitHubProjectUpdateSchema.parse({ max_lifetime: 'PT15M' })
    ).toThrow();
  });
});

/** A template as Gafaelfawr returns it, with every optional field set. */
const validTemplate = {
  name: 'technote',
  description: 'Documentation builds for technotes created by Templatebot',
  owners: [
    { name: 'lsst-sqre', id: 654321 },
    { name: 'lsst-dm', id: 123456 },
  ],
  repository_pattern: '^[a-z]+-[0-9]{3,}$',
  workflow:
    'lsst-sqre/rubin-sphinx-technote-workflows/.github/workflows/ci.yaml',
  environment: 'production',
  ref: 'refs/heads/main',
  scopes: ['write:docverse', 'exec:linkcheck'],
  max_lifetime: 'PT1H',
  uid: 100000,
  gid: 100000,
  groups: [{ name: 'g_docs', id: 100001 }],
  enabled: true,
  created: '2026-11-02T03:04:05Z',
  created_by: 'someadmin',
  modified: '2026-11-03T04:05:06+00:00',
  modified_by: 'otheradmin',
};

describe('GitHubOwnerSchema', () => {
  it('parses an owner with its pinned numeric id', () => {
    const owner = { name: 'lsst-sqre', id: 654321 };
    expect(GitHubOwnerSchema.parse(owner)).toEqual(owner);
  });

  it('rejects an owner without its id', () => {
    expect(() => GitHubOwnerSchema.parse({ name: 'lsst-sqre' })).toThrow();
  });
});

describe('GitHubProjectTemplateSchema', () => {
  it('parses a complete template', () => {
    expect(GitHubProjectTemplateSchema.parse(validTemplate)).toEqual(
      validTemplate
    );
  });

  it('parses a template carrying only the required fields', () => {
    const {
      description: _description,
      repository_pattern: _pattern,
      workflow: _workflow,
      environment: _environment,
      ref: _ref,
      uid: _uid,
      gid: _gid,
      groups: _groups,
      ...required
    } = validTemplate;

    expect(GitHubProjectTemplateSchema.parse(required)).toEqual(required);
  });

  it('accepts null for every unset optional field', () => {
    const result = GitHubProjectTemplateSchema.parse({
      ...validTemplate,
      description: null,
      repository_pattern: null,
      workflow: null,
      environment: null,
      ref: null,
      uid: null,
      gid: null,
      groups: null,
    });

    expect(result.repository_pattern).toBeNull();
    expect(result.workflow).toBeNull();
  });

  it('rejects owners given as bare names, the request form', () => {
    expect(() =>
      GitHubProjectTemplateSchema.parse({
        ...validTemplate,
        owners: ['lsst-sqre'],
      })
    ).toThrow();
  });

  it('rejects a template without owners', () => {
    expect(() =>
      GitHubProjectTemplateSchema.parse({ ...validTemplate, owners: [] })
    ).toThrow();
  });

  it('keeps max_lifetime as the ISO 8601 duration Gafaelfawr sends', () => {
    expect(
      GitHubProjectTemplateSchema.parse({
        ...validTemplate,
        max_lifetime: 'PT30M',
      }).max_lifetime
    ).toBe('PT30M');
    expect(() =>
      GitHubProjectTemplateSchema.parse({
        ...validTemplate,
        max_lifetime: 1800,
      })
    ).toThrow();
  });

  it('rejects timestamps that are not ISO 8601 date-times', () => {
    expect(() =>
      GitHubProjectTemplateSchema.parse({
        ...validTemplate,
        modified: 1762052645,
      })
    ).toThrow();
  });

  it('accepts every mock template', () => {
    expect(mockGitHubProjectTemplates.length).toBeGreaterThan(0);
    for (const template of mockGitHubProjectTemplates) {
      expect(() => GitHubProjectTemplateSchema.parse(template)).not.toThrow();
    }
  });

  it('has a mock template for every mock project provisioned from one', () => {
    const names = new Set(
      mockGitHubProjectTemplates.map((template) => template.name)
    );
    for (const project of mockGitHubProjects) {
      if (project.template) {
        expect(names).toContain(project.template);
      }
    }
  });
});

describe('GitHubProjectTemplateCreateSchema', () => {
  const minimal = { name: 'technote', owners: ['lsst-sqre'], scopes: [] };

  it('accepts a body with only a name, owners and scopes', () => {
    expect(GitHubProjectTemplateCreateSchema.parse(minimal)).toEqual(minimal);
  });

  it('requires a name, owners and scopes', () => {
    const { name: _name, ...noName } = minimal;
    const { owners: _owners, ...noOwners } = minimal;
    const { scopes: _scopes, ...noScopes } = minimal;

    expect(() => GitHubProjectTemplateCreateSchema.parse(noName)).toThrow();
    expect(() => GitHubProjectTemplateCreateSchema.parse(noOwners)).toThrow();
    expect(() => GitHubProjectTemplateCreateSchema.parse(noScopes)).toThrow();
  });

  it('takes owners as bare names, at least one', () => {
    expect(() =>
      GitHubProjectTemplateCreateSchema.parse({ ...minimal, owners: [] })
    ).toThrow();
    expect(() =>
      GitHubProjectTemplateCreateSchema.parse({
        ...minimal,
        owners: [{ name: 'lsst-sqre', id: 654321 }],
      })
    ).toThrow();
  });

  it('rejects an owner that is not a GitHub account name', () => {
    for (const owner of ['-lsst', 'lsst--sqre', 'lsst/sqre', 'a'.repeat(40)]) {
      expect(() =>
        GitHubProjectTemplateCreateSchema.parse({ ...minimal, owners: [owner] })
      ).toThrow();
    }
  });

  it('rejects a name that is not a lowercase slug', () => {
    for (const name of ['Technote', 'tech_note', '-technote', 'a'.repeat(65)]) {
      expect(() =>
        GitHubProjectTemplateCreateSchema.parse({ ...minimal, name })
      ).toThrow();
    }
  });

  it('takes max_lifetime as a number of seconds', () => {
    expect(
      GitHubProjectTemplateCreateSchema.parse({
        ...minimal,
        max_lifetime: 3600,
      }).max_lifetime
    ).toBe(3600);
    expect(() =>
      GitHubProjectTemplateCreateSchema.parse({
        ...minimal,
        max_lifetime: 'PT1H',
      })
    ).toThrow();
  });

  it('rejects a ref that does not start with refs/', () => {
    expect(() =>
      GitHubProjectTemplateCreateSchema.parse({ ...minimal, ref: 'main' })
    ).toThrow();
  });
});

describe('GitHubProjectTemplateUpdateSchema', () => {
  it('accepts an empty patch', () => {
    expect(GitHubProjectTemplateUpdateSchema.parse({})).toEqual({});
  });

  it('has no name field, since a template name is immutable', () => {
    expect(Object.keys(GitHubProjectTemplateUpdateSchema.shape)).not.toContain(
      'name'
    );
  });

  it('accepts null to clear optional fields', () => {
    const patch = {
      description: null,
      repository_pattern: null,
      workflow: null,
      environment: null,
      ref: null,
      uid: null,
      gid: null,
      groups: null,
    };
    expect(GitHubProjectTemplateUpdateSchema.parse(patch)).toEqual(patch);
  });

  it('takes a partial change of owners, scopes or enabled', () => {
    expect(
      GitHubProjectTemplateUpdateSchema.parse({ owners: ['lsst-dm'] })
    ).toEqual({ owners: ['lsst-dm'] });
    expect(GitHubProjectTemplateUpdateSchema.parse({ scopes: [] })).toEqual({
      scopes: [],
    });
    expect(GitHubProjectTemplateUpdateSchema.parse({ enabled: false })).toEqual(
      { enabled: false }
    );
  });

  it('still rejects an empty owner list', () => {
    expect(() =>
      GitHubProjectTemplateUpdateSchema.parse({ owners: [] })
    ).toThrow();
  });

  it('takes max_lifetime as a number of seconds', () => {
    expect(
      GitHubProjectTemplateUpdateSchema.parse({ max_lifetime: 900 })
    ).toEqual({ max_lifetime: 900 });
    expect(() =>
      GitHubProjectTemplateUpdateSchema.parse({ max_lifetime: 'PT15M' })
    ).toThrow();
  });
});

describe('GitHubProjectProvisionSchema', () => {
  it('accepts a body with only a repository', () => {
    const body = { repository: 'lsst-sqre/sqr-120' };
    expect(GitHubProjectProvisionSchema.parse(body)).toEqual(body);
  });

  it('accepts the descriptive fields', () => {
    const body = {
      repository: 'lsst-sqre/sqr-120',
      description: 'Documentation builds for SQR-120',
      requested_by: 'slack:U024BE7LH',
    };
    expect(GitHubProjectProvisionSchema.parse(body)).toEqual(body);
  });

  it('rejects a repository that is not owner/name', () => {
    expect(() =>
      GitHubProjectProvisionSchema.parse({ repository: 'sqr-120' })
    ).toThrow();
  });

  it('only carries the fields a provisioner may choose', () => {
    expect(Object.keys(GitHubProjectProvisionSchema.shape).sort()).toEqual([
      'description',
      'repository',
      'requested_by',
    ]);
  });
});
