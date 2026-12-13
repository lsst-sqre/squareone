import { mockGitHubProjects } from '@lsst-sqre/gafaelfawr-client';
import { describe, expect, test } from 'vitest';

import { countProjectsByTemplate } from './projectCounts';

describe('countProjectsByTemplate', () => {
  test('counts the projects provisioned from each template', () => {
    const counts = countProjectsByTemplate([
      { template: 'technote' },
      { template: 'times-square' },
      { template: 'technote' },
    ]);

    expect(counts.get('technote')).toBe(2);
    expect(counts.get('times-square')).toBe(1);
  });

  test('leaves out projects registered directly', () => {
    const counts = countProjectsByTemplate([
      { template: null },
      { template: undefined },
      { template: 'technote' },
      {},
    ]);

    expect([...counts.entries()]).toEqual([['technote', 1]]);
  });

  test('has no entry for a template no project was provisioned from', () => {
    const counts = countProjectsByTemplate(mockGitHubProjects);

    expect(counts.get('legacy-docs')).toBeUndefined();
  });

  test('counts nothing for no projects', () => {
    expect(countProjectsByTemplate([]).size).toBe(0);
  });

  test('groups the mock projects by their template', () => {
    expect(countProjectsByTemplate(mockGitHubProjects).get('technote')).toBe(
      mockGitHubProjects.filter((project) => project.template === 'technote')
        .length
    );
  });
});
