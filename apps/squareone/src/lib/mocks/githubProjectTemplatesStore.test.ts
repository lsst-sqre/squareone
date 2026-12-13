import {
  GitHubProjectSchema,
  GitHubProjectTemplateSchema,
  mockGitHubProjectTemplates,
} from '@lsst-sqre/gafaelfawr-client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  DEV_UNKNOWN_GITHUB_OWNER,
  DEV_UNKNOWN_GITHUB_REPOSITORY,
  DevGitHubApiError,
  type DevGitHubProjectTemplateCreate,
} from './githubProjectRules';
import {
  getDevGitHubProjectById,
  getDevGitHubProjects,
  resetDevGitHubProjects,
  updateDevGitHubProject,
} from './githubProjectsStore';
import {
  addDevGitHubProjectTemplate,
  deleteDevGitHubProjectTemplate,
  getDevGitHubProjectTemplate,
  getDevGitHubProjectTemplates,
  provisionDevGitHubProject,
  resetDevGitHubProjectTemplates,
  updateDevGitHubProjectTemplate,
} from './githubProjectTemplatesStore';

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

const newTemplate: DevGitHubProjectTemplateCreate = {
  name: 'docs',
  owners: ['lsst-sqre'],
  scopes: ['write:docverse'],
};

/** The seeded enabled template that projects were provisioned from. */
const TECHNOTE = 'technote';
/** The seeded enabled template with no projects. */
const TIMES_SQUARE = 'times-square';
/** The seeded disabled template with no projects. */
const LEGACY_DOCS = 'legacy-docs';

beforeEach(() => {
  resetDevGitHubProjects();
  resetDevGitHubProjectTemplates();
});

afterEach(() => {
  resetDevGitHubProjects();
  resetDevGitHubProjectTemplates();
});

describe('getDevGitHubProjectTemplates', () => {
  it('is seeded with the shared mock templates, ordered by name', () => {
    const names = getDevGitHubProjectTemplates().map(
      (template) => template.name
    );

    expect(names).toEqual(
      mockGitHubProjectTemplates.map((template) => template.name).sort()
    );
  });

  it('seeds an enabled technote template and a disabled one with no projects', () => {
    expect(getDevGitHubProjectTemplate(TECHNOTE)?.enabled).toBe(true);
    expect(getDevGitHubProjectTemplate(LEGACY_DOCS)?.enabled).toBe(false);
    expect(getDevGitHubProjects({ template: LEGACY_DOCS })).toEqual([]);
  });

  it('returns records that satisfy the API schema, with scopes sorted', () => {
    for (const template of getDevGitHubProjectTemplates()) {
      expect(() => GitHubProjectTemplateSchema.parse(template)).not.toThrow();
      expect(template.scopes).toEqual([...template.scopes].sort());
    }
  });

  it('returns undefined for an unknown name', () => {
    expect(getDevGitHubProjectTemplate('no-such-template')).toBeUndefined();
  });
});

describe('addDevGitHubProjectTemplate', () => {
  it('stores a template with pinned owners, defaults and audit fields', () => {
    const template = addDevGitHubProjectTemplate(
      { ...newTemplate, owners: ['LSST-SQRE', 'example-org'] },
      'vera'
    );

    expect(template.name).toBe('docs');
    expect(template.owners[0]).toEqual({ name: 'lsst-sqre', id: 21232254 });
    expect(template.owners[1].name).toBe('example-org');
    expect(Number.isInteger(template.owners[1].id)).toBe(true);
    expect(template.max_lifetime).toBe('PT1H');
    expect(template.enabled).toBe(true);
    expect(template.created_by).toBe('vera');
    expect(template.modified_by).toBe('vera');
    expect(template.modified).toBe(template.created);
    expect(() => GitHubProjectTemplateSchema.parse(template)).not.toThrow();
    expect(getDevGitHubProjectTemplate('docs')).toEqual(template);
  });

  it('answers 409 duplicate_template for a name already in use', () => {
    const error = caught(() =>
      addDevGitHubProjectTemplate({ ...newTemplate, name: TECHNOTE }, 'vera')
    );

    expect(error.status).toBe(409);
    expect(error.type).toBe('duplicate_template');
    expect(error.message).toBe(
      'GitHub project template technote already exists'
    );
    expect(error.loc).toEqual(['body', 'name']);
  });

  it('answers 422 unknown_owner for the sentinel owner and stores nothing', () => {
    const error = caught(() =>
      addDevGitHubProjectTemplate(
        { ...newTemplate, owners: ['lsst-sqre', DEV_UNKNOWN_GITHUB_OWNER] },
        'vera'
      )
    );

    expect(error.status).toBe(422);
    expect(error.type).toBe('unknown_owner');
    expect(getDevGitHubProjectTemplate('docs')).toBeUndefined();
  });

  it('applies the project scope and lifetime rules', () => {
    expect(
      caught(() =>
        addDevGitHubProjectTemplate(
          { ...newTemplate, scopes: ['admin:token'] },
          'vera'
        )
      ).type
    ).toBe('invalid_scopes');
    expect(
      caught(() =>
        addDevGitHubProjectTemplate(
          { ...newTemplate, max_lifetime: 7 * 3600 },
          'vera'
        )
      ).type
    ).toBe('invalid_max_lifetime');
  });
});

