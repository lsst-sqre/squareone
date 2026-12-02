import { describe, expect, test } from 'vitest';

import {
  GITHUB_PROJECT_TEMPLATES_PATH,
  GITHUB_PROJECTS_PATH,
  githubProjectPath,
  githubProjectTemplatePath,
  isGitHubProjectTemplateName,
  NEW_GITHUB_PROJECT_TEMPLATE_PATH,
  parseGitHubProjectId,
} from './paths';

describe('githubProjectPath', () => {
  test('is the project detail page under the listing', () => {
    expect(GITHUB_PROJECTS_PATH).toBe('/admin/github-projects');
    expect(githubProjectPath(42)).toBe('/admin/github-projects/42');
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
