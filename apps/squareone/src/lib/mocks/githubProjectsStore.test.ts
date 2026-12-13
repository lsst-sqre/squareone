import {
  GitHubProjectSchema,
  mockGitHubProjects,
} from '@lsst-sqre/gafaelfawr-client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  DEV_UNKNOWN_GITHUB_REPOSITORY,
  DevGitHubApiError,
  type DevGitHubProjectCreate,
} from './githubProjectRules';
import {
  addDevGitHubProject,
  deleteDevGitHubProject,
  getDevGitHubProjectById,
  getDevGitHubProjects,
  resetDevGitHubProjects,
  updateDevGitHubProject,
} from './githubProjectsStore';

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

const newProject: DevGitHubProjectCreate = {
  repository: 'lsst-sqre/sqr-200',
  scopes: ['write:docverse'],
};

/** The seeded Phalanx project: hand-registered, with ref and identity. */
const PHALANX_ID = 3;
/** The seeded disabled project. */
const DISABLED_ID = 4;

beforeEach(() => {
  resetDevGitHubProjects();
});

afterEach(() => {
  resetDevGitHubProjects();
});

describe('getDevGitHubProjects', () => {
  it('is seeded with the shared mock projects', () => {
    const ids = getDevGitHubProjects().map((project) => project.id);
    for (const project of mockGitHubProjects) {
      expect(ids).toContain(project.id);
    }
  });

  it('seeds several technote projects, a disabled one and one with an environment', () => {
    const projects = getDevGitHubProjects();

    expect(
      projects.filter((project) => project.template === 'technote').length
    ).toBeGreaterThanOrEqual(3);
    expect(projects.some((project) => !project.enabled)).toBe(true);
    expect(projects.some((project) => project.environment)).toBe(true);
    expect(projects.some((project) => !project.template)).toBe(true);
  });

  it('returns records that satisfy the API schema, ordered by id', () => {
    const projects = getDevGitHubProjects();
    for (const project of projects) {
      expect(() => GitHubProjectSchema.parse(project)).not.toThrow();
    }
    const ids = projects.map((project) => project.id);
    expect(ids).toEqual([...ids].sort((a, b) => a - b));
  });

  it('filters by repository, case-insensitively and exactly', () => {
    const projects = getDevGitHubProjects({ repository: 'LSST-SQRE/SQR-120' });

    expect(projects.map((project) => project.repository)).toEqual([
      'lsst-sqre/sqr-120',
    ]);
    expect(getDevGitHubProjects({ repository: 'lsst-sqre/sqr' })).toEqual([]);
  });

  it('filters by username exactly', () => {
    const projects = getDevGitHubProjects({
      username: 'bot-gh-lsst-sqre-phalanx',
    });

    expect(projects.map((project) => project.id)).toEqual([PHALANX_ID]);
  });

  it('filters by template', () => {
    const projects = getDevGitHubProjects({ template: 'technote' });

    expect(projects.length).toBeGreaterThanOrEqual(3);
    for (const project of projects) {
      expect(project.template).toBe('technote');
    }
  });

  it('filters by requested_by', () => {
    const projects = getDevGitHubProjects({ requestedBy: 'slack:U024BE7LH' });

    expect(projects.map((project) => project.id)).toEqual([1]);
  });

  it('applies every filter given', () => {
    expect(
      getDevGitHubProjects({
        template: 'technote',
        requestedBy: 'gafaelfawr:rubin',
      })
    ).toEqual([]);
  });

  it('does not write through to the shared fixtures', () => {
    addDevGitHubProject(newProject, 'vera');
    updateDevGitHubProject(1, { description: 'Changed' }, 'vera');

    expect(mockGitHubProjects).toHaveLength(5);
    expect(mockGitHubProjects[0].description).toBe(
      'Documentation builds for SQR-062'
    );
  });
});

describe('getDevGitHubProjectById', () => {
  it('finds a seeded project', () => {
    expect(getDevGitHubProjectById(PHALANX_ID)?.repository).toBe(
      'lsst-sqre/phalanx'
    );
  });

  it('returns undefined for an unknown id', () => {
    expect(getDevGitHubProjectById(9999)).toBeUndefined();
  });
});