describe('updateDevGitHubProjectTemplate', () => {
  it('changes only the fields present and clears those set to null', () => {
    const before = getDevGitHubProjectTemplate(TECHNOTE);

    const template = updateDevGitHubProjectTemplate(
      TECHNOTE,
      { description: 'Technote builds', repository_pattern: null },
      'rubin'
    );

    expect(template.description).toBe('Technote builds');
    expect(template.repository_pattern).toBeNull();
    expect(template.workflow).toBe(before?.workflow);
    expect(template.scopes).toEqual(before?.scopes);
    expect(template.modified_by).toBe('rubin');
    expect(template.created).toBe(before?.created);
    expect(getDevGitHubProjectTemplate(TECHNOTE)).toEqual(template);
  });

  it('keeps the pinned ids of owners that remain and looks up new ones', () => {
    const template = updateDevGitHubProjectTemplate(
      TECHNOTE,
      { owners: ['LSST-DM', 'example-org'] },
      'rubin'
    );

    expect(template.owners[0]).toEqual({ name: 'lsst-dm', id: 3029853 });
    expect(template.owners[1].name).toBe('example-org');
  });

  it('leaves the template alone when nothing changes', () => {
    const before = getDevGitHubProjectTemplate(TIMES_SQUARE);

    const template = updateDevGitHubProjectTemplate(
      TIMES_SQUARE,
      { environment: before?.environment, max_lifetime: 1800 },
      'rubin'
    );

    expect(template).toEqual(before);
  });

  it('changes the template without touching projects provisioned from it', () => {
    const projects = getDevGitHubProjects({ template: TECHNOTE });

    updateDevGitHubProjectTemplate(TECHNOTE, { scopes: [] }, 'rubin');

    expect(getDevGitHubProjects({ template: TECHNOTE })).toEqual(projects);
  });

  it('answers 404 not_found for an unknown name', () => {
    const error = caught(() =>
      updateDevGitHubProjectTemplate('no-such-template', {}, 'rubin')
    );

    expect(error.status).toBe(404);
    expect(error.type).toBe('not_found');
    expect(error.message).toBe(
      'GitHub project template no-such-template not found'
    );
    expect(error.loc).toBeNull();
  });

  it('checks scopes and the lifetime before the name', () => {
    expect(
      caught(() =>
        updateDevGitHubProjectTemplate(
          'no-such-template',
          { scopes: ['user:token'] },
          'rubin'
        )
      ).type
    ).toBe('invalid_scopes');
  });
});

describe('deleteDevGitHubProjectTemplate', () => {
  it('deletes a template no project was provisioned from', () => {
    deleteDevGitHubProjectTemplate(LEGACY_DOCS);

    expect(getDevGitHubProjectTemplate(LEGACY_DOCS)).toBeUndefined();
  });

  it('answers 409 template_in_use naming the count while projects record it', () => {
    const count = getDevGitHubProjects({ template: TECHNOTE }).length;

    const error = caught(() => deleteDevGitHubProjectTemplate(TECHNOTE));

    expect(error.status).toBe(409);
    expect(error.type).toBe('template_in_use');
    expect(error.message).toBe(
      `GitHub project template technote is used by ${count} projects and cannot be deleted, disable it instead`
    );
    expect(error.loc).toEqual(['path', 'name']);
    expect(getDevGitHubProjectTemplate(TECHNOTE)).toBeDefined();
  });

  it('says "project" when exactly one project records the template', () => {
    provisionDevGitHubProject(
      TIMES_SQUARE,
      { repository: 'lsst/notebooks' },
      'vera'
    );

    expect(
      caught(() => deleteDevGitHubProjectTemplate(TIMES_SQUARE)).message
    ).toBe(
      'GitHub project template times-square is used by 1 project and cannot be deleted, disable it instead'
    );
  });

  it('answers 404 not_found for an unknown name', () => {
    expect(
      caught(() => deleteDevGitHubProjectTemplate('no-such-template')).status
    ).toBe(404);
  });
});

