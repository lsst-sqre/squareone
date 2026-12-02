/**
 * Tests for the GitHub Actions token exchange project schemas.
 */
import { describe, expect, it } from 'vitest';

import { mockGitHubProjects } from './mock-data';
import {
  GitHubProjectCreateSchema,
  GitHubProjectSchema,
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