describe('addDevGitHubProject', () => {
  it('derives the username, pins ids and attributes the project', () => {
    const project = addDevGitHubProject(newProject, 'vera');

    expect(() => GitHubProjectSchema.parse(project)).not.toThrow();
    expect(project.username).toBe('bot-gh-lsst-sqre-sqr-200');
    expect(project.repository_owner_id).toBe(
      mockGitHubProjects[0].repository_owner_id
    );
    expect(project.created_by).toBe('vera');
    expect(project.modified_by).toBe('vera');
    expect(project.modified).toBe(project.created);
    expect(project.enabled).toBe(true);
    expect(project.template).toBeNull();
    expect(getDevGitHubProjectById(project.id)).toEqual(project);
  });

  it('pins the same repository ids for the same repository every time', () => {
    const first = addDevGitHubProject(
      { ...newProject, workflow: '.github/workflows/ci.yaml' },
      'vera'
    );
    const second = addDevGitHubProject(
      { ...newProject, workflow: '.github/workflows/docs.yaml' },
      'vera'
    );

    expect(second.repository_id).toBe(first.repository_id);
    expect(second.id).not.toBe(first.id);
  });

  it('assigns ids above every existing project and never reuses one', () => {
    const maxSeeded = Math.max(
      ...getDevGitHubProjects().map((project) => project.id)
    );

    const first = addDevGitHubProject(newProject, 'vera');
    deleteDevGitHubProject(first.id);
    const second = addDevGitHubProject(newProject, 'vera');

    expect(first.id).toBe(maxSeeded + 1);
    expect(second.id).toBe(maxSeeded + 2);
  });

  it('keeps an explicit username', () => {
    const project = addDevGitHubProject(
      { ...newProject, username: 'bot-gh-docs' },
      'vera'
    );

    expect(project.username).toBe('bot-gh-docs');
  });

  it('defaults max_lifetime to one hour and reports it as ISO 8601', () => {
    expect(addDevGitHubProject(newProject, 'vera').max_lifetime).toBe('PT1H');
  });

  it('stores a max_lifetime in seconds as ISO 8601', () => {
    const project = addDevGitHubProject(
      { ...newProject, max_lifetime: 1800 },
      'vera'
    );

    expect(project.max_lifetime).toBe('PT30M');
  });

  it('sorts the scopes and fills unset optional fields with null', () => {
    const project = addDevGitHubProject(
      { ...newProject, scopes: ['write:docverse', 'exec:linkcheck'] },
      'vera'
    );

    expect(project.scopes).toEqual(['exec:linkcheck', 'write:docverse']);
    expect(project.description).toBeNull();
    expect(project.requested_by).toBeNull();
    expect(project.workflow).toBeNull();
    expect(project.environment).toBeNull();
    expect(project.ref).toBeNull();
    expect(project.uid).toBeNull();
    expect(project.gid).toBeNull();
    expect(project.groups).toBeNull();
  });

  it('records the template it was provisioned from', () => {
    const project = addDevGitHubProject(newProject, 'vera', {
      template: 'technote',
    });

    expect(project.template).toBe('technote');
  });

  it('answers 422 invalid_scopes for an admin: scope and stores nothing', () => {
    const before = getDevGitHubProjects().length;

    const error = caught(() =>
      addDevGitHubProject({ ...newProject, scopes: ['admin:token'] }, 'vera')
    );

    expect(error.type).toBe('invalid_scopes');
    expect(getDevGitHubProjects()).toHaveLength(before);
  });

  it('answers 422 invalid_max_lifetime above six hours', () => {
    const error = caught(() =>
      addDevGitHubProject(
        { ...newProject, max_lifetime: 6 * 3600 + 60 },
        'vera'
      )
    );

    expect(error.type).toBe('invalid_max_lifetime');
  });

  it('answers 422 unknown_repository for the sentinel repository', () => {
    const error = caught(() =>
      addDevGitHubProject(
        { ...newProject, repository: DEV_UNKNOWN_GITHUB_REPOSITORY },
        'vera'
      )
    );

    expect(error.status).toBe(422);
    expect(error.type).toBe('unknown_repository');
  });

  it('answers 409 duplicate_username when another repository has the derived name', () => {
    addDevGitHubProject(
      { repository: 'lsst-sqre/sqr.200', scopes: [], username: null },
      'vera'
    );

    const error = caught(() => addDevGitHubProject(newProject, 'vera'));

    expect(error.status).toBe(409);
    expect(error.type).toBe('duplicate_username');
    expect(error.loc).toEqual(['body', 'username']);
    expect(error.message).toContain('lsst-sqre/sqr.200');
  });

  it('shares a derived username with another project for the same repository', () => {
    const first = addDevGitHubProject(
      { ...newProject, ref: 'refs/heads/main' },
      'vera'
    );

    const second = addDevGitHubProject(
      { ...newProject, ref: 'refs/heads/dev' },
      'vera'
    );

    expect(second.username).toBe(first.username);
  });

  it('answers 409 github_project_overlap when an enabled project overlaps', () => {
    const error = caught(() =>
      addDevGitHubProject(
        {
          repository: 'LSST-SQRE/phalanx',
          scopes: [],
          ref: 'refs/heads/main',
        },
        'vera'
      )
    );

    expect(error.status).toBe(409);
    expect(error.type).toBe('github_project_overlap');
    expect(error.loc).toEqual(['body', 'repository']);
    expect(error.message).toBe(
      `Constraints overlap GitHub project ${PHALANX_ID} for lsst-sqre/phalanx`
    );
  });

  it('allows a project that differs from the existing one in a constraint', () => {
    const project = addDevGitHubProject(
      { repository: 'lsst-sqre/phalanx', scopes: [], ref: 'refs/heads/dev' },
      'vera'
    );

    expect(project.repository).toBe('lsst-sqre/phalanx');
  });

  it('ignores a disabled project when checking overlap', () => {
    const disabled = getDevGitHubProjectById(DISABLED_ID);

    const project = addDevGitHubProject(
      { repository: disabled?.repository ?? '', scopes: [] },
      'vera'
    );

    expect(project.enabled).toBe(true);
  });

  it('lets a disabled project overlap an enabled one', () => {
    const project = addDevGitHubProject(
      { repository: 'lsst-sqre/phalanx', scopes: [], enabled: false },
      'vera'
    );

    expect(project.enabled).toBe(false);
  });
});

