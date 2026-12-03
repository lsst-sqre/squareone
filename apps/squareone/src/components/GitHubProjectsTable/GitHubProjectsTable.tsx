'use client';

import type { GitHubProject } from '@lsst-sqre/gafaelfawr-client';
import {
  Badge,
  Button,
  DataTable,
  type DataTableColumnDef,
  DropdownMenu,
  ErrorMessage,
  TextInput,
} from '@lsst-sqre/squared';
import { MoreHorizontal, Search, X } from 'lucide-react';
import Link from 'next/link';
import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
} from 'react';

import { GitHubProjectGoneError } from '../../lib/githubProjects/errors';
import {
  githubProjectPath,
  githubProjectTemplatePath,
} from '../../lib/githubProjects/paths';
import { filterProjectsByRepository } from '../../lib/githubProjects/repositoryFilter';
import { shortenWorkflow } from '../../lib/githubProjects/workflow';
import { formatUtcTimestamp } from '../../lib/utils/dateFormatters';
import {
  DeleteGitHubProjectModal,
  DisableGitHubProjectModal,
} from '../GitHubProjectModals';
import { TokenScopeBadge } from '../TokenHistory/TokenScopeBadge';
import styles from './GitHubProjectsTable.module.css';

export type GitHubProjectsTableProps = {
  /** Every project of the listing, in any order; the table sorts them. */
  projects: GitHubProject[];
  /**
   * The repository filter: only projects whose `owner/name` contains it,
   * ignoring case, are listed. Blank lists every project.
   */
  filter: string;
  /** Called with the filter box's new value on every change. */
  onFilterChange: (filter: string) => void;
  /**
   * What the table says when there are no projects at all, such as a listing
   * of one template's projects saying that none were provisioned from it.
   * Defaults to saying that no projects are registered in this environment.
   * It is shown whatever the filter, since there is no filter box without
   * projects. (A filter that rules out every one of the projects has its own
   * message.)
   */
  emptyMessage?: string;
  /**
   * Disable a project, once the admin has confirmed its row's "Disable"
   * action. Resolve once Gafaelfawr has disabled it, or reject with an
   * `Error` whose message the confirmation shows, leaving the row as it was.
   * The row shows the project disabled once `projects` says so.
   */
  onDisableProject?: (project: GitHubProject) => Promise<void>;
  /**
   * Enable a disabled project, straight from its row's "Enable" action:
   * enabling revokes nothing, so it asks for no confirmation. Resolve once
   * Gafaelfawr has enabled it, or reject with an `Error` (such as the 409 for
   * a project that would overlap another enabled one) whose message the row
   * shows. Reject with a {@link GitHubProjectGoneError} for a project that is
   * gone (Gafaelfawr's 404), and the message stays above the table once the
   * project leaves `projects`.
   */
  onEnableProject?: (project: GitHubProject) => Promise<void>;
  /**
   * Delete a project, once the admin has confirmed its row's "Delete"
   * action. Resolve once Gafaelfawr has deleted it, by which time `projects`
   * should no longer hold it, or reject with an `Error` whose message the
   * confirmation shows.
   */
  onDeleteProject?: (project: GitHubProject) => Promise<void>;
};

/** The empty state of a listing of every project. */
const NO_PROJECTS_MESSAGE =
  'No GitHub projects are registered in this environment yet.';

/** A row action that asks for confirmation first. */
type ConfirmedAction = 'disable' | 'delete';

/**
 * A project whose row action was chosen, and its row's place among the shown
 * rows then, so focus can move to the row that takes that place if the
 * project is gone once the action settles.
 */
type ActionTarget = { project: GitHubProject; index: number };

/** What the row menus can do, handed to them through {@link RowActionsContext}. */
type RowActions = {
  /** Ask to disable a project; `null` when the table has no disable action. */
  requestDisable: ((project: GitHubProject) => void) | null;
  /** Enable a project; `null` when the table has no enable action. */
  enable: ((project: GitHubProject) => void) | null;
  /** Ask to delete a project; `null` when the table has no delete action. */
  requestDelete: ((project: GitHubProject) => void) | null;
  /** The ids of the projects whose enable is in flight. */
  enablingIds: ReadonlySet<number>;
};

