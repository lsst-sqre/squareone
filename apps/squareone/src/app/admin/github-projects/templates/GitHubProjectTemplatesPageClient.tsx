'use client';

import {
  type GitHubProjectFilters,
  toGafaelfawrErrorInfo,
  useGitHubProjects,
  useGitHubProjectTemplates,
} from '@lsst-sqre/gafaelfawr-client';
import { Button, ErrorMessage, Note } from '@lsst-sqre/squared';
import Link from 'next/link';
import { useMemo } from 'react';

import GitHubProjectRefreshFailure from '../../../../components/GitHubProjectRefreshFailure';
import GitHubProjectTemplatesTable from '../../../../components/GitHubProjectTemplatesTable';
import { Lede } from '../../../../components/Typography';
import { useGitHubProjectTemplateActions } from '../../../../hooks/useGitHubProjectTemplateActions';
import { useRepertoireUrl } from '../../../../hooks/useRepertoireUrl';
import { GITHUB_PROJECTS_API_SCOPE } from '../../../../lib/githubProjects/errors';
import { NEW_GITHUB_PROJECT_TEMPLATE_PATH } from '../../../../lib/githubProjects/paths';
import { countProjectsByTemplate } from '../../../../lib/githubProjects/projectCounts';
import styles from './GitHubProjectTemplatesPageClient.module.css';

/** Gafaelfawr's guide to provisioning GitHub projects from templates. */
const PROVISIONING_GUIDE_URL =
  'https://gafaelfawr.lsst.io/user-guide/github-actions.html#github-actions-provisioning';

/**
 * Every project, unfiltered: the counts are grouped by template in the
 * browser. A constant, so every render asks for the same thing, and the same
 * request (and cache entry) as the projects listing's.
 */
const ALL_PROJECTS: GitHubProjectFilters = {};

/**
 * Client container for the `/admin/github-projects/templates` listing page.
 *
 * Resolves Gafaelfawr through Repertoire service discovery (falling back to
 * `/auth/api/v1`) and lists every GitHub project template, the pre-approved
 * shapes provisioners such as Templatebot register projects from. The table
 * is presentational ({@link GitHubProjectTemplatesTable}); this component
 * hands it each row's disable, enable and delete actions
 * ({@link useGitHubProjectTemplateActions}), whose changes the listing shows
 * as soon as Gafaelfawr confirms them. A "New template" button opens the
 * create page, except where Gafaelfawr answered that it has no token exchange
 * or refuses the admin.
 *
 * Gafaelfawr reports no project count on a template, so the page also loads
 * every project, in one unfiltered request, and counts them by the template
 * each records. The counts are a garnish: until that request answers, and if
 * it fails, the table still lists the templates with the counts blank.
 *
 * The templates request decides what the page shows, as on the projects
 * listing, because Gafaelfawr's failures are not interchangeable:
 *
 * - **404** on the collection route means token exchange is not enabled in
 *   this environment: an informational note, without a retry that could never
 *   succeed.
 * - **403** means Gafaelfawr disagrees with the `adminPageScopes` mapping that
 *   let the reader through the page gate: a warning naming the scope the API
 *   wants, also without a retry.
 * - Anything else (a 5xx, a network failure) may well succeed on a second
 *   try, so it gets the message and a retry button.
 *
 * As on the projects listing, the 403 and other failures take the table's
 * place only while no listing has loaded: a failed refetch of a loaded one
 * keeps the table, with a warning above it and a retry
 * ({@link GitHubProjectRefreshFailure}), while a 404 shows the "not enabled"
 * note whenever it comes.
 *
 * Every request is made from the browser: `/admin` sits behind a Gafaelfawr
 * ingress, so the server has nothing to prefetch with. The page sits behind
 * the `githubProjects` page-scope gate applied by `page.tsx`.
 */
export default function GitHubProjectTemplatesPageClient() {
  const repertoireUrl = useRepertoireUrl();
  const { templates, isPending, error, isNotConfigured, refetch } =
    useGitHubProjectTemplates(repertoireUrl);
  const { projects } = useGitHubProjects(ALL_PROJECTS, repertoireUrl);
  const { disableTemplate, enableTemplate, deleteTemplate } =
    useGitHubProjectTemplateActions(repertoireUrl);

  const projectCounts = useMemo(
    () => (projects ? countProjectsByTemplate(projects) : undefined),
    [projects]
  );

  // Only a listing that never loaded gives way to a failure: TanStack Query
  // keeps the loaded templates when a refetch fails.
  const isLoadFailure = Boolean(error) && templates === undefined;
  const isForbidden =
    isLoadFailure && toGafaelfawrErrorInfo(error).status === 403;

  let body: React.ReactNode;
  // `isPending`, not `isLoading`: a first load paused for want of a network
  // connection is not loading, but has no listing to show either.
  if (isPending) {
    body = (
      <div className={styles.state}>Loading GitHub project templates…</div>
    );
  } else if (isNotConfigured) {
    body = (
      <Note type="info">
        GitHub Actions token exchange is not enabled in this environment, so
        there are no GitHub project templates to manage here. Ask your Phalanx
        administrator to enable it in Gafaelfawr if a workflow needs tokens for
        this environment.
      </Note>
    );
  } else if (isForbidden) {
    body = (
      <Note type="warning">
        Gafaelfawr refused this request: your account does not hold the{' '}
        <code>{GITHUB_PROJECTS_API_SCOPE}</code> scope that the GitHub projects
        API requires. Contact your administrator to request it.
      </Note>
    );
  } else if (error && isLoadFailure) {
    body = (
      <div className={styles.state}>
        <ErrorMessage
          strategy="dynamic"
          message="Failed to load GitHub project templates"
        />
        <p className={styles.errorDetail}>{error.message}</p>
        <Button
          appearance="outline"
          tone="secondary"
          size="sm"
          onClick={() => refetch()}
        >
          Retry
        </Button>
      </div>
    );
  } else {
    body = (
      <>
        {error && (
          <GitHubProjectRefreshFailure
            subject="the GitHub project templates"
            error={error}
            onRetry={() => refetch()}
            className={styles.refreshFailure}
          />
        )}
        <GitHubProjectTemplatesTable
          templates={templates ?? []}
          projectCounts={projectCounts}
          onDisableTemplate={disableTemplate}
          onEnableTemplate={enableTemplate}
          onDeleteTemplate={deleteTemplate}
        />
      </>
    );
  }

  return (
    <div>
      <h1>GitHub project templates</h1>
      <Lede>
        A template is a pre-approved shape for GitHub projects. Services such as
        Templatebot provision a project from a template for each repository they
        create, without holding the admin scope that registering projects
        directly requires.
      </Lede>
      <p>
        A template fixes everything about the projects provisioned from it
        except the repository: the owners whose repositories may use it, an
        optional pattern their names must match, and the workflow, environment,
        ref, scopes, and token lifetime each project gets. See the Gafaelfawr
        documentation on{' '}
        <a href={PROVISIONING_GUIDE_URL}>
          provisioning projects from templates
        </a>
        .
      </p>

      {/* Creating cannot succeed where Gafaelfawr has no token exchange or
          refuses the admin, so the button is offered only elsewhere. */}
      {!isNotConfigured && !isForbidden && (
        <div className={styles.toolbar}>
          <Button as={Link} href={NEW_GITHUB_PROJECT_TEMPLATE_PATH}>
            New template
          </Button>
        </div>
      )}

      {body}
    </div>
  );
}
