import { describe, expect, test } from 'vitest';

import {
  ALREADY_PROVISIONED_PARAM,
  alreadyProvisionedGitHubProjectPath,
  GITHUB_PROJECT_TEMPLATES_PATH,
  GITHUB_PROJECTS_PATH,
  githubProjectPath,
  githubProjectTemplatePath,
  githubProjectTemplateProjectsPath,
  isAlreadyProvisionedParam,
  isGitHubProjectTemplateName,
  NEW_GITHUB_PROJECT_PATH,
  NEW_GITHUB_PROJECT_TEMPLATE_PATH,
  newGitHubProjectPath,
  parseGitHubProjectId,
} from './paths';

describe('githubProjectPath', () => {
  test('is the project detail page under the listing', () => {
    expect(GITHUB_PROJECTS_PATH).toBe('/admin/github-projects');
    expect(githubProjectPath(42)).toBe('/admin/github-projects/42');
  });
});

describe('alreadyProvisionedGitHubProjectPath', () => {
  test('is the project detail page, marked as already provisioned', () => {
    expect(alreadyProvisionedGitHubProjectPath(42)).toBe(
      `/admin/github-projects/42?${ALREADY_PROVISIONED_PARAM}=existing`
    );
  });
});

describe('isAlreadyProvisionedParam', () => {
  test('reads the mark alreadyProvisionedGitHubProjectPath sets', () => {
    const query = new URL(
      alreadyProvisionedGitHubProjectPath(42),
      'https://example.org'
    ).searchParams;
    expect(
      isAlreadyProvisionedParam(
        query.get(ALREADY_PROVISIONED_PARAM) ?? undefined
      )
    ).toBe(true);
  });

  test('reads a repeated parameter', () => {
    expect(isAlreadyProvisionedParam(['other', 'existing'])).toBe(true);
  });

  test.each([undefined, '', 'new', []])('ignores %j', (value) => {
    expect(isAlreadyProvisionedParam(value)).toBe(false);
  });
});

describe('newGitHubProjectPath', () => {
  test('is the registration page under the listing', () => {
    expect(NEW_GITHUB_PROJECT_PATH).toBe('/admin/github-projects/new');
    expect(newGitHubProjectPath()).toBe('/admin/github-projects/new');
  });

  test('preselects a template', () => {
    expect(newGitHubProjectPath('technote')).toBe(
      '/admin/github-projects/new?template=technote'
    );
  });

  test('encodes the template name', () => {
    expect(newGitHubProjectPath('a&b c')).toBe(
      '/admin/github-projects/new?template=a%26b+c'
    );
  });
});

describe('GITHUB_PROJECT_TEMPLATES_PATH', () => {
  test('is the templates listing under the projects listing', () => {
    expect(GITHUB_PROJECT_TEMPLATES_PATH).toBe(
      '/admin/github-projects/templates'
    );
  });
});

describe('NEW_GITHUB_PROJECT_TEMPLATE_PATH', () => {
  test('is the create page under the templates listing', () => {
    expect(NEW_GITHUB_PROJECT_TEMPLATE_PATH).toBe(
      '/admin/github-projects/templates/new'
    );
  });
});

describe('githubProjectTemplatePath', () => {
  test('is the template detail page under the templates listing', () => {
    expect(githubProjectTemplatePath('technote')).toBe(
      '/admin/github-projects/templates/technote'
    );
  });

  test('encodes the name as one path segment', () => {
    expect(githubProjectTemplatePath('a/b c')).toBe(
      '/admin/github-projects/templates/a%2Fb%20c'
    );
  });
});

describe('githubProjectTemplateProjectsPath', () => {
  test('is the projects listing under the template detail page', () => {
    expect(githubProjectTemplateProjectsPath('technote')).toBe(
      '/admin/github-projects/templates/technote/projects'
    );
  });

  test('encodes the name as one path segment', () => {
    expect(githubProjectTemplateProjectsPath('a/b c')).toBe(
      '/admin/github-projects/templates/a%2Fb%20c/projects'
    );
  });
});

describe('parseGitHubProjectId', () => {
  test('reads a positive integer route segment', () => {
    expect(parseGitHubProjectId('42')).toBe(42);
  });

  test.each(['', '0', '-3', '4.5', '1e3', ' 7', 'new', '12abc'])(
    'rejects %j',
    (segment) => {
      expect(parseGitHubProjectId(segment)).toBeNull();
    }
  );
});

describe('isGitHubProjectTemplateName', () => {
  test.each(['technote', 'times-square', 'a', 'sqr2', 'a'.repeat(64)])(
    'accepts %j',
    (segment) => {
      expect(isGitHubProjectTemplateName(segment)).toBe(true);
    }
  );

  test.each([
    '',
    'Technote',
    'tech note',
    '-technote',
    'technote-',
    'tech--note',
    'a/b',
    'a'.repeat(65),
  ])('rejects %j', (segment) => {
    expect(isGitHubProjectTemplateName(segment)).toBe(false);
  });
});