/**
 * Hands the row actions to the menus. A context rather than a column argument
 * keeps the column definitions, and so each menu, stable while the handlers
 * change: a new cell renderer would remount every menu trigger, dropping
 * keyboard focus from the one in use.
 */
const RowActionsContext = createContext<RowActions>({
  requestDisable: null,
  enable: null,
  requestDelete: null,
  enablingIds: new Set(),
});

/** The message of anything a row action's handler rejected with. */
function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** `map` with `value` at `key`. */
function withEntry<K, V>(
  map: ReadonlyMap<K, V>,
  key: K,
  value: V
): ReadonlyMap<K, V> {
  return new Map(map).set(key, value);
}

/** `map` without `key`, or `map` itself when it has no such entry. */
function withoutEntry<K, V>(map: ReadonlyMap<K, V>, key: K): ReadonlyMap<K, V> {
  if (!map.has(key)) return map;
  const next = new Map(map);
  next.delete(key);
  return next;
}

/**
 * A row's actions menu: Edit (a link to the project's page), Disable or
 * Enable, whichever applies, and Delete. The trigger's accessible name
 * carries the repository, since every row's icon is the same, and its
 * `data-project-id` the project id, so focus can be moved to it.
 */
function ProjectActionsMenu({ project }: { project: GitHubProject }) {
  const { requestDisable, enable, requestDelete, enablingIds } =
    useContext(RowActionsContext);

  return (
    // Not modal, so the menu leaves the page's pointer events and
    // `aria-hidden` to the confirmation dialog its items open. A modal menu
    // still closing (its exit animation) when a quickly confirmed dialog
    // closes leaves `pointer-events: none` on the body, since each layer
    // assumes the other will restore it.
    <DropdownMenu modal={false}>
      <DropdownMenu.Trigger asChild showChevron={false}>
        <button
          type="button"
          className={styles.menuButton}
          aria-label={`Actions for ${project.repository}`}
          data-project-id={project.id}
        >
          <MoreHorizontal size={16} aria-hidden="true" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Content align="end">
        <DropdownMenu.Item asChild>
          <Link href={githubProjectPath(project.id)}>Edit</Link>
        </DropdownMenu.Item>
        {project.enabled && requestDisable ? (
          <DropdownMenu.Item onSelect={() => requestDisable(project)}>
            Disable
          </DropdownMenu.Item>
        ) : null}
        {!project.enabled && enable ? (
          <DropdownMenu.Item
            disabled={enablingIds.has(project.id)}
            onSelect={() => enable(project)}
          >
            Enable
          </DropdownMenu.Item>
        ) : null}
        {requestDelete ? (
          <DropdownMenu.Item onSelect={() => requestDelete(project)}>
            Delete
          </DropdownMenu.Item>
        ) : null}
      </DropdownMenu.Content>
    </DropdownMenu>
  );
}

const columns: DataTableColumnDef<GitHubProject>[] = [
  {
    accessorKey: 'repository',
    header: 'Repository',
    sortFn: 'text',
    cell: (info) => (
      <span className={styles.repositoryCell}>
        <Link
          href={githubProjectPath(info.row.original.id)}
          className={styles.repository}
        >
          {info.row.original.repository}
        </Link>
        {info.row.original.enabled ? null : (
          <Badge color="gray" size="sm">
            Disabled
          </Badge>
        )}
      </span>
    ),
  },
  {
    id: 'workflow',
    // Sort by what the column shows, with "any workflow" (empty) first.
    accessorFn: (project) => shortenWorkflow(project.workflow) ?? '',
    header: 'Workflow',
    sortFn: 'text',
    cell: (info) => {
      const workflow = info.getValue<string>();
      return workflow ? (
        <code className={styles.workflow}>{workflow}</code>
      ) : (
        <span className={styles.muted}>Any workflow</span>
      );
    },
  },
  {
    id: 'created',
    accessorFn: (project) => new Date(project.created),
    header: 'Created',
    sortFn: 'datetime',
    cell: (info) => (
      <span className={styles.created}>
        {formatUtcTimestamp(info.row.original.created)}
      </span>
    ),
    meta: { align: 'right' },
  },
];

