'use client';

import {
  type GitHubProjectFilters,
  type GitHubProjectTemplate,
  type GitHubProjectTemplateUpdate,
  toGafaelfawrErrorInfo,
  useGitHubProjects,
  useGitHubProjectTemplate,
  useUpdateGitHubProjectTemplate,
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
import { DeleteGitHubProjectTemplateModal } from '../../../../../components/GitHubProjectModals';
import GitHubProjectRefreshFailure from '../../../../../components/GitHubProjectRefreshFailure';
import GitHubProjectTemplateForm from '../../../../../components/GitHubProjectTemplateForm';
import { useGitHubProjectTemplateActions } from '../../../../../hooks/useGitHubProjectTemplateActions';
import { useLastLoadedLoginInfo } from '../../../../../hooks/useLastLoadedLoginInfo';
import { useRepertoireUrl } from '../../../../../hooks/useRepertoireUrl';
import {
  describeGitHubProjectFailure,
  GITHUB_OWNERS_UNAVAILABLE_MESSAGE,
  GITHUB_PROJECT_TEMPLATE_GONE_MESSAGE,
  GITHUB_PROJECTS_API_SCOPE,
  GitHubProjectFailureError,
} from '../../../../../lib/githubProjects/errors';
import {
  type GitHubProjectScopeOption,
  githubProjectScopeOptions,
} from '../../../../../lib/githubProjects/formValues';
import {
  GITHUB_PROJECT_TEMPLATES_PATH,
  githubProjectTemplateProjectsPath,
  isGitHubProjectTemplateName,
  newGitHubProjectPath,
} from '../../../../../lib/githubProjects/paths';
import { countProjectsByTemplate } from '../../../../../lib/githubProjects/projectCounts';
import {
  type GitHubProjectTemplateFormValues,
  toGitHubProjectTemplateFormValues,
  toGitHubProjectTemplateUpdate,
} from '../../../../../lib/githubProjects/templateFormValues';
import { formatUtcTimestamp } from '../../../../../lib/utils/dateFormatters';
import styles from './GitHubProjectTemplateDetailPageClient.module.css';

export type GitHubProjectTemplateDetailPageClientProps = {
  /**
   * The `[name]` route segment, as Next hands it over (decoded). Anything but
   * a lowercase slug names no template, and is shown as not found without a
   * request.
   */
  templateName: string;
};

/** Placeholder for a value that is not known. */
const EMPTY_VALUE = '—';

/**
 * Every project, unfiltered, which the project count is taken from: the same
 * request, and cache entry, as the projects and templates listings', so a
 * template opened from the listing shows its count at once.
 */
const ALL_PROJECTS: GitHubProjectFilters = {};

/** The message of anything an action handler rejected with. */
function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** "2 projects", "1 project" or "No projects". */
function formatProjectCount(count: number): string {
  if (count === 0) return 'No projects';
  return `${count} ${count === 1 ? 'project' : 'projects'}`;
}

type TemplateEditSectionProps = {
  /** The template, as loaded; the form is seeded from it when it mounts. */
  template: GitHubProjectTemplate;
  /** The scopes the form offers. */
  availableScopes: GitHubProjectScopeOption[];
  /** Send a PATCH and resolve with the updated template. */
  onSave: (
    patch: GitHubProjectTemplateUpdate
  ) => Promise<GitHubProjectTemplate>;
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
 * As on the project detail page, the form keeps the values it was seeded with
 * and saves only the difference from them
 * ({@link toGitHubProjectTemplateUpdate}): a field someone else changed in
 * the meantime is left alone, and a save with nothing changed sends nothing.
 * After a save the form starts again from Gafaelfawr's answer, so it shows
 * what was stored and the next save is measured from there. Keyboard focus,
 * which the remounted form drops, moves to the note saying the changes were
 * saved.
 *
 * A refresh of login info that came back without it is a warning above the
 * form, with a retry; the form, and what was typed in it, stays.
 */
function TemplateEditSection({
  template,
  availableScopes,
  onSave,
  isSaving,
  isLoginRefreshFailed,
  onRetryLogin,
}: TemplateEditSectionProps) {
  const [seed, setSeed] = useState<{
    values: GitHubProjectTemplateFormValues;
    generation: number;
  }>(() => ({
    values: toGitHubProjectTemplateFormValues(template),
    generation: 0,
  }));
  const [outcome, setOutcome] = useState<'saved' | 'unchanged' | null>(null);
  const savedNoteRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (seed.generation > 0) {
      savedNoteRef.current?.focus();
    }
  }, [seed.generation]);

  const handleSubmit = async (values: GitHubProjectTemplateFormValues) => {
    // A new attempt supersedes the last one's outcome, so a stale "saved"
    // note never sits above a failure.
    setOutcome(null);
    const patch = toGitHubProjectTemplateUpdate(seed.values, values);
    if (Object.keys(patch).length === 0) {
      setOutcome('unchanged');
      return;
    }

    let updated: GitHubProjectTemplate;
    try {
      updated = await onSave(patch);
    } catch (error) {
      // Rethrown for the form, which shows it on the field Gafaelfawr's
      // `loc` names, or above the form, with the admin's input intact.
      throw new GitHubProjectFailureError(
        describeGitHubProjectFailure(error, {
          notFound: GITHUB_PROJECT_TEMPLATE_GONE_MESSAGE,
          githubUnavailable: GITHUB_OWNERS_UNAVAILABLE_MESSAGE,
        })
      );
    }
    setSeed((current) => ({
      values: toGitHubProjectTemplateFormValues(updated),
      generation: current.generation + 1,
    }));
    setOutcome('saved');
  };

  return (
    <section className={styles.section} aria-labelledby="edit-template">
      <h2 id="edit-template">Edit template</h2>
      <p>
        Changes apply only to projects provisioned from the template afterwards.
        Projects already provisioned from it keep the settings they were given.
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
                Changes saved. The details above show the template as Gafaelfawr
                stored it.
              </p>
            </Note>
          </div>
        )}
        {outcome === 'unchanged' && (
          <Note type="info">
            <p>No changes to save: the form matches the template.</p>
          </Note>
        )}
      </div>
      <div className={styles.sectionWide}>
        <GitHubProjectTemplateForm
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
 * Client container for the `/admin/github-projects/templates/[name]` detail
 * page.
 *
 * Holds a template's life after creation: what Gafaelfawr recorded about it
 * (its owners with the GitHub ids pinned when each was added, who created and
 * last changed it), how many projects were provisioned from it (linked to
 * the listing of those projects), an edit form, disabling or enabling it, and
 * deleting it.
 *
 * A "Provision a project" button opens the registration page with the
 * template preselected. Gafaelfawr refuses to provision from a disabled
 * template, so the button is unavailable while the template is disabled.
 *
 * Editing reuses {@link GitHubProjectTemplateForm} in `edit` mode, with the
 * name read-only, and sends a sparse PATCH of the changed fields (see
 * `TemplateEditSection`). Unlike a project's, a template's disable and enable
 * revoke nothing (disabling only stops new provisioning), so both apply at
 * once, with a failure shown beside the button. Deleting cannot be undone, so
 * it asks for confirmation first; Gafaelfawr's 409 for a template that
 * projects were provisioned from is shown in the dialog with the advice to
 * disable the template instead. A delete returns to the templates listing,
 * which the delete has already pruned.
 *
 * The project count comes from the unfiltered projects request the listings
 * share, counted by template; until it answers, or if it fails, the count is
 * blank and the rest of the page is unaffected.
 *
 * The load fails in three distinguishable ways, following the project detail
 * page: a 404 (or a name no template can have) is a stale link, shown as not
 * found with a way back and no retry; a 403 is Gafaelfawr disagreeing with
 * the page gate, so it names the scope the API wants; anything else may
 * succeed on a second try, so it offers a retry. As there, only a template
 * that never loaded gives the page over to a failure: once one has, a failed
 * refetch keeps the page, the edit form and what was typed in it, with a
 * warning above them and a retry ({@link GitHubProjectRefreshFailure}), and
 * only a 404, the template gone, still takes the page's place.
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
export default function GitHubProjectTemplateDetailPageClient({
  templateName,
}: GitHubProjectTemplateDetailPageClientProps) {
  const router = useRouter();
  const repertoireUrl = useRepertoireUrl();
  const isValidName = isGitHubProjectTemplateName(templateName);

  const {
    loginInfo,
    isLoading: loginLoading,
    isRefreshFailed: loginRefreshFailed,
    refetch: refetchLoginInfo,
  } = useLastLoadedLoginInfo();
  const { updateGitHubProjectTemplate, isUpdating } =
    useUpdateGitHubProjectTemplate(repertoireUrl);
  const { disableTemplate, enableTemplate, deleteTemplate } =
    useGitHubProjectTemplateActions(repertoireUrl);
  const { projects } = useGitHubProjects(ALL_PROJECTS, repertoireUrl);

  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isConfirmPending, setIsConfirmPending] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [isChangingStatus, setIsChangingStatus] = useState(false);
  const [statusError, setStatusError] = useState<{
    action: 'disable' | 'enable';
    message: string;
  } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDeleted, setIsDeleted] = useState(false);

  // Where focus returns when the delete confirmation closes.
  const deleteButtonRef = useRef<HTMLButtonElement>(null);

  // Stop asking for a template that is on its way out. The delete drops the
  // template's cache entry on success, and an observer still subscribed then
  // refetches it straight into a 404: a load error for a delete that worked.
  // Pausing through `enabled` from the moment the request starts closes that
  // window while keeping the name, and so the query key and the cached
  // template behind the confirmation; a failed delete resumes the query.
  const { template, isPending, error, isNotFound, refetch } =
    useGitHubProjectTemplate(
      isValidName ? templateName : undefined,
      repertoireUrl,
      { enabled: !isDeleting && !isDeleted }
    );

  const handleConfirmDelete = async () => {
    if (!template) return;
    setIsConfirmPending(true);
    setConfirmError(null);
    setIsDeleting(true);
    try {
      await deleteTemplate(template);
      setIsDeleted(true);
      router.push(GITHUB_PROJECT_TEMPLATES_PATH);
    } catch (caught) {
      setConfirmError(messageOf(caught));
      setIsDeleting(false);
    } finally {
      setIsConfirmPending(false);
    }
  };

  const handleCancelDelete = () => {
    if (isConfirmPending) return;
    setIsConfirmOpen(false);
    setConfirmError(null);
  };

  const requestDelete = () => {
    setStatusError(null);
    setConfirmError(null);
    setIsConfirmOpen(true);
  };

  /** Return focus to the delete button once the confirmation has closed. */
  const focusDeleteButton = (event: Event) => {
    if (!deleteButtonRef.current) return;
    event.preventDefault();
    deleteButtonRef.current.focus();
  };

  const handleStatusChange = async () => {
    if (!template || isChangingStatus) return;
    const action = template.enabled ? 'disable' : 'enable';
    setStatusError(null);
    setIsChangingStatus(true);
    try {
      await (action === 'disable'
        ? disableTemplate(template)
        : enableTemplate(template));
    } catch (caught) {
      setStatusError({ action, message: messageOf(caught) });
    } finally {
      setIsChangingStatus(false);
    }
  };

  const backLink = (
    <p className={styles.backLink}>
      <Link href={GITHUB_PROJECT_TEMPLATES_PATH}>
        &larr; Back to GitHub project templates
      </Link>
    </p>
  );

  // The template is gone and its cache entry with it, so every branch below
  // would misreport that. This stands in until the listing has loaded.
  if (isDeleted) {
    return (
      <div>
        <h1>GitHub project template</h1>
        <p className={styles.state}>
          Template deleted. Returning to the GitHub project templates…
        </p>
      </div>
    );
  }

  // Ahead of the loading state: a name no template can have never enables
  // the query, which so stays pending. A 404 says the template is gone even
  // when an earlier fetch had loaded it.
  if (!isValidName || isNotFound) {
    return (
      <div>
        <h1>GitHub project template</h1>
        <Note type="warning">
          <h2 className={styles.errorHeading}>Template not found</h2>
          <p>{GITHUB_PROJECT_TEMPLATE_GONE_MESSAGE}</p>
        </Note>
        {backLink}
      </div>
    );
  }

  // `isPending`, not `isLoading`: a first load paused for want of a network
  // connection is not loading, but has no template to show either.
  if (isPending) {
    return (
      <div>
        <h1>GitHub project template</h1>
        {backLink}
        <p className={styles.state}>Loading GitHub project template…</p>
      </div>
    );
  }

  // A failure takes the page's place only when no template has loaded: a
  // failed refetch leaves TanStack Query's cached template in place.
  if (!template) {
    const isForbidden = !!error && toGafaelfawrErrorInfo(error).status === 403;

    return (
      <div>
        <h1>GitHub project template</h1>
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
              message="Failed to load this GitHub project template"
            />
            <p className={styles.errorDetail}>
              {error?.message ?? 'The template could not be loaded.'}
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

  const projectCount = projects
    ? (countProjectsByTemplate(projects).get(template.name) ?? 0)
    : undefined;

  const metadata: { key: string; value: React.ReactNode }[] = [
    { key: 'Name', value: <code>{template.name}</code> },
    {
      key: 'Status',
      value: template.enabled ? (
        <Badge color="green" size="sm">
          Enabled
        </Badge>
      ) : (
        <Badge color="gray" size="sm">
          Disabled
        </Badge>
      ),
    },
    {
      key: 'Owners',
      value: (
        <ul className={styles.owners}>
          {template.owners.map((owner) => (
            <li key={owner.id}>
              {/* The owner on GitHub, so an ordinary anchor rather than a
                  `next/link` route transition. */}
              <a href={`https://github.com/${owner.name}`} rel="noreferrer">
                {owner.name}
              </a>{' '}
              <span className={styles.muted}>
                (ID <code>{owner.id}</code>)
              </span>
            </li>
          ))}
        </ul>
      ),
    },
    {
      key: 'Projects',
      value:
        projectCount === undefined ? (
          EMPTY_VALUE
        ) : (
          <Link href={githubProjectTemplateProjectsPath(template.name)}>
            {formatProjectCount(projectCount)}
          </Link>
        ),
    },
    { key: 'Created', value: formatUtcTimestamp(template.created) },
    { key: 'Created by', value: template.created_by },
    { key: 'Modified', value: formatUtcTimestamp(template.modified) },
    { key: 'Modified by', value: template.modified_by },
  ];

  return (
    <div className={styles.container}>
      {backLink}
      <h1 className={styles.heading}>{template.name}</h1>
      {error ? (
        <GitHubProjectRefreshFailure
          subject="this GitHub project template"
          error={error}
          onRetry={() => refetch()}
        />
      ) : null}
      {template.description ? <p>{template.description}</p> : null}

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

      <KeyValueList className={styles.metadata} items={metadata} />

      {/* Without login info the form would offer none of the configured
          scopes, describing the template's own as not configured, and its
          save would be refused. */}
      {loginInfo ? (
        <TemplateEditSection
          template={template}
          availableScopes={githubProjectScopeOptions(
            loginInfo.config.scopes,
            template.scopes
          )}
          onSave={(patch) => updateGitHubProjectTemplate(template.name, patch)}
          isSaving={isUpdating}
          isLoginRefreshFailed={loginRefreshFailed}
          onRetryLogin={() => refetchLoginInfo()}
        />
      ) : (
        <section className={styles.section} aria-labelledby="edit-template">
          <h2 id="edit-template">Edit template</h2>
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

      <section className={styles.section} aria-labelledby="template-status">
        <h2 id="template-status">
          {template.enabled ? 'Disable template' : 'Enable template'}
        </h2>
        {template.enabled ? (
          <p>
            Disabling the template stops new projects from being provisioned
            from it. The projects already provisioned from it keep working, and
            you can enable the template again later.
          </p>
        ) : (
          <p>
            The template is disabled, so no new projects can be provisioned from
            it. The projects already provisioned from it are not affected.
          </p>
        )}
        {statusError !== null && (
          <div role="alert" className={styles.sectionWide}>
            <Note type="warning">
              <p>
                <strong>Could not {statusError.action} the template.</strong>{' '}
                {statusError.message}
              </p>
            </Note>
          </div>
        )}
        {/* One button whose action follows the status, and which stays
            focusable while the change is in flight, so focus stays on it
            when the status (and so its label) changes. */}
        <Button
          type="button"
          variant={template.enabled ? 'secondary' : 'primary'}
          loading={isChangingStatus}
          focusableWhenLoading
          onClick={handleStatusChange}
        >
          {template.enabled ? 'Disable template' : 'Enable template'}
        </Button>
      </section>

      <section className={styles.section} aria-labelledby="delete-template">
        <h2 id="delete-template">Delete template</h2>
        <p>
          Deleting the template cannot be undone. Gafaelfawr refuses to delete a
          template while projects provisioned from it exist: to retire such a
          template, disable it instead.
        </p>
        <Button
          ref={deleteButtonRef}
          type="button"
          variant="danger"
          onClick={requestDelete}
        >
          Delete template
        </Button>
      </section>

      <DeleteGitHubProjectTemplateModal
        isOpen={isConfirmOpen}
        name={template.name}
        onConfirm={handleConfirmDelete}
        onCancel={handleCancelDelete}
        isDeleting={isConfirmPending}
        error={confirmError}
        onCloseAutoFocus={focusDeleteButton}
      />
    </div>
  );
}
