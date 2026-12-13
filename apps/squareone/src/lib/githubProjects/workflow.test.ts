import { describe, expect, test } from 'vitest';

import { isReusableWorkflow, shortenWorkflow } from './workflow';

describe('isReusableWorkflow', () => {
  test('is false for a workflow in the project repository', () => {
    expect(isReusableWorkflow('.github/workflows/ci.yaml')).toBe(false);
  });

  test('is true for a workflow named with its owner and repository', () => {
    expect(
      isReusableWorkflow(
        'lsst-sqre/rubin-sphinx-technote-workflows/.github/workflows/ci.yaml'
      )
    ).toBe(true);
  });
});

describe('shortenWorkflow', () => {
  test('drops the .github/workflows/ directory of a workflow in the repository', () => {
    expect(shortenWorkflow('.github/workflows/ci.yaml')).toBe('ci.yaml');
  });

  test('keeps the owner and repository of a reusable workflow', () => {
    expect(
      shortenWorkflow(
        'lsst-sqre/rubin-sphinx-technote-workflows/.github/workflows/ci.yaml'
      )
    ).toBe('lsst-sqre/rubin-sphinx-technote-workflows/ci.yaml');
  });

  test('leaves a value without the workflows directory alone', () => {
    expect(shortenWorkflow('deploy.yaml')).toBe('deploy.yaml');
  });

  test('is null when the project has no workflow constraint', () => {
    expect(shortenWorkflow(null)).toBeNull();
    expect(shortenWorkflow(undefined)).toBeNull();
  });
});
