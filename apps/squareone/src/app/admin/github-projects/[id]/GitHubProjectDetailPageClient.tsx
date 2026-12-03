'use client';

import {
  type GitHubProject,
  type GitHubProjectUpdate,
  toGafaelfawrErrorInfo,
  useGitHubProject,
  useUpdateGitHubProject,
} from '@lsst-sqre/gafaelfawr-client';
import {
  Badge,
  Button,
  ErrorMessage,
  KeyValueList,
  Note,
} from '@lsst-sqre/squared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type React from 'react';
import { useEffect, useRef, useState } from 'react';

import GitHubProjectForm from '../../../../components/GitHubProjectForm';
import {
  DeleteGitHubProjectModal,
  DisableGitHubProjectModal,
} from '../../../../components/GitHubProjectModals';
import GitHubProjectRefreshFailure from '../../../../components/GitHubProjectRefreshFailure';
import GitHubProjectWorkflowSnippet from '../../../../components/GitHubProjectWorkflowSnippet';
import { useGitHubProjectActions } from '../../../../hooks/useGitHubProjectActions';
import { useLastLoadedLoginInfo } from '../../../../hooks/useLastLoadedLoginInfo';
import { useRepertoireUrl } from '../../../../hooks/useRepertoireUrl';
import { useStaticConfig } from '../../../../hooks/useStaticConfig';
import {
  describeGitHubProjectFailure,
  GITHUB_PROJECT_GONE_MESSAGE,
  GITHUB_PROJECTS_API_SCOPE,
  GitHubProjectFailureError,
} from '../../../../lib/githubProjects/errors';
import {
  type GitHubProjectFormValues,
  type GitHubProjectScopeOption,
  githubProjectScopeOptions,
  toGitHubProjectFormValues,
  toGitHubProjectUpdate,
} from '../../../../lib/githubProjects/formValues';
import {
  GITHUB_PROJECTS_PATH,
  githubProjectTemplatePath,
  parseGitHubProjectId,
} from '../../../../lib/githubProjects/paths';
import { formatUtcTimestamp } from '../../../../lib/utils/dateFormatters';
import styles from './GitHubProjectDetailPageClient.module.css';

export type GitHubProjectDetailPageClientProps = {
  /**
   * The `[id]` route segment, as Next hands it over. Anything but a positive
   * integer names no project, and is shown as not found without a request.
   */
  projectId: string;
  /**
   * Whether the admin arrived from provisioning a repository that had already
   * been provisioned from the same template (Gafaelfawr's 200), so the page
   * says that this project already existed and nothing was changed.
   */
  alreadyProvisioned?: boolean;
};

/** Placeholder for a metadata field Gafaelfawr left null. */
const EMPTY_VALUE = '—';

/** A confirmation the page can have open. */
type ConfirmedAction = 'disable' | 'delete';

/** The message of anything an action handler rejected with. */
function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

type ProjectEditSectionProps = {
  /** The project, as loaded; the form is seeded from it when it mounts. */
  project: GitHubProject;
  /** The scopes the form offers. */
  availableScopes: GitHubProjectScopeOption[];
  /** Send a PATCH and resolve with the updated project. */
  onSave: (patch: GitHubProjectUpdate) => Promise<GitHubProject>;
  /** Whether a save is in flight. */
  isSaving: boolean;
  /**
   * Whether the latest refresh of login info came back without it, so the
   * scopes offered are those last loaded and a save is refused for want of a
   * CSRF token until login info loads again.
   */
  isLoginRefreshFailed: boolean;
  /** Fetch login info again. */
  onRetryLogin: () => void;
};

/**
 * The edit form of the detail page and what it says about the last save.
 *
 * The form reads its default values once, so this keeps the values it was
 * seeded with and saves only the difference from them
 * ({@link toGitHubProjectUpdate}): a field someone else changed in the
 * meantime is left alone, and a save with nothing changed sends nothing.
 * After a save the form starts again from Gafaelfawr's answer, so it shows
 * what was stored (such as the bot username derived again for a cleared one)
 * and the next save is measured from there. Keyboard focus, which the
 * remounted form drops, moves to the note saying the changes were saved.
 *
 * A refresh of login info that came back without it is a warning above the
 * form, with a retry; the form, and what was typed in it, stays.
 */