describe('provisionDevGitHubProject', () => {
  it('creates a project from the template’s fields that records the template', () => {
    const technote = getDevGitHubProjectTemplate(TECHNOTE);

    const { project, created } = provisionDevGitHubProject(
      TECHNOTE,
      {
        repository: 'lsst-sqre/sqr-200',
        description: 'A technote',
        requested_by: 'slack:U012345',
      },
      'bot-templatebot'
    );

    expect(created).toBe(true);
    expect(() => GitHubProjectSchema.parse(project)).not.toThrow();
    expect(project).toMatchObject({
      template: TECHNOTE,
      repository: 'lsst-sqre/sqr-200',
      description: 'A technote',
      requested_by: 'slack:U012345',
      username: 'bot-gh-lsst-sqre-sqr-200',
      workflow: technote?.workflow,
      environment: technote?.environment,
      ref: technote?.ref,
      scopes: technote?.scopes,
      max_lifetime: technote?.max_lifetime,
      enabled: true,
      created_by: 'bot-templatebot',
    });
    expect(getDevGitHubProjectById(project.id)).toEqual(project);
  });

  it('carries the template’s identity fields', () => {
    updateDevGitHubProjectTemplate(
      TIMES_SQUARE,
      { uid: 4200010, gid: 4200010, groups: [{ name: 'g_ts', id: 4200011 }] },
      'rubin'
    );

    const { project } = provisionDevGitHubProject(
      TIMES_SQUARE,
      { repository: 'lsst/notebooks' },
      'vera'
    );

    expect(project.uid).toBe(4200010);
    expect(project.gid).toBe(4200010);
    expect(project.groups).toEqual([{ name: 'g_ts', id: 4200011 }]);
  });

  it('returns the existing project for a repeat with created false', () => {
    const first = provisionDevGitHubProject(
      TECHNOTE,
      { repository: 'lsst-sqre/sqr-200' },
      'vera'
    );
    const count = getDevGitHubProjects().length;

    const again = provisionDevGitHubProject(
      TECHNOTE,
      { repository: 'LSST-SQRE/sqr-200', description: 'Different' },
      'vera'
    );

    expect(again).toEqual({ project: first.project, created: false });
    expect(getDevGitHubProjects()).toHaveLength(count);
  });

  it('returns a seeded project provisioned from the template', () => {
    const [seeded] = getDevGitHubProjects({ template: TECHNOTE });

    expect(
      provisionDevGitHubProject(
        TECHNOTE,
        { repository: seeded.repository },
        'vera'
      )
    ).toEqual({ project: seeded, created: false });
  });

  it('answers 404 not_found for an unknown template', () => {
    const error = caught(() =>
      provisionDevGitHubProject(
        'no-such-template',
        { repository: 'lsst-sqre/sqr-200' },
        'vera'
      )
    );

    expect(error.status).toBe(404);
    expect(error.type).toBe('not_found');
  });

  it('answers 409 template_disabled for a disabled template', () => {
    const error = caught(() =>
      provisionDevGitHubProject(
        LEGACY_DOCS,
        { repository: 'lsst-sqre/sqr-200' },
        'vera'
      )
    );

    expect(error.status).toBe(409);
    expect(error.type).toBe('template_disabled');
    expect(error.message).toBe(
      'GitHub project template legacy-docs is disabled'
    );
    expect(error.loc).toEqual(['path', 'name']);
  });

  it('answers 422 repository_not_allowed for an owner the template does not list', () => {
    const error = caught(() =>
      provisionDevGitHubProject(
        TECHNOTE,
        { repository: 'lsst/sqr-200' },
        'vera'
      )
    );

    expect(error.status).toBe(422);
    expect(error.type).toBe('repository_not_allowed');
  });

  it('answers 422 repository_not_allowed for a name the pattern does not match', () => {
    const error = caught(() =>
      provisionDevGitHubProject(
        TECHNOTE,
        { repository: 'lsst-sqre/phalanx' },
        'vera'
      )
    );

    expect(error.status).toBe(422);
    expect(error.type).toBe('repository_not_allowed');
  });

  it('answers 422 unknown_repository for the sentinel repository', () => {
    const error = caught(() =>
      provisionDevGitHubProject(
        TIMES_SQUARE,
        { repository: DEV_UNKNOWN_GITHUB_REPOSITORY },
        'vera'
      )
    );

    expect(error.type).toBe('unknown_repository');
  });

  it('answers 409 github_project_overlap for a project created directly', () => {
    // lsst/times-square-notebooks (project 5) was registered directly, with
    // the same workflow and environment the template sets.
    const error = caught(() =>
      provisionDevGitHubProject(
        TIMES_SQUARE,
        { repository: 'lsst/times-square-notebooks' },
        'vera'
      )
    );

    expect(error.status).toBe(409);
    expect(error.type).toBe('github_project_overlap');
  });

  it('answers 409 duplicate_username when the derived name is taken', () => {
    // Derives bot-gh-lsst-sqre-sqr-062, which project 1 already has.
    updateDevGitHubProjectTemplate(
      TECHNOTE,
      { repository_pattern: null },
      'rubin'
    );

    const error = caught(() =>
      provisionDevGitHubProject(
        TECHNOTE,
        { repository: 'lsst-sqre/sqr.062' },
        'vera'
      )
    );

    expect(error.status).toBe(409);
    expect(error.type).toBe('duplicate_username');
  });

  it('returns the existing project even when it is disabled', () => {
    const disabled = updateDevGitHubProject(
      getDevGitHubProjects({ template: TECHNOTE })[0].id,
      { enabled: false },
      'vera'
    );

    expect(disabled?.enabled).toBe(false);
    expect(
      provisionDevGitHubProject(
        TECHNOTE,
        { repository: disabled?.repository ?? '' },
        'vera'
      ).created
    ).toBe(false);
  });
});