describe('updateDevGitHubProject', () => {
  it('changes only the fields present and attributes the change', () => {
    const before = getDevGitHubProjectById(PHALANX_ID);

    const updated = updateDevGitHubProject(
      PHALANX_ID,
      { description: 'Weekly link checks' },
      'rubin'
    );

    expect(updated?.description).toBe('Weekly link checks');
    expect(updated?.modified_by).toBe('rubin');
    expect(updated?.ref).toBe(before?.ref);
    expect(updated?.scopes).toEqual(before?.scopes);
    expect(updated?.created).toBe(before?.created);
    expect(getDevGitHubProjectById(PHALANX_ID)).toEqual(updated);
  });

  it('clears an optional field set to null', () => {
    const updated = updateDevGitHubProject(
      PHALANX_ID,
      { ref: null, groups: null, uid: null },
      'vera'
    );

    expect(updated?.ref).toBeNull();
    expect(updated?.groups).toBeNull();
    expect(updated?.uid).toBeNull();
    expect(updated?.gid).toBe(4200001);
  });

  it('stores a new max_lifetime as ISO 8601', () => {
    const updated = updateDevGitHubProject(
      PHALANX_ID,
      { max_lifetime: 7200 },
      'vera'
    );

    expect(updated?.max_lifetime).toBe('PT2H');
  });

  it('derives the username again when it is set to null', () => {
    const custom = addDevGitHubProject(
      { ...newProject, username: 'bot-gh-docs' },
      'vera'
    );

    const updated = updateDevGitHubProject(
      custom.id,
      { username: null },
      'vera'
    );

    expect(updated?.username).toBe('bot-gh-lsst-sqre-sqr-200');
  });

  it('derives the username from the new repository when both change', () => {
    const updated = updateDevGitHubProject(
      PHALANX_ID,
      { repository: 'lsst-sqre/phalanx-docs', username: null },
      'vera'
    );

    expect(updated?.repository).toBe('lsst-sqre/phalanx-docs');
    expect(updated?.username).toBe('bot-gh-lsst-sqre-phalanx-docs');
  });

  it('keeps the username and pins new ids when only the repository changes', () => {
    const before = getDevGitHubProjectById(PHALANX_ID);

    const updated = updateDevGitHubProject(
      PHALANX_ID,
      { repository: 'lsst-sqre/phalanx-docs' },
      'vera'
    );

    expect(updated?.username).toBe(before?.username);
    expect(updated?.repository_id).not.toBe(before?.repository_id);
  });

  it('answers 409 duplicate_username when the re-derived name is taken', () => {
    const custom = addDevGitHubProject(
      { repository: 'lsst-sqre/sqr.062', scopes: [], username: 'bot-gh-x' },
      'vera'
    );

    const error = caught(() =>
      updateDevGitHubProject(custom.id, { username: null }, 'vera')
    );

    expect(error.type).toBe('duplicate_username');
  });

  it('refuses to enable a project into an overlap', () => {
    const disabled = addDevGitHubProject(
      { repository: 'lsst-sqre/phalanx', scopes: [], enabled: false },
      'vera'
    );

    const error = caught(() =>
      updateDevGitHubProject(disabled.id, { enabled: true }, 'vera')
    );

    expect(error.status).toBe(409);
    expect(error.type).toBe('github_project_overlap');
    expect(getDevGitHubProjectById(disabled.id)?.enabled).toBe(false);
  });

  it('refuses a constraint change that creates an overlap', () => {
    const other = addDevGitHubProject(
      { repository: 'lsst-sqre/phalanx', scopes: [], ref: 'refs/heads/dev' },
      'vera'
    );

    const error = caught(() =>
      updateDevGitHubProject(other.id, { ref: 'refs/heads/' }, 'vera')
    );

    expect(error.type).toBe('github_project_overlap');
  });

  it('disables a project without an overlap check', () => {
    const updated = updateDevGitHubProject(
      PHALANX_ID,
      { enabled: false },
      'vera'
    );

    expect(updated?.enabled).toBe(false);
  });

  it('validates scopes and lifetime before looking the project up', () => {
    expect(
      caught(() =>
        updateDevGitHubProject(9999, { scopes: ['user:token'] }, 'vera')
      ).type
    ).toBe('invalid_scopes');
    expect(
      caught(() => updateDevGitHubProject(9999, { max_lifetime: 60 }, 'vera'))
        .type
    ).toBe('invalid_max_lifetime');
  });

  it('answers 422 unknown_repository for the sentinel repository', () => {
    const error = caught(() =>
      updateDevGitHubProject(
        PHALANX_ID,
        { repository: DEV_UNKNOWN_GITHUB_REPOSITORY },
        'vera'
      )
    );

    expect(error.type).toBe('unknown_repository');
  });

  it('returns undefined for an unknown id', () => {
    expect(
      updateDevGitHubProject(9999, { description: 'x' }, 'vera')
    ).toBeUndefined();
  });

  it('leaves the modification time and actor alone when nothing changes', () => {
    const before = getDevGitHubProjectById(PHALANX_ID);

    const updated = updateDevGitHubProject(
      PHALANX_ID,
      {
        description: before?.description,
        scopes: [...(before?.scopes ?? [])].reverse(),
        max_lifetime: 1800,
      },
      'someone-else'
    );

    expect(updated).toEqual(before);
  });
});

describe('deleteDevGitHubProject', () => {
  it('removes the project', () => {
    expect(deleteDevGitHubProject(PHALANX_ID)).toBe(true);
    expect(getDevGitHubProjectById(PHALANX_ID)).toBeUndefined();
  });

  it('returns false for an unknown id', () => {
    expect(deleteDevGitHubProject(9999)).toBe(false);
  });
});

describe('resetDevGitHubProjects', () => {
  it('restores the seeded projects and the id sequence', () => {
    const seeded = getDevGitHubProjects();
    const first = addDevGitHubProject(newProject, 'vera');
    deleteDevGitHubProject(PHALANX_ID);

    resetDevGitHubProjects();

    expect(getDevGitHubProjects()).toEqual(seeded);
    expect(addDevGitHubProject(newProject, 'vera').id).toBe(first.id);
  });
});