function ProjectEditSection({
  project,
  availableScopes,
  onSave,
  isSaving,
  isLoginRefreshFailed,
  onRetryLogin,
}: ProjectEditSectionProps) {
  const [seed, setSeed] = useState<{
    values: GitHubProjectFormValues;
    generation: number;
  }>(() => ({ values: toGitHubProjectFormValues(project), generation: 0 }));
  const [outcome, setOutcome] = useState<'saved' | 'unchanged' | null>(null);
  const savedNoteRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (seed.generation > 0) {
      savedNoteRef.current?.focus();
    }
  }, [seed.generation]);

  const handleSubmit = async (values: GitHubProjectFormValues) => {
    // A new attempt supersedes the last one's outcome, so a stale "saved"
    // note never sits above a failure.
    setOutcome(null);
    const patch = toGitHubProjectUpdate(seed.values, values);
    if (Object.keys(patch).length === 0) {
      setOutcome('unchanged');
      return;
    }

    let updated: GitHubProject;
    try {
      updated = await onSave(patch);
    } catch (error) {
      // Rethrown for the form, which shows it on the field Gafaelfawr's
      // `loc` names, or above the form, with the admin's input intact.
      throw new GitHubProjectFailureError(
        describeGitHubProjectFailure(error, {
          notFound: GITHUB_PROJECT_GONE_MESSAGE,
        })
      );
    }
    setSeed((current) => ({
      values: toGitHubProjectFormValues(updated),
      generation: current.generation + 1,
    }));
    setOutcome('saved');
  };

  return (
    <section className={styles.section} aria-labelledby="edit-project">
      <h2 id="edit-project">Edit project</h2>
      <p>
        Changes apply to the tokens minted from now on. Tokens already minted
        for this project are not affected: they keep their scopes and lifetime
        until they expire. Disable the project to revoke them.
      </p>
      {isLoginRefreshFailed && (
        <GitHubProjectRefreshFailure
          subject="the sign-in information"
          onRetry={onRetryLogin}
          className={styles.loginRefreshFailure}
        />
      )}
      <div className={styles.sectionWide} role="status">
        {outcome === 'saved' && (
          <div ref={savedNoteRef} tabIndex={-1} className={styles.savedNote}>
            <Note type="tip">
              <p>
                Changes saved. The details above show the project as Gafaelfawr
                stored it.
              </p>
            </Note>
          </div>
        )}
        {outcome === 'unchanged' && (
          <Note type="info">
            <p>No changes to save: the form matches the project.</p>
          </Note>
        )}
      </div>
      <div className={styles.sectionWide}>
        <GitHubProjectForm
          key={seed.generation}
          mode="edit"
          availableScopes={availableScopes}
          defaultValues={seed.values}
          onSubmit={handleSubmit}
          isSubmitting={isSaving}
        />
      </div>
    </section>
  );
}

