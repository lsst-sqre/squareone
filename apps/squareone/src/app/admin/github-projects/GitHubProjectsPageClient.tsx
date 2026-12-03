'use client';

import {
  type GitHubProjectFilters,
  toGafaelfawrErrorInfo,
  useGitHubProjects,
} from '@lsst-sqre/gafaelfawr-client';
import { Button, ErrorMessage, Note } from '@lsst-sqre/squared';
import Link from 'next/link';

import GitHubProjectRefreshFailure from '../../../components/GitHubProjectRefreshFailure';
import GitHubProjectsTable from '../../../components/GitHubProjectsTable';
import { Lede } from '../../../components/Typography';
import { useGitHubProjectActions } from '../../../hooks/useGitHubProjectActions';
import { useRepertoireUrl } from '../../../hooks/useRepertoireUrl';
import useRepositoryFilterParam from '../../../hooks/useRepositoryFilterParam';
import { GITHUB_PROJECTS_API_SCOPE } from '../../../lib/githubProjects/errors';
import { NEW_GITHUB_PROJECT_PATH } from '../../../lib/githubProjects/paths';
import styles from './GitHubProjectsPageClient.module.css';

/** Gafaelfawr's guide to GitHub Actions token exchange. */
const GITHUB_ACTIONS_GUIDE_URL =
  'https://gafaelfawr.lsst.io/user-guide/github-actions.html';

/**
 * No server-side filters: the listing loads every project and the repository
 * filter narrows them in the browser. A constant, so every render asks for
 * the same thing.
 */
const ALL_PROJECTS: GitHubProjectFilters = {};

/**
 * Client container for the `/admin/github-projects` listing page.
 *
 * Resolves Gafaelfawr through Repertoire service discovery (falling back to
 * `/auth/api/v1`) and lists every GitHub project registered for GitHub
 * Actions token exchange. The table itself is presentational
 * ({@link GitHubProjectsTable}); this component owns the repository filter,
 * which it keeps in the URL's `q` parameter so a filtered view can be shared,
 * hands the table each row's disable, enable and delete actions
 * ({@link useGitHubProjectActions}), whose changes the listing shows as soon
 * as Gafaelfawr confirms them, and decides *which* answer the listing
 * produced, because Gafaelfawr's failures here are not interchangeable:
 *
 * - **404** on the collection route means token exchange is not enabled in
 *   this environment. That is a deployment fact, not a fault, so it renders
 *   as an informational note, without a retry that could never succeed.
 * - **403** means Gafaelfawr disagrees with the `adminPageScopes` mapping that
 *   let the reader through the page gate. Also not retryable, so it names the
 *   scope the API wants instead.
 * - Anything else (a 5xx, a network failure) may well succeed on a second
 *   try, so it gets the message and a retry button.
 *
 * The 403 and other failures take the table's place only while no listing has
 * loaded. Once one has, a failed refetch (the tab regaining focus while
 * Gafaelfawr is down, say) keeps the table, with a warning above it and a
 * retry ({@link GitHubProjectRefreshFailure}). A 404 shows the "not enabled"
 * note whenever it comes, over a loaded listing too: with token exchange
 * turned off, none of the listed projects can be changed.
 *
 * Every request is made from the browser: `/admin` sits behind a Gafaelfawr
 * ingress, so the server has nothing to prefetch with. The page sits behind
 * the `githubProjects` page-scope gate applied by `page.tsx`, inside the
 * `<Suspense>` boundary the URL filter needs.
 */
export default function GitHubProjectsPageClient() {
  const repertoireUrl = useRepertoireUrl();
  const { projects, isPending, error, isNotConfigured, refetch } =
    useGitHubProjects(ALL_PROJECTS, repertoireUrl);
  const { filter, setFilter } = useRepositoryFilterParam();
  const { disableProject, enableProject, deleteProject } =
    useGitHubProjectActions(repertoireUrl);

  // Only a listing that never loaded gives way to a failure: TanStack Query
  // keeps the loaded projects when a refetch fails.
  const isLoadFailure = Boolean(error) && projects === undefined;
  const isForbidden =
    isLoadFailure && toGafaelfawrErrorInfo(error).status === 403;

  let body: React.ReactNode;
  // `isPending`, not `isLoading`: a first load paused for want of a network
  // connection is not loading, but has no listing to show either.
  if (isPending) {
    body = <div className={styles.state}>Loading GitHub projects…</div>;
  } else if (isNotConfigured) {
    body = (
      <Note type="info">
        GitHub Actions token exchange is not enabled in this environment, so
        there are no GitHub projects to manage here. Ask your Phalanx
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
          message="Failed to load GitHub projects"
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
            subject="the GitHub projects"
            error={error}
            onRetry={() => refetch()}
            className={styles.refreshFailure}
          />
        )}
        <GitHubProjectsTable
          projects={projects ?? []}
          filter={filter}
          onFilterChange={setFilter}
          onDisableProject={disableProject}
          onEnableProject={enableProject}
          onDeleteProject={deleteProject}
        />
      </>
    );
  }

  return (
    <div>
      <h1>GitHub projects</h1>
      <Lede>
        GitHub projects let GitHub Actions workflows exchange the ID token
        GitHub issues them for a short-lived Gafaelfawr token, instead of
        storing a long-lived token as a repository secret.
      </Lede>
      <p>
        Each project names a repository and the scopes its tokens may carry, and
        can also require a particular workflow, environment, or Git ref. See the
        Gafaelfawr documentation on{' '}
        <a href={GITHUB_ACTIONS_GUIDE_URL}>GitHub Actions token exchange</a> for
        how a workflow requests a token.
      </p>

      {/* Registering cannot succeed where Gafaelfawr has no token exchange or
          refuses the admin, so the button is offered only elsewhere. */}
      {!isNotConfigured && !isForbidden && (
        <div className={styles.toolbar}>
          <Button as={Link} href={NEW_GITHUB_PROJECT_PATH}>
            Register a GitHub project
          </Button>
        </div>
      )}

      {body}
    </div>
  );
}
