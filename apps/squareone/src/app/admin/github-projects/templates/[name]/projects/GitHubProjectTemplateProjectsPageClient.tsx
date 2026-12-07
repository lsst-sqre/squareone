'use client';

import {
  type GitHubProjectFilters,
  toGafaelfawrErrorInfo,
  useGitHubProjects,
  useGitHubProjectTemplate,
} from '@lsst-sqre/gafaelfawr-client';
import { Button, ErrorMessage, Note } from '@lsst-sqre/squared';
import Link from 'next/link';
import type React from 'react';
import { useMemo } from 'react';

import GitHubProjectRefreshFailure from '../../../../../../components/GitHubProjectRefreshFailure';
import GitHubProjectsTable from '../../../../../../components/GitHubProjectsTable';
import { useGitHubProjectActions } from '../../../../../../hooks/useGitHubProjectActions';
import { useRepertoireUrl } from '../../../../../../hooks/useRepertoireUrl';
import useRepositoryFilterParam from '../../../../../../hooks/useRepositoryFilterParam';
import {
  GITHUB_PROJECT_TEMPLATE_GONE_MESSAGE,
  GITHUB_PROJECTS_API_SCOPE,
} from '../../../../../../lib/githubProjects/errors';
import {
  GITHUB_PROJECT_TEMPLATES_PATH,
  githubProjectTemplatePath,
  isGitHubProjectTemplateName,
  newGitHubProjectPath,
} from '../../../../../../lib/githubProjects/paths';
import styles from './GitHubProjectTemplateProjectsPageClient.module.css';

export type GitHubProjectTemplateProjectsPageClientProps = {
  /**
   * The `[name]` route segment, as Next hands it over (decoded). Anything but
   * a lowercase slug names no template, and is shown as not found without a
   * request.
   */
  templateName: string;
};

/** The way back to the templates listing, which every state offers. */
function BackLink() {
  return (
    <p className={styles.backLink}>
      <Link href={GITHUB_PROJECT_TEMPLATES_PATH}>
        &larr; Back to GitHub project templates
      </Link>
    </p>
  );
}

/**
 * The page around one of its states: the way back, then a heading naming the
 * template, linked to the template's page once the template is known to
 * exist.
 */
function PageFrame({
  templateName,
  linkTemplate = false,
  children,
}: {
  templateName: string;
  linkTemplate?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={styles.container}>
      <BackLink />
      <h1 className={styles.heading}>
        Projects provisioned from{' '}
        {linkTemplate ? (
          <Link href={githubProjectTemplatePath(templateName)}>
            {templateName}
          </Link>
        ) : (
          templateName
        )}
      </h1>
      {children}
    </div>
  );
}

/** The not-found note for a template that does not exist. */
function TemplateNotFound({ templateName }: { templateName: string }) {
  return (
    <PageFrame templateName={templateName}>
      <Note type="warning">
        <h2 className={styles.errorHeading}>Template not found</h2>
        <p>{GITHUB_PROJECT_TEMPLATE_GONE_MESSAGE}</p>
      </Note>
    </PageFrame>
  );
}

/**
 * The listing of a template that can exist: loads the template and the
 * projects provisioned from it, and decides which answer the page shows.
 */
