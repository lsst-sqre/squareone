import { GafaelfawrError } from '@lsst-sqre/gafaelfawr-client';
import { describe, expect, test } from 'vitest';

import {
  describeGitHubProjectActionFailure,
  describeGitHubProjectFailure,
  describeGitHubProjectProvisionFailure,
  describeGitHubProjectTemplateActionFailure,
  GITHUB_OWNERS_UNAVAILABLE_MESSAGE,
  GITHUB_PROJECTS_API_SCOPE,
  GitHubProjectFailureError,
  GitHubProjectGoneError,
  toGitHubProjectActionError,
} from './errors';

const NOT_CONFIGURED = 'Token exchange is not enabled here.';

describe('describeGitHubProjectFailure', () => {
  test("puts a 409 overlap's message on the field its loc names", () => {
    const error = new GafaelfawrError(
      'Constraints overlap GitHub project 3 for lsst-sqre/sqr-120',
      409,
      undefined,
      { errorType: 'github_project_overlap', loc: ['body', 'repository'] }
    );

    expect(
      describeGitHubProjectFailure(error, { notFound: NOT_CONFIGURED })
    ).toEqual({
      message: 'Constraints overlap GitHub project 3 for lsst-sqre/sqr-120',
      field: 'repository',
      retryable: false,
    });
  });

  test('puts an over-cap lifetime on the max_lifetime field', () => {
    const error = new GafaelfawrError(
      'max_lifetime must be at most 21600s',
      422,
      undefined,
      { errorType: 'invalid_max_lifetime', loc: ['body', 'max_lifetime'] }
    );

    expect(
      describeGitHubProjectFailure(error, { notFound: NOT_CONFIGURED })
    ).toMatchObject({
      message: 'max_lifetime must be at most 21600s',
      field: 'max_lifetime',
      retryable: false,
    });
  });

  test('names the field of a nested loc', () => {
    const error = new GafaelfawrError('Invalid group', 422, undefined, {
      errorType: 'value_error',
      loc: ['body', 'groups', 0, 'name'],
    });

    expect(
      describeGitHubProjectFailure(error, { notFound: NOT_CONFIGURED }).field
    ).toBe('groups');
  });

  test('names no field when the loc is not in the body', () => {
    const error = new GafaelfawrError('Invalid id', 422, undefined, {
      errorType: 'value_error',
      loc: ['path', 'project_id'],
    });

    expect(
      describeGitHubProjectFailure(error, { notFound: NOT_CONFIGURED }).field
    ).toBeNull();
  });

  test('says nothing changed and offers a retry when GitHub is unavailable', () => {
    const error = new GafaelfawrError(
      'GitHub lookup failed, retry later',
      502,
      undefined,
      { errorType: 'github_unavailable' }
    );

    const failure = describeGitHubProjectFailure(error, {
      notFound: NOT_CONFIGURED,
    });

    expect(failure.message).toMatch(/could not reach GitHub/i);
    expect(failure.message).toMatch(/nothing was changed/i);
    expect(failure.field).toBeNull();
    expect(failure.retryable).toBe(true);
  });

  test("uses the call site's sentence when GitHub is unavailable, if given", () => {
    const error = new GafaelfawrError(
      'GitHub lookup failed, retry later',
      502,
      undefined,
      { errorType: 'github_unavailable' }
    );

    expect(
      describeGitHubProjectFailure(error, {
        notFound: NOT_CONFIGURED,
        githubUnavailable: GITHUB_OWNERS_UNAVAILABLE_MESSAGE,
      })
    ).toEqual({
      message: GITHUB_OWNERS_UNAVAILABLE_MESSAGE,
      field: null,
      retryable: true,
    });
    expect(GITHUB_OWNERS_UNAVAILABLE_MESSAGE).toMatch(/owners/);
    expect(GITHUB_OWNERS_UNAVAILABLE_MESSAGE).toMatch(/nothing was changed/i);
  });

  test('puts an unknown owner on the owners field', () => {
    const error = new GafaelfawrError(
      'GitHub owner no-such-owner not found',
      422,
      undefined,
      { errorType: 'unknown_owner', loc: ['body', 'owners'] }
    );

    expect(
      describeGitHubProjectFailure(error, { notFound: NOT_CONFIGURED })
    ).toEqual({
      message: 'GitHub owner no-such-owner not found',
      field: 'owners',
      retryable: false,
    });
  });

  test("uses the call site's sentence for a 404", () => {
    const error = new GafaelfawrError('Not found', 404);

    expect(
      describeGitHubProjectFailure(error, { notFound: NOT_CONFIGURED })
    ).toEqual({ message: NOT_CONFIGURED, field: null, retryable: false });
  });

  test('names the scope the API requires on a 403, without a retry', () => {
    const failure = describeGitHubProjectFailure(
      new GafaelfawrError('Token does not have required scope', 403),
      { notFound: NOT_CONFIGURED }
    );

    expect(failure.message).toContain(GITHUB_PROJECTS_API_SCOPE);
    expect(failure.retryable).toBe(false);
  });

  test('offers a retry for a server error', () => {
    expect(
      describeGitHubProjectFailure(
        new GafaelfawrError('Internal Server Error', 500),
        { notFound: NOT_CONFIGURED }
      )
    ).toEqual({
      message: 'Internal Server Error',
      field: null,
      retryable: true,
    });
  });

  test('offers a retry for a request that never reached Gafaelfawr', () => {
    expect(
      describeGitHubProjectFailure(new TypeError('Failed to fetch'), {
        notFound: NOT_CONFIGURED,
      })
    ).toEqual({ message: 'Failed to fetch', field: null, retryable: true });
  });

  test('offers no retry when the session needs a new login', () => {
    expect(
      describeGitHubProjectFailure(
        new GafaelfawrError(
          'CSRF token not available. Please log in again.',
          401
        ),
        { notFound: NOT_CONFIGURED }
      ).retryable
    ).toBe(false);
  });
});

