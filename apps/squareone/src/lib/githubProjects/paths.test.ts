import { describe, expect, test } from 'vitest';

import {
  GITHUB_PROJECT_TEMPLATES_PATH,
  GITHUB_PROJECTS_PATH,
  githubProjectPath,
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