/** The columns plus a trailing column of row action menus. */
const columnsWithActions: DataTableColumnDef<GitHubProject>[] = [
  ...columns,
  {
    id: 'actions',
    header: () => <span className={styles.visuallyHidden}>Actions</span>,
    enableSorting: false,
    meta: { align: 'right' },
    cell: (info) => <ProjectActionsMenu project={info.row.original} />,
  },
];

/** A failed enable, shown in the project's row until dismissed. */
type EnableFailure = {
  /**
   * The project as it was when its enable was chosen, and its row's place
   * then, to name it and move focus once its row is gone.
   */
  target: ActionTarget;
  message: string;
  /**
   * Whether the failure says the project is gone (Gafaelfawr's 404, as a
   * {@link GitHubProjectGoneError}), so it outlives the project's row.
   */
  isGone: boolean;
};

/**
 * `failures` without those that no longer apply, or `failures` itself when
 * every one still does. A failed enable is about one disabled project, so it
 * goes once that project is enabled (from another tab, say) or gone, except
 * that a failure saying the project is gone stays: its row going is what it
 * said would happen.
 */
function currentFailures(
  failures: ReadonlyMap<number, EnableFailure>,
  projects: GitHubProject[]
): ReadonlyMap<number, EnableFailure> {
  const current = new Map<number, EnableFailure>();
  for (const [projectId, failure] of failures) {
    const project = projects.find((candidate) => candidate.id === projectId);
    if (project ? !project.enabled : failure.isGone) {
      current.set(projectId, failure);
    }
  }
  return current.size === failures.size ? failures : current;
}

/**
 * A failed enable of `repository` and its Dismiss button, whose name says
 * which failure it dismisses, since several can be on screen at once.
 */
function EnableFailureMessage({
  repository,
  message,
  onDismiss,
}: {
  repository: string;
  message: string;
  onDismiss: () => void;
}) {
  return (
    <div className={styles.failure}>
      <ErrorMessage
        strategy="dynamic"
        role="alert"
        message={`Could not enable ${repository}: ${message}`}
      />
      <Button
        type="button"
        appearance="text"
        tone="secondary"
        size="sm"
        leadingIcon={X}
        aria-label={`Dismiss the failure for ${repository}`}
        onClick={onDismiss}
      >
        Dismiss
      </Button>
    </div>
  );
}

/**
 * The detail row beneath a project: a failed enable, if any, then its
 * description, the scopes a minted token may carry and whichever other
 * constraints the project sets.
 */
function ProjectDetail({
  project,
  enableFailure,
  onDismissFailure,
}: {
  project: GitHubProject;
  enableFailure: string | null;
  onDismissFailure: () => void;
}) {
  return (
    <div className={styles.detail}>
      {enableFailure !== null ? (
        <EnableFailureMessage
          repository={project.repository}
          message={enableFailure}
          onDismiss={onDismissFailure}
        />
      ) : null}
      {project.description ? (
        <p className={styles.description}>{project.description}</p>
      ) : null}
      <dl className={styles.facts}>
        <div className={styles.fact}>
          <dt>Scopes</dt>
          <dd>
            {project.scopes.length > 0 ? (
              <ul
                className={styles.scopeList}
                aria-label={`${project.repository} scopes`}
              >
                {project.scopes.map((scope) => (
                  <li key={scope}>
                    <TokenScopeBadge scope={scope} />
                  </li>
                ))}
              </ul>
            ) : (
              <span className={styles.muted}>No scopes</span>
            )}
          </dd>
        </div>
        {project.environment ? (
          <div className={styles.fact}>
            <dt>Environment</dt>
            <dd>
              <code>{project.environment}</code>
            </dd>
          </div>
        ) : null}
        {project.ref ? (
          <div className={styles.fact}>
            <dt>Ref</dt>
            <dd>
              <code>{project.ref}</code>
            </dd>
          </div>
        ) : null}
        {project.template ? (
          <div className={styles.fact}>
            <dt>Template</dt>
            <dd>
              <Link href={githubProjectTemplatePath(project.template)}>
                {project.template}
              </Link>
            </dd>
          </div>
        ) : null}
      </dl>
    </div>
  );
}

