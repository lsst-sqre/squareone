import { describe, expect, test } from 'vitest';

import { filterProjectsByRepository } from './repositoryFilter';

const projects = [
  { id: 1, repository: 'lsst-sqre/sqr-062' },
  { id: 2, repository: 'lsst-sqre/sqr-120' },
  { id: 3, repository: 'lsst-sqre/phalanx' },
  { id: 5, repository: 'lsst/times-square-notebooks' },
];

/** The ids of the projects a query keeps, in their original order. */
function idsMatching(query: string): number[] {
  return filterProjectsByRepository(projects, query).map(
    (project) => project.id
  );
}

describe('filterProjectsByRepository', () => {
  test('keeps every project for an empty query', () => {
    expect(filterProjectsByRepository(projects, '')).toEqual(projects);
  });

  test('keeps every project for a query of only whitespace', () => {
    expect(filterProjectsByRepository(projects, '   ')).toEqual(projects);
  });

  test('matches a substring of the repository name', () => {
    expect(idsMatching('sqr-')).toEqual([1, 2]);
  });

  test('matches a substring of the owner', () => {
    expect(idsMatching('sqre')).toEqual([1, 2, 3]);
  });

  test('matches across the owner/name separator', () => {
    expect(idsMatching('lsst/times')).toEqual([5]);
  });

  test('ignores case in the query', () => {
    expect(idsMatching('PHALANX')).toEqual([3]);
  });

  test('ignores case in the repository', () => {
    const mixedCase = [{ id: 7, repository: 'LSST-SQRE/Squareone' }];

    expect(filterProjectsByRepository(mixedCase, 'sqre/square')).toEqual(
      mixedCase
    );
  });

  test('ignores whitespace around the query', () => {
    expect(idsMatching('  sqr-120 ')).toEqual([2]);
  });

  test('is a substring match, not a prefix match', () => {
    expect(idsMatching('062')).toEqual([1]);
  });

  test('returns no projects when nothing matches', () => {
    expect(idsMatching('no-such-repo')).toEqual([]);
  });

  test('keeps the order it was given', () => {
    const reversed = [...projects].reverse();

    expect(
      filterProjectsByRepository(reversed, 'lsst').map((project) => project.id)
    ).toEqual([5, 3, 2, 1]);
  });
});
