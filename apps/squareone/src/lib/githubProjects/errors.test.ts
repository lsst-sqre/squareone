import { GafaelfawrError } from '@lsst-sqre/gafaelfawr-client';
import { describe, expect, test } from 'vitest';

import {
  describeGitHubProjectActionFailure,
  GITHUB_PROJECTS_API_SCOPE,
} from './errors';

describe('describeGitHubProjectActionFailure', () => {
  test("passes Gafaelfawr's own message through, as for an overlap", () => {
    const error = new GafaelfawrError(
      'Constraints overlap GitHub project 9 for lsst-sqre/old-pipeline',
      409,
      undefined,
      { errorType: 'github_project_overlap', loc: ['body', 'enabled'] }
    );

    expect(describeGitHubProjectActionFailure(error)).toBe(
      'Constraints overlap GitHub project 9 for lsst-sqre/old-pipeline'
    );
  });

  test('says the project is gone on a 404', () => {
    const error = new GafaelfawrError('GitHub project 4 not found', 404);

    expect(describeGitHubProjectActionFailure(error)).toBe(
      'This GitHub project no longer exists. It may have been deleted by another administrator.'
    );
  });

  test('names the scope the API requires on a 403', () => {
    const error = new GafaelfawrError(
      'Token does not have required scope admin:token',
      403
    );

    expect(describeGitHubProjectActionFailure(error)).toContain(
      GITHUB_PROJECTS_API_SCOPE
    );
  });

  test('passes through the message of a request that never reached Gafaelfawr', () => {
    expect(
      describeGitHubProjectActionFailure(new TypeError('Failed to fetch'))
    ).toBe('Failed to fetch');
  });
});