/**
 * Client container for the `/admin/github-projects/[id]` detail page.
 *
 * Holds a project's life after registration: what Gafaelfawr recorded about
 * it (the pinned repository and owner ids, the bot username it derived, who
 * created and last changed it), a workflow snippet that obtains a token for
 * it against this site's base URL ({@link GitHubProjectWorkflowSnippet}), an
 * edit form, disabling or enabling it, and deleting it.
 *
 * Editing reuses {@link GitHubProjectForm} in `edit` mode and sends a sparse
 * PATCH of the changed fields (see `ProjectEditSection`). Disabling and
 * deleting revoke the project's outstanding tokens, so each asks for
 * confirmation first in the dialogs the listing uses, and a failure is shown
 * in the dialog; enabling revokes nothing and applies at once, with a refusal
 * (Gafaelfawr's 409 for a project that would overlap another enabled one)
 * shown beside the button. A delete returns to the listing, which the delete
 * has already pruned.
 *
 * The load fails in three distinguishable ways, following the listing: a 404
 * (or an id that cannot be a project's) is a stale link, shown as not found
 * with a way back and no retry; a 403 is Gafaelfawr disagreeing with the page
 * gate, so it names the scope the API wants; anything else may succeed on a
 * second try, so it offers a retry. Only a project that never loaded gives the
 * page over to a failure, though. Once one has, a failed refetch (the tab
 * regaining focus while Gafaelfawr is down, say) keeps the page, the edit form
 * and what was typed in it, with a warning above them and a retry
 * ({@link GitHubProjectRefreshFailure}); only a 404, the project gone, still
 * takes the page's place.
 *
 * Provisioning a repository already provisioned from the same template lands
 * here with `alreadyProvisioned`, and the page then says that the project
 * already existed.
 *
 * The edit form offers the scopes login info says this environment configures
 * and saves with its CSRF token, so only login info that has loaded shows it.
 * A first load that fails gives the form's place to a note with a retry; a
 * later refresh that comes back without login info keeps the form, on the
 * login info last loaded ({@link useLastLoadedLoginInfo}), under a warning
 * with a retry. The rest of the page does not depend on login info.
 *
 * The page sits behind the `githubProjects` page-scope gate applied by
 * `page.tsx`.
 */
