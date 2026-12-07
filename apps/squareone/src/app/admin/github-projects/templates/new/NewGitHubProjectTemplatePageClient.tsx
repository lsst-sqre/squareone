'use client';

import { useCreateGitHubProjectTemplate } from '@lsst-sqre/gafaelfawr-client';
import { Note } from '@lsst-sqre/squared';
import { useRouter, useSearchParams } from 'next/navigation';
import type React from 'react';
import { useState } from 'react';

import GitHubProjectRefreshFailure from '../../../../../components/GitHubProjectRefreshFailure';
import GitHubProjectTemplateForm from '../../../../../components/GitHubProjectTemplateForm';
import ScopeList from '../../../../../components/ScopeList';
import { Lede } from '../../../../../components/Typography';
import { useLastLoadedLoginInfo } from '../../../../../hooks/useLastLoadedLoginInfo';
import { useRepertoireUrl } from '../../../../../hooks/useRepertoireUrl';
import { useStaticConfig } from '../../../../../hooks/useStaticConfig';
import {
  getRequiredAdminScopes,
  hasAdminPageAccess,
} from '../../../../../lib/config/adminPageScopes';
import {
  describeGitHubProjectFailure,
  GITHUB_OWNERS_UNAVAILABLE_MESSAGE,
  GitHubProjectFailureError,
} from '../../../../../lib/githubProjects/errors';
import {
  parseGitHubProjectTemplateFormParams,
  restrictToOfferedScopes,
} from '../../../../../lib/githubProjects/formParams';
import { githubProjectScopeOptions } from '../../../../../lib/githubProjects/formValues';
import {
  GITHUB_PROJECT_TEMPLATES_PATH,
  githubProjectTemplatePath,
} from '../../../../../lib/githubProjects/paths';
import {
  type GitHubProjectTemplateFormValues,
  toGitHubProjectTemplateCreate,
} from '../../../../../lib/githubProjects/templateFormValues';
import styles from './NewGitHubProjectTemplatePageClient.module.css';

/**
 * What a 404 means on the collection route this page posts to: not a missing
 * template but an environment without GitHub Actions token exchange.
 */
const NOT_CONFIGURED_MESSAGE =
  'GitHub Actions token exchange is not enabled in this environment, so templates cannot be created here. Ask your Phalanx administrator to enable it in Gafaelfawr.';

/**
 * Client component for the `/admin/github-projects/templates/new` page:
 * creates a GitHub project template.
 *
 * Wires the presentational {@link GitHubProjectTemplateForm} to
 * {@link useCreateGitHubProjectTemplate}, which resolves Gafaelfawr through
 * Repertoire discovery and takes the CSRF token from login info. The form is
 * fed login info's configured scopes, less the `admin:` and `user:` scopes
 * Gafaelfawr refuses for a project, as the project form is.
 *
 * A link can seed the form with query parameters named after the API's fields
 * ({@link parseGitHubProjectTemplateFormParams}), such as
 * `?name=technote&owners=lsst-sqre,lsst-dm&scopes=write:docverse`. A seeded
 * scope the form does not offer is left out and named above the form, since
 * it would otherwise be sent unseen.
 *
 * On success the page goes to the new template's page. A failure is described
 * by {@link describeGitHubProjectFailure} and handed back to the form, which
 * shows it with the admin's input intact: on the field Gafaelfawr's `loc`
 * names (a 409 for a name in use on the name, a 422 `unknown_owner` on the
 * owners, `invalid_max_lifetime` on the lifetime) or above the form, with a
 * retry for a 502 `github_unavailable`.
 *
 * The page gates itself on the `githubProjects` page scopes (see `page.tsx`),
 * and the form re-checks the same configured scopes against login info's
 * scopes, so it never mounts in a state whose submit would 403.
 *
 * Only the first load of login info gates the form. A later refresh that
 * comes back without it keeps the form, and what was typed in it, on the
 * login info last loaded ({@link useLastLoadedLoginInfo}), under a warning
 * with a retry; a submit made meanwhile is refused for want of a CSRF token,
 * with the input kept.
 */
export default function NewGitHubProjectTemplatePageClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const repertoireUrl = useRepertoireUrl();
  const config = useStaticConfig();

  // Only the first load of login info gates the form: a later refresh that
  // comes back empty leaves the form, on the login info last loaded, under a
  // warning.
  const {
    loginInfo,
    isLoading: loginLoading,
    isRefreshFailed: loginRefreshFailed,
    refetch: refetchLoginInfo,
  } = useLastLoadedLoginInfo();

  const { createGitHubProjectTemplate, isCreating } =
    useCreateGitHubProjectTemplate(repertoireUrl);

  // Set once the template exists, keeping the form busy while the router
  // leaves for the template's page.
  const [isLeaving, setIsLeaving] = useState(false);

  const handleSubmit = async (values: GitHubProjectTemplateFormValues) => {
    let name: string;
    try {
      ({ name } = await createGitHubProjectTemplate(
        toGitHubProjectTemplateCreate(values)
      ));
    } catch (error) {
      throw new GitHubProjectFailureError(
        describeGitHubProjectFailure(error, {
          notFound: NOT_CONFIGURED_MESSAGE,
          githubUnavailable: GITHUB_OWNERS_UNAVAILABLE_MESSAGE,
        })
      );
    }
    setIsLeaving(true);
    router.push(githubProjectTemplatePath(name));
  };

  // Cancel returns to the templates listing.
  const handleCancel = () => {
    router.push(GITHUB_PROJECT_TEMPLATES_PATH);
  };

  let content: React.ReactNode;
  if (loginLoading) {
    content = <p>Loading…</p>;
  } else if (!loginInfo) {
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

    const scopeOptions = githubProjectScopeOptions(loginInfo.config.scopes);
    const { seed, droppedScopes } = restrictToOfferedScopes(
      parseGitHubProjectTemplateFormParams(searchParams),
      scopeOptions
    );

    content = (
      <>
        {loginRefreshFailed && (
          <GitHubProjectRefreshFailure
            subject="the sign-in information"
            onRetry={() => refetchLoginInfo()}
            className={styles.loginRefreshFailure}
          />
        )}
        {droppedScopes.length > 0 && (
          <Note type="warning">
            <p>
              This link asked for{' '}
              <ScopeList scopes={droppedScopes} conjunction="and" />, which a
              GitHub project template cannot be given here, so{' '}
              {droppedScopes.length > 1 ? 'they were' : 'it was'} left out.
            </p>
          </Note>
        )}
        {!hasAccess && (
          <Note type="warning">
            <p>
              You do not have <ScopeList scopes={requiredScopes} />, which is
              required to create GitHub project templates. The form below is
              disabled. Ask an administrator to grant you{' '}
              {requiredScopes.length > 1 ? 'one of those scopes' : 'that scope'}
              .
            </p>
          </Note>
        )}
        <GitHubProjectTemplateForm
          // The form reads its default values once, so a link to this page
          // with other parameters starts a fresh form.
          key={searchParams.toString()}
          availableScopes={scopeOptions}
          defaultValues={seed}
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
      <h1>New GitHub project template</h1>
      <Lede>
        Define the GitHub projects that provisioners such as Templatebot may
        register: whose repositories, with which constraints, and with what
        scopes.
      </Lede>

      {content}
    </div>
  );
}