/** "5 projects", or "Showing 2 of 5 projects" while a filter applies. */
function formatCount(shown: number, total: number, filtered: boolean): string {
  const noun = total === 1 ? 'project' : 'projects';
  return filtered ? `Showing ${shown} of ${total} ${noun}` : `${total} ${noun}`;
}

/**
 * Presentational listing of GitHub Actions token exchange projects.
 *
 * Each project is a two-row unit: a primary row of its repository (a link to
 * the project's page, with a "Disabled" badge when it no longer matches any
 * workflow run), the workflow
 * it is constrained to, and when it was registered, over a full-width detail
 * row with its description, scopes and any environment, ref or template (a
 * link to the template's page).
 *
 * Gafaelfawr returns every project in one response, so both the sort (by
 * repository, ascending, to start with) and the repository filter work over
 * the whole list. The filter is controlled: the container keeps it in the URL
 * so a filtered view can be shared, and this component only narrows the rows
 * and counts them.
 *
 * With any of `onDisableProject`, `onEnableProject` and `onDeleteProject`,
 * each row ends in an actions menu offering Edit (the project's page),
 * Disable or Enable, whichever applies, and Delete, for the handlers given. Disable and Delete revoke the
 * project's outstanding tokens, so each opens a confirmation naming the
 * repository (`DisableGitHubProjectModal`, `DeleteGitHubProjectModal`), and
 * only confirming calls the handler; the dialog stays open, its buttons
 * disabled, until that settles, and a failure is shown in it so the admin can
 * retry or cancel. Enable acts at once, and a failure (such as an overlap with
 * another enabled project) is shown in the project's row until dismissed, the
 * next action on that row, or the project being enabled or gone. Each row's
 * enable is its own request, so each row shows its own failure, and none of
 * these touches another row's. Either way a failure leaves the row as it was:
 * the rows only change when the container passes new `projects`. Once a
 * confirmation closes, keyboard focus returns to the row's menu or, when a
 * delete removed the row, moves to the menu of the row now in its place.
 *
 * A failure that says the project is gone (a {@link GitHubProjectGoneError},
 * for Gafaelfawr's 404) does not go with the row, which the container's
 * refetch drops: a failed enable moves above the table until dismissed, and a
 * failed disable or delete stays in its confirmation until it is closed.
 *
 * Like the other admin tables, the component knows nothing about loading or
 * failure of the listing itself, which the container renders in its place.
 */