describe('GitHubProjectFailureError', () => {
  test('carries the failure as an Error', () => {
    const error = new GitHubProjectFailureError({
      message: 'Repository not found',
      field: 'repository',
      retryable: false,
    });

    expect(error).toBeInstanceOf(Error);
    expect(error.message).toBe('Repository not found');
    expect(error.field).toBe('repository');
    expect(error.retryable).toBe(false);
  });
});

describe('toGitHubProjectActionError', () => {
  test('gives a 404 as a GitHubProjectGoneError with the message to show', () => {
    const error = toGitHubProjectActionError(
      new GafaelfawrError('GitHub project 4 not found', 404),
      'This GitHub project no longer exists.'
    );

    expect(error).toBeInstanceOf(GitHubProjectGoneError);
    expect(error.message).toBe('This GitHub project no longer exists.');
  });

  test.each([
    ['a 409', new GafaelfawrError('Constraints overlap', 409)],
    ['a 502', new GafaelfawrError('Bad Gateway', 502)],
    ['a network error', new TypeError('Failed to fetch')],
  ])('gives %s as a plain Error with the message to show', (_label, cause) => {
    const error = toGitHubProjectActionError(cause, 'Could not do it.');

    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(GitHubProjectGoneError);
    expect(error.message).toBe('Could not do it.');
  });
});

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

describe('describeGitHubProjectTemplateActionFailure', () => {
  test('advises disabling a template that projects were provisioned from', () => {
    const error = new GafaelfawrError(
      'GitHub project template technote is used by 4 projects and cannot be deleted, disable it instead',
      409,
      undefined,
      { errorType: 'template_in_use', loc: ['path', 'name'] }
    );

    expect(describeGitHubProjectTemplateActionFailure(error)).toBe(
      'GitHub project template technote is used by 4 projects and cannot be deleted, disable it instead. To retire the template, disable it: no new projects can then be provisioned from it, and the projects already provisioned from it keep working.'
    );
  });

  test('passes any other refusal through as it is', () => {
    const error = new GafaelfawrError('Something else conflicts', 409);

    expect(describeGitHubProjectTemplateActionFailure(error)).toBe(
      'Something else conflicts'
    );
  });

  test('says the template is gone on a 404', () => {
    const error = new GafaelfawrError(
      'GitHub project template technote not found',
      404
    );

    expect(describeGitHubProjectTemplateActionFailure(error)).toBe(
      'This GitHub project template no longer exists. It may have been deleted by another administrator.'
    );
  });

  test('names the scope the API requires on a 403', () => {
    const error = new GafaelfawrError('Permission denied', 403);

    expect(describeGitHubProjectTemplateActionFailure(error)).toContain(
      GITHUB_PROJECTS_API_SCOPE
    );
  });
});

describe('describeGitHubProjectProvisionFailure', () => {
  test('says how to go on when the template is disabled', () => {
    const error = new GafaelfawrError(
      'GitHub project template technote is disabled',
      409,
      undefined,
      { errorType: 'template_disabled', loc: ['path', 'name'] }
    );

    expect(describeGitHubProjectProvisionFailure(error, 'technote')).toEqual({
      message:
        "GitHub project template technote is disabled. Enable it on the template's page, or choose another template.",
      field: null,
      retryable: false,
    });
  });

  test('says the template is gone on a 404', () => {
    const error = new GafaelfawrError(
      'GitHub project template technote not found',
      404
    );

    expect(describeGitHubProjectProvisionFailure(error, 'technote')).toEqual({
      message:
        'The technote template no longer exists. It may have been deleted by another administrator. Choose another template, or register the project directly.',
      field: null,
      retryable: false,
    });
  });

  test('puts a repository the template does not allow on the repository field', () => {
    const error = new GafaelfawrError(
      'Repository lsst/sqr-120 is not allowed by GitHub project template technote',
      422,
      undefined,
      { errorType: 'repository_not_allowed', loc: ['body', 'repository'] }
    );

    expect(describeGitHubProjectProvisionFailure(error, 'technote')).toEqual({
      message:
        'Repository lsst/sqr-120 is not allowed by GitHub project template technote',
      field: 'repository',
      retryable: false,
    });
  });

  test('says nothing was changed when GitHub is unavailable', () => {
    const error = new GafaelfawrError(
      'GitHub lookup failed, retry later',
      502,
      undefined,
      { errorType: 'github_unavailable' }
    );

    expect(describeGitHubProjectProvisionFailure(error, 'technote')).toEqual({
      message:
        'Gafaelfawr could not reach GitHub to look up the repository, so nothing was changed. Try again in a few minutes.',
      field: null,
      retryable: true,
    });
  });
});
