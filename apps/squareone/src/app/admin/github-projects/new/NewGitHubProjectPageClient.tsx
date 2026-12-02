'use client';

import { useCreateGitHubProject } from '@lsst-sqre/gafaelfawr-client';
import { Note } from '@lsst-sqre/squared';
import { useRouter } from 'next/navigation';
import type React from 'react';
import { useState } from 'react';

import GitHubProjectForm from '../../../../components/GitHubProjectForm';
import ScopeList from '../../../../components/ScopeList';
import { Lede } from '../../../../components/Typography';
import { useLoginInfo } from '../../../../hooks/useLoginInfo';
import { useRepertoireUrl } from '../../../../hooks/useRepertoireUrl';
import { useStaticConfig } from '../../../../hooks/useStaticConfig';
import {
  getRequiredAdminScopes,
  hasAdminPageAccess,
} from '../../../../lib/config/adminPageScopes';
import {
  describeGitHubProjectFailure,
  GitHubProjectFailureError,
} from '../../../../lib/githubProjects/errors';
import {
  type GitHubProjectFormValues,
  githubProjectScopeOptions,
  toGitHubProjectCreate,
} from '../../../../lib/githubProjects/formValues';

/** The GitHub projects listing, where Cancel returns to. */
const LISTING_URL = '/admin/github-projects';

/**
 * What a 404 means on the collection route this page posts to: not a missing
 * project but an environment without GitHub Actions token exchange.
 */
const NOT_CONFIGURED_MESSAGE =
  'GitHub Actions token exchange is not enabled in this environment, so projects cannot be registered here. Ask your Phalanx administrator to enable it in Gafaelfawr.';

/**
 * Client component for the `/admin/github-projects/new` page: registers a
 * GitHub project directly.
 *
 * Wires the presentational {@link GitHubProjectForm} to
 * {@link useCreateGitHubProject}, which resolves Gafaelfawr through
 * Repertoire discovery and takes the CSRF token from login info. The form is
 * fed login info's configured scopes, less the `admin:` and `user:` scopes
 * Gafaelfawr refuses for a project, and starts requested-by as
 * `gafaelfawr:<signed-in username>`.
 *
 * On success the page goes to the new project's detail page. A failure is
 * described by {@link describeGitHubProjectFailure} and handed back to the
 * form, which shows it with the admin's input intact: on the field
 * Gafaelfawr's `loc` names (a 409 overlap on the repository, a 422
 * `invalid_max_lifetime` on the lifetime) or above the form, with a retry for
 * a 502 `github_unavailable`.
 *
 * The page gates itself on the `githubProjects` page scopes (see `page.tsx`),
 * and the form re-checks the same configured scopes against login info's
 * scopes, so it never mounts in a state whose submit would 403.
 */
export default function NewGitHubProjectPageClient() {
  const router = useRouter();
  const repertoireUrl = useRepertoireUrl();
  const config = useStaticConfig();

  const {
    loginInfo,
    error: loginError,
    isLoading: loginLoading,
  } = useLoginInfo();

  const { createGitHubProject, isCreating } =
    useCreateGitHubProject(repertoireUrl);

  // Set once the project exists, keeping the form busy while the router
  // leaves for the project's page.
  const [isLeaving, setIsLeaving] = useState(false);

  const handleSubmit = async (values: GitHubProjectFormValues) => {
    let projectId: number;
    try {
      ({ id: projectId } = await createGitHubProject(
        toGitHubProjectCreate(values)
      ));
    } catch (error) {
      throw new GitHubProjectFailureError(
        describeGitHubProjectFailure(error, {
          notFound: NOT_CONFIGURED_MESSAGE,
        })
      );
    }
    setIsLeaving(true);
    router.push(`${LISTING_URL}/${projectId}`);
  };

  const handleCancel = () => {
    router.push(LISTING_URL);
  };

  let content: React.ReactNode;
  if (loginLoading) {
    content = <p>Loading…</p>;
  } else if (loginError || !loginInfo) {
    content = (
      <p>
        Failed to load authentication information. Please refresh the page or
        log in again.
      </p>
    );
  } else {
    // The scopes that guard these pages are configured per deployment
    // (`adminPageScopes.githubProjects`), so the form asks the question the
    // page's gate does rather than hard-coding `admin:token`.
    const hasAccess = hasAdminPageAccess(
      config,
      loginInfo.scopes,
      'githubProjects'
    );
    const requiredScopes = getRequiredAdminScopes(config, 'githubProjects');

    content = (
      <>
        {!hasAccess && (
          <Note type="warning">
            <p>
              You do not have <ScopeList scopes={requiredScopes} />, which is
              required to register GitHub projects. The form below is disabled.
              Ask an administrator to grant you{' '}
              {requiredScopes.length > 1 ? 'one of those scopes' : 'that scope'}
              .
            </p>
          </Note>
        )}
        <GitHubProjectForm
          availableScopes={githubProjectScopeOptions(loginInfo.config.scopes)}
          defaultValues={{ requested_by: `gafaelfawr:${loginInfo.username}` }}
          onSubmit={handleSubmit}
          onCancel={handleCancel}
          isSubmitting={isCreating || isLeaving}
          disabled={!hasAccess}
        />
      </>
    );
  }

  return (
    <div>
      <h1>Register a GitHub project</h1>
      <Lede>
        Let the GitHub Actions workflows of a repository exchange their ID
        tokens for short-lived Gafaelfawr tokens.
      </Lede>

      {content}
    </div>
  );
}