export default function GitHubProjectsTable({
  projects,
  filter,
  onFilterChange,
  emptyMessage = NO_PROJECTS_MESSAGE,
  onDisableProject,
  onEnableProject,
  onDeleteProject,
}: GitHubProjectsTableProps) {
  const filtered = filter.trim() !== '';
  const shownProjects = filterProjectsByRepository(projects, filter);
  // The filter box is shown only when there are projects to filter, so only
  // then may the empty message mention the filter: a `?q=` on a listing with
  // none must not blame a filter the admin cannot see or clear.
  const hasProjects = projects.length > 0;

  // The project whose disable or delete is being confirmed. It outlives the
  // dialog's `open` flag so the dialog keeps naming it while it animates
  // closed.
  const [confirmation, setConfirmation] = useState<
    (ActionTarget & { action: ConfirmedAction }) | null
  >(null);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isConfirmPending, setIsConfirmPending] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  // Each row's enable is its own request, so any number can be in flight at
  // once; a row's Enable stays unavailable until its own request settles.
  const [enablingIds, setEnablingIds] = useState<ReadonlySet<number>>(
    () => new Set()
  );
  // Likewise each row's failed enable, by project id, so two rows whose
  // enables both fail each show their own.
  const [enableFailures, setEnableFailures] = useState<
    ReadonlyMap<number, EnableFailure>
  >(() => new Map());

  // Drop the failures that no longer apply, adjusting state during render,
  // and leave every other row's alone.
  const keptFailures = currentFailures(enableFailures, projects);
  if (keptFailures !== enableFailures) {
    setEnableFailures(keptFailures);
  }

  // Where focus can be moved: the rows' menu triggers, found under the
  // container, and the empty-table message.
  const containerRef = useRef<HTMLDivElement>(null);
  const emptyMessageRef = useRef<HTMLSpanElement>(null);
  // The target whose row takes focus when the dialog finishes closing, set
  // only as it is closed, so a stray close event moves nothing.
  const focusOnCloseRef = useRef<ActionTarget | null>(null);

  /** The shown rows' menu triggers, in display order. */
  const menuTriggers = useCallback(
    () =>
      Array.from(
        containerRef.current?.querySelectorAll<HTMLButtonElement>(
          'button[data-project-id]'
        ) ?? []
      ),
    []
  );

  /**
   * Focus `target`'s menu trigger, or, once its row is gone, the trigger of
   * the row now in its place (the last row's, when it was last), or the
   * empty-table message when no rows are left — never the page body.
   */
  const focusRowMenu = (target: ActionTarget) => {
    const triggers = menuTriggers();
    const own = triggers.find(
      (trigger) => trigger.dataset.projectId === String(target.project.id)
    );
    if (own) {
      own.focus();
    } else if (triggers.length > 0) {
      triggers[Math.min(target.index, triggers.length - 1)].focus();
    } else {
      emptyMessageRef.current?.focus();
    }
  };

  /** `project` with its row's place among the shown rows. */
  const targetOf = useCallback(
    (project: GitHubProject): ActionTarget => ({
      project,
      index: menuTriggers().findIndex(
        (trigger) => trigger.dataset.projectId === String(project.id)
      ),
    }),
    [menuTriggers]
  );

  const requestConfirmation = useCallback(
    (action: ConfirmedAction, project: GitHubProject) => {
      setEnableFailures((current) => withoutEntry(current, project.id));
      setConfirmError(null);
      setConfirmation({ action, ...targetOf(project) });
      setIsConfirmOpen(true);
    },
    [targetOf]
  );

  const enable = useCallback(
    async (project: GitHubProject) => {
      if (!onEnableProject) return;
      const target = targetOf(project);
      setEnableFailures((current) => withoutEntry(current, project.id));
      setEnablingIds((current) => new Set(current).add(project.id));
      try {
        await onEnableProject(project);
      } catch (error) {
        setEnableFailures((current) =>
          withEntry(current, project.id, {
            target,
            message: messageOf(error),
            isGone: error instanceof GitHubProjectGoneError,
          })
        );
      } finally {
        setEnablingIds((current) => {
          const next = new Set(current);
          next.delete(project.id);
          return next;
        });
      }
    },
    [onEnableProject, targetOf]
  );

  const closeConfirm = () => {
    focusOnCloseRef.current = confirmation;
    setIsConfirmOpen(false);
  };

  const handleCancel = () => {
    if (isConfirmPending) return;
    setConfirmError(null);
    closeConfirm();
  };

  const handleConfirm = async () => {
    if (!confirmation) return;
    const handler =
      confirmation.action === 'disable' ? onDisableProject : onDeleteProject;
    if (!handler) return;
    setIsConfirmPending(true);
    setConfirmError(null);
    try {
      await handler(confirmation.project);
      closeConfirm();
    } catch (error) {
      setConfirmError(messageOf(error));
    } finally {
      setIsConfirmPending(false);
    }
  };

  // The dialog has no trigger of its own to return focus to (the menu that
  // opened it has closed), so this places it once the dialog is gone.
  const handleCloseAutoFocus = (event: Event) => {
    const target = focusOnCloseRef.current;
    if (!target) return;
    focusOnCloseRef.current = null;
    event.preventDefault();
    focusRowMenu(target);
  };

  // The dismiss button goes away with the failure, so focus moves to the
  // row's menu, or, for a project that is gone, to the row now in its place,
  // rather than dropping to the page body.
  const dismissEnableFailure = (target: ActionTarget) => {
    focusRowMenu(target);
    setEnableFailures((current) => withoutEntry(current, target.project.id));
  };

  // The failures whose projects are gone, which have no row to be shown in.
  const goneFailures = Array.from(keptFailures.values()).filter(
    (failure) =>
      !projects.some((project) => project.id === failure.target.project.id)
  );

  const hasActions =
    onDisableProject !== undefined ||
    onEnableProject !== undefined ||
    onDeleteProject !== undefined;
  const rowActions: RowActions = {
    requestDisable: onDisableProject
      ? (project) => requestConfirmation('disable', project)
      : null,
    enable: onEnableProject ? enable : null,
    requestDelete: onDeleteProject
      ? (project) => requestConfirmation('delete', project)
      : null,
    enablingIds,
  };

  return (
    <div ref={containerRef} className={styles.container}>
      {hasProjects ? (
        <div className={styles.toolbar}>
          <TextInput
            className={styles.filter}
            type="search"
            size="sm"
            value={filter}
            onChange={(event) => onFilterChange(event.target.value)}
            placeholder="Filter by repository"
            aria-label="Filter by repository"
            leadingIcon={<Search size={16} aria-hidden="true" />}
          />
          <p className={styles.count} aria-live="polite">
            {formatCount(shownProjects.length, projects.length, filtered)}
          </p>
        </div>
      ) : null}

      {/* A failure saying its project is gone outlives the row, which the
          listing's refetch drops, so the admin can still read why the
          enable failed. */}
      {goneFailures.length > 0 ? (
        <div className={styles.goneFailures}>
          {goneFailures.map((failure) => (
            <EnableFailureMessage
              key={failure.target.project.id}
              repository={failure.target.project.repository}
              message={failure.message}
              onDismiss={() => dismissEnableFailure(failure.target)}
            />
          ))}
        </div>
      ) : null}

      <RowActionsContext.Provider value={rowActions}>
        <DataTable
          columns={hasActions ? columnsWithActions : columns}
          data={shownProjects}
          initialSorting={[{ id: 'repository', desc: false }]}
          getRowId={(project) => String(project.id)}
          aria-label="GitHub projects"
          emptyContent={
            // Focusable from script, so focus has somewhere to go when the
            // last row is deleted.
            <span ref={emptyMessageRef} tabIndex={-1}>
              {hasProjects && filtered
                ? `No projects match “${filter.trim()}”.`
                : emptyMessage}
            </span>
          }
          renderDetailRow={(project) => (
            <ProjectDetail
              project={project}
              enableFailure={keptFailures.get(project.id)?.message ?? null}
              onDismissFailure={() => dismissEnableFailure(targetOf(project))}
            />
          )}
        />
      </RowActionsContext.Provider>

      {onDisableProject ? (
        <DisableGitHubProjectModal
          isOpen={isConfirmOpen && confirmation?.action === 'disable'}
          repository={confirmation?.project.repository ?? ''}
          onConfirm={handleConfirm}
          onCancel={handleCancel}
          isDisabling={isConfirmPending}
          error={confirmError}
          onCloseAutoFocus={handleCloseAutoFocus}
        />
      ) : null}
      {onDeleteProject ? (
        <DeleteGitHubProjectModal
          isOpen={isConfirmOpen && confirmation?.action === 'delete'}
          repository={confirmation?.project.repository ?? ''}
          onConfirm={handleConfirm}
          onCancel={handleCancel}
          isDeleting={isConfirmPending}
          error={confirmError}
          onCloseAutoFocus={handleCloseAutoFocus}
        />
      ) : null}
    </div>
  );
}