export default function GitHubProjectDetailPageClient({
  projectId: projectIdSegment,
  alreadyProvisioned = false,
}: GitHubProjectDetailPageClientProps) {
  const router = useRouter();
  const repertoireUrl = useRepertoireUrl();
  const { baseUrl } = useStaticConfig();
  const projectId = parseGitHubProjectId(projectIdSegment);

  const {
    loginInfo,
    isLoading: loginLoading,
    isRefreshFailed: loginRefreshFailed,
    refetch: refetchLoginInfo,
  } = useLastLoadedLoginInfo();
  const { updateGitHubProject, isUpdating } =
    useUpdateGitHubProject(repertoireUrl);
  const { disableProject, enableProject, deleteProject } =
    useGitHubProjectActions(repertoireUrl);

  const [confirmation, setConfirmation] = useState<ConfirmedAction | null>(
    null
  );
  const [isConfirmPending, setIsConfirmPending] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [isEnabling, setIsEnabling] = useState(false);
  const [enableError, setEnableError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDeleted, setIsDeleted] = useState(false);

  // The buttons that open the confirmations, where focus returns when one
  // closes: the status button outlives a disable (it turns into Enable), so
  // focus is placed on it explicitly rather than left to the dialog.
  const statusButtonRef = useRef<HTMLButtonElement>(null);
  const deleteButtonRef = useRef<HTMLButtonElement>(null);

  // Stop asking for a project that is on its way out. The delete drops the
  // project's cache entry on success, and an observer still subscribed then
  // refetches it straight into a 404: a load error for a delete that worked.
  // Pausing through `enabled` from the moment the request starts closes that
  // window while keeping the id, and so the query key and the cached project
  // behind the confirmation; a failed delete resumes the query.
  const { project, isPending, error, isNotFound, refetch } = useGitHubProject(
    projectId ?? undefined,
    repertoireUrl,
    { enabled: !isDeleting && !isDeleted }
  );

  const handleConfirm = async () => {
    if (!project || !confirmation) return;
    setIsConfirmPending(true);
    setConfirmError(null);
    if (confirmation === 'delete') {
      setIsDeleting(true);
    }
    try {
      if (confirmation === 'delete') {
        await deleteProject(project);
        setIsDeleted(true);
        router.push(GITHUB_PROJECTS_PATH);
        return;
      }
      await disableProject(project);
      setConfirmation(null);
    } catch (caught) {
      setConfirmError(messageOf(caught));
      setIsDeleting(false);
    } finally {
      setIsConfirmPending(false);
    }
  };

  const handleCancel = () => {
    if (isConfirmPending) return;
    setConfirmation(null);
    setConfirmError(null);
  };

  const requestConfirmation = (action: ConfirmedAction) => {
    setEnableError(null);
    setConfirmError(null);
    setConfirmation(action);
  };

  /** Return focus to `target` once a confirmation has closed. */
  const focusOnClose =
    (target: React.RefObject<HTMLButtonElement | null>) => (event: Event) => {
      if (!target.current) return;
      event.preventDefault();
      target.current.focus();
    };

  const handleEnable = async () => {
    if (!project || isEnabling) return;
    setEnableError(null);
    setIsEnabling(true);
    try {
      await enableProject(project);
    } catch (caught) {
      setEnableError(messageOf(caught));
    } finally {
      setIsEnabling(false);
    }
  };

  const backLink = (
    <p className={styles.backLink}>
      <Link href={GITHUB_PROJECTS_PATH}>&larr; Back to GitHub projects</Link>
    </p>
  );

  // The project is gone and its cache entry with it, so every branch below
  // would misreport that. This stands in until the listing has loaded.
  if (isDeleted) {
    return (
      <div>
        <h1>GitHub project</h1>
        <p className={styles.state}>
          Project deleted. Returning to the GitHub projects…
        </p>
      </div>
    );
  }

  // Ahead of the loading state: an id that cannot be a project's never
  // enables the query, which so stays pending. A 404 says the project is gone
  // even when an earlier fetch had loaded it.
  if (projectId === null || isNotFound) {
    return (
      <div>
        <h1>GitHub project</h1>
        <Note type="warning">
          <h2 className={styles.errorHeading}>Project not found</h2>
          <p>{GITHUB_PROJECT_GONE_MESSAGE}</p>
        </Note>
        {backLink}
      </div>
    );
  }

  // `isPending`, not `isLoading`: a first load paused for want of a network
  // connection is not loading, but has no project to show either.
  if (isPending) {
    return (
      <div>
        <h1>GitHub project</h1>
        {backLink}
        <p className={styles.state}>Loading GitHub project…</p>
      </div>
    );
  }

  // A failure takes the page's place only when no project has loaded: a
  // failed refetch leaves TanStack Query's cached project in place.
  if (!project) {
    const isForbidden = !!error && toGafaelfawrErrorInfo(error).status === 403;

    return (
      <div>
        <h1>GitHub project</h1>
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
              message="Failed to load this GitHub project"
            />
            <p className={styles.errorDetail}>
              {error?.message ?? 'The project could not be loaded.'}
            </p>
            <Button
              appearance="outline"
              tone="secondary"
              size="sm"
              onClick={() => refetch()}
            >
              Retry
            </Button>
          </div>
        )}
        {backLink}
      </div>
    );
  }

  const metadata: { key: string; value: React.ReactNode }[] = [
    { key: 'Project ID', value: <code>{project.id}</code> },
    {
      key: 'Repository',
      value: (
        // The repository on GitHub, so an ordinary anchor rather than a
        // `next/link` route transition.
        <a href={`https://github.com/${project.repository}`} rel="noreferrer">
          {project.repository}
        </a>
      ),
    },
    { key: 'Bot username', value: <code>{project.username}</code> },
    { key: 'Repository ID', value: <code>{project.repository_id}</code> },
    { key: 'Owner ID', value: <code>{project.repository_owner_id}</code> },
    {
      key: 'Template',
      value: project.template ? (
        <Link href={githubProjectTemplatePath(project.template)}>
          {project.template}
        </Link>
      ) : (
        <span className={styles.muted}>Created directly</span>
      ),
    },
    {
      key: 'Status',
      value: project.enabled ? (
        <Badge color="green" size="sm">
          Enabled
        </Badge>
      ) : (
        <Badge color="gray" size="sm">
          Disabled
        </Badge>
      ),
    },
    { key: 'Requested by', value: project.requested_by ?? EMPTY_VALUE },
    { key: 'Created', value: formatUtcTimestamp(project.created) },
    { key: 'Created by', value: project.created_by },
    { key: 'Modified', value: formatUtcTimestamp(project.modified) },
    { key: 'Modified by', value: project.modified_by },
  ];

  return (
    <div className={styles.container}>
      {backLink}
      <h1 className={styles.heading}>{project.repository}</h1>
      {error ? (
        <GitHubProjectRefreshFailure
          subject="this GitHub project"
          error={error}
          onRetry={() => refetch()}
        />
      ) : null}
      {alreadyProvisioned && project.template ? (
        <Note type="info">
          <p>
            This repository had already been provisioned from the{' '}
            {project.template} template, so Gafaelfawr changed nothing and
            returned the existing project.
          </p>
        </Note>
      ) : null}
      {project.description ? <p>{project.description}</p> : null}

      <KeyValueList className={styles.metadata} items={metadata} />

      <GitHubProjectWorkflowSnippet
        project={project}
        baseUrl={baseUrl}
        className={styles.section}
      />

      {/* Without login info the form would offer none of the configured
          scopes, describing the project's own as not configured, and its
          save would be refused. */}
      {loginInfo ? (
        <ProjectEditSection
          project={project}
          availableScopes={githubProjectScopeOptions(
            loginInfo.config.scopes,
            project.scopes
          )}
          onSave={(patch) => updateGitHubProject(project.id, patch)}
          isSaving={isUpdating}
          isLoginRefreshFailed={loginRefreshFailed}
          onRetryLogin={() => refetchLoginInfo()}
        />
      ) : (
        <section className={styles.section} aria-labelledby="edit-project">
          <h2 id="edit-project">Edit project</h2>
          {loginLoading ? (
            <p>Loading…</p>
          ) : (
            <div className={styles.sectionWide}>
              <Note type="warning">
                <p>
                  <strong>The sign-in information could not be loaded.</strong>{' '}
                  The edit form needs it for the scopes this environment
                  configures, and to save changes.
                </p>
                <div className={styles.noteActions}>
                  <Button
                    appearance="outline"
                    tone="secondary"
                    size="sm"
                    onClick={() => refetchLoginInfo()}
                  >
                    Retry
                  </Button>
                </div>
              </Note>
            </div>
          )}
        </section>
      )}

      <section className={styles.section} aria-labelledby="project-status">
        <h2 id="project-status">
          {project.enabled ? 'Disable project' : 'Enable project'}
        </h2>
        {project.enabled ? (
          <p>
            Disabling the project stops every workflow run from exchanging its
            ID token through it and revokes the tokens already minted for it.
            You can enable it again later.
          </p>
        ) : (
          <p>
            The project is disabled, so no workflow run can exchange its ID
            token through it. Enabling it is refused if its constraints would
            overlap another enabled project for the same repository.
          </p>
        )}
        {enableError !== null && (
          <div role="alert" className={styles.sectionWide}>
            <Note type="warning">
              <p>
                <strong>Could not enable the project.</strong> {enableError}
              </p>
            </Note>
          </div>
        )}
        {/* One button whose action follows the status, and which stays
            focusable while enabling, so focus stays on it when a disable or
            enable changes the status. */}
        <Button
          ref={statusButtonRef}
          type="button"
          variant={project.enabled ? 'danger' : 'primary'}
          loading={isEnabling}
          focusableWhenLoading
          onClick={() =>
            project.enabled ? requestConfirmation('disable') : handleEnable()
          }
        >
          {project.enabled ? 'Disable project' : 'Enable project'}
        </Button>
      </section>

      <section className={styles.section} aria-labelledby="delete-project">
        <h2 id="delete-project">Delete project</h2>
        <p>
          Deleting the project revokes the tokens already minted for it and
          cannot be undone. A replacement is a new project, registered again.
        </p>
        <Button
          ref={deleteButtonRef}
          type="button"
          variant="danger"
          onClick={() => requestConfirmation('delete')}
        >
          Delete project
        </Button>
      </section>

      <DisableGitHubProjectModal
        isOpen={confirmation === 'disable'}
        repository={project.repository}
        onConfirm={handleConfirm}
        onCancel={handleCancel}
        isDisabling={isConfirmPending}
        error={confirmError}
        onCloseAutoFocus={focusOnClose(statusButtonRef)}
      />
      <DeleteGitHubProjectModal
        isOpen={confirmation === 'delete'}
        repository={project.repository}
        onConfirm={handleConfirm}
        onCancel={handleCancel}
        isDeleting={isConfirmPending}
        error={confirmError}
        onCloseAutoFocus={focusOnClose(deleteButtonRef)}
      />
    </div>
  );
}