function TemplateProjects({ templateName }: { templateName: string }) {
  const repertoireUrl = useRepertoireUrl();
  // Gafaelfawr filters by template, so only these projects are loaded. A
  // memoized object, so every render asks for the same thing.
  const filters = useMemo<GitHubProjectFilters>(
    () => ({ template: templateName }),
    [templateName]
  );
  const projectsQuery = useGitHubProjects(filters, repertoireUrl);
  const templateQuery = useGitHubProjectTemplate(templateName, repertoireUrl);
  const { filter, setFilter } = useRepositoryFilterParam();
  const { disableProject, enableProject, deleteProject } =
    useGitHubProjectActions(repertoireUrl);

  const { projects } = projectsQuery;
  const { template } = templateQuery;

  // Without token exchange every GitHub route answers 404, the template's
  // included, so the collection's 404 is checked first: it says why.
  if (projectsQuery.isNotConfigured) {
    return (
      <PageFrame templateName={templateName}>
        <Note type="info">
          GitHub Actions token exchange is not enabled in this environment, so
          there are no GitHub projects or templates to manage here. Ask your
          Phalanx administrator to enable it in Gafaelfawr if a workflow needs
          tokens for this environment.
        </Note>
      </PageFrame>
    );
  }

  // `isPending`, not `isLoading`: a first load paused for want of a network
  // connection is not loading, but has nothing to show either. Both queries
  // are enabled for any name that gets here (an invalid one is turned away
  // first), so neither stays pending without fetching. This comes before the
  // template's 404 so that the 404 waits for the collection's answer, which
  // says whether token exchange is turned off.
  if (projectsQuery.isPending || templateQuery.isPending) {
    return (
      <PageFrame templateName={templateName}>
        <p className={styles.state}>Loading GitHub projects…</p>
      </PageFrame>
    );
  }

  // Gafaelfawr filters projects by any template name, answering an unknown
  // one with an empty list, so the template's own 404 is what tells a stale
  // link from a template without projects. It does so even when an earlier
  // fetch had loaded the template: the template is gone.
  if (templateQuery.isNotFound) {
    return <TemplateNotFound templateName={templateName} />;
  }

  const error = templateQuery.error ?? projectsQuery.error;
  const retry = () => {
    if (templateQuery.error || !template) templateQuery.refetch();
    if (projectsQuery.error || !projects) projectsQuery.refetch();
  };

  // A failure takes the listing's place only when one of the two never
  // loaded: a failed refetch leaves TanStack Query's cached data in place.
  if (!template || !projects) {
    const isForbidden = !!error && toGafaelfawrErrorInfo(error).status === 403;

    return (
      <PageFrame templateName={templateName}>
        {isForbidden ? (
          <Note type="warning">
            Gafaelfawr refused this request: your account does not hold the{' '}
            <code>{GITHUB_PROJECTS_API_SCOPE}</code> scope that the GitHub
            projects API requires. Contact your administrator to request it.
          </Note>
        ) : (
          <div className={styles.state}>
            <ErrorMessage
              strategy="dynamic"
              message="Failed to load the projects of this template"
            />
            <p className={styles.errorDetail}>
              {error?.message ?? 'The projects could not be loaded.'}
            </p>
            <Button
              appearance="outline"
              tone="secondary"
              size="sm"
              onClick={retry}
            >
              Retry
            </Button>
          </div>
        )}
      </PageFrame>
    );
  }

  return (
    <PageFrame templateName={templateName} linkTemplate>
      {error && (
        <GitHubProjectRefreshFailure
          subject="the projects of this template"
          error={error}
          onRetry={retry}
        />
      )}
      <p className={styles.intro}>
        The GitHub projects provisioned from this template. Each project kept
        the settings the template had when it was provisioned, so later edits to
        the template have not changed them.
      </p>

      <div className={styles.toolbar}>
        {template.enabled ? (
          <Button as={Link} href={newGitHubProjectPath(template.name)}>
            Provision a project
          </Button>
        ) : (
          <>
            <Button
              type="button"
              disabled
              aria-describedby="provision-unavailable"
            >
              Provision a project
            </Button>
            <p id="provision-unavailable" className={styles.muted}>
              Enable the template to provision projects from it.
            </p>
          </>
        )}
      </div>

      <GitHubProjectsTable
        projects={projects}
        filter={filter}
        onFilterChange={setFilter}
        emptyMessage={`No projects have been provisioned from ${template.name} yet.`}
        onDisableProject={disableProject}
        onEnableProject={enableProject}
        onDeleteProject={deleteProject}
      />
    </PageFrame>
  );
}

/**
 * Client container for the `/admin/github-projects/templates/[name]/projects`
 * page: the GitHub projects provisioned from one template.
 *
 * The listing is the projects listing's, narrowed to one template: the same
 * {@link GitHubProjectsTable}, with its repository filter kept in the URL's
 * `q` parameter and its disable, enable and delete row actions
 * ({@link useGitHubProjectActions}), fed by Gafaelfawr's own `template`
 * filter rather than by filtering every project in the browser. The heading
 * names the template and links to its page, and a "Provision a project"
 * button opens the registration form with the template chosen, unavailable
 * while the template is disabled, since Gafaelfawr then refuses to provision
 * from it.
 *
 * The page also loads the template itself, because Gafaelfawr answers the
 * filtered request for an unknown template with an empty list: the
 * template's 404 is what makes a stale link a not-found, with a way back to
 * the templates, rather than an empty table. A name no template can have is
 * not found without asking Gafaelfawr anything.
 *
 * The other answers follow the projects listing: a 404 on the collection
 * route means token exchange is not enabled here (a note, no retry), a 403 is
 * Gafaelfawr disagreeing with the page gate (a warning naming the scope it
 * wants, no retry), and anything else may succeed on a second try, so it
 * offers a retry of whichever request failed. As there, the 403 and other
 * failures take the listing's place only while the template or its projects
 * have yet to load. Once both have, a failed refetch of either keeps the
 * listing, with a warning above it and a retry of whichever failed
 * ({@link GitHubProjectRefreshFailure}); the template's 404 still says it is
 * gone.
 *
 * Every request is made from the browser: `/admin` sits behind a Gafaelfawr
 * ingress, so the server has nothing to prefetch with. The page sits behind
 * the `githubProjects` page-scope gate applied by `page.tsx`, inside the
 * `<Suspense>` boundary the URL filter needs.
 */
export default function GitHubProjectTemplateProjectsPageClient({
  templateName,
}: GitHubProjectTemplateProjectsPageClientProps) {
  if (!isGitHubProjectTemplateName(templateName)) {
    return <TemplateNotFound templateName={templateName} />;
  }
  return <TemplateProjects templateName={templateName} />;
}
