'use client';

import type { GitHubProjectTemplate } from '@lsst-sqre/gafaelfawr-client';
import {
  Badge,
  Button,
  DataTable,
  type DataTableColumnDef,
  DropdownMenu,
  ErrorMessage,
} from '@lsst-sqre/squared';
import { MoreHorizontal, X } from 'lucide-react';
import Link from 'next/link';
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react';

import { GitHubProjectGoneError } from '../../lib/githubProjects/errors';
import {
  githubProjectTemplatePath,
  githubProjectTemplateProjectsPath,
} from '../../lib/githubProjects/paths';
import { shortenWorkflow } from '../../lib/githubProjects/workflow';
import { formatUtcTimestamp } from '../../lib/utils/dateFormatters';
import { DeleteGitHubProjectTemplateModal } from '../GitHubProjectModals';
import { TokenScopeBadge } from '../TokenHistory/TokenScopeBadge';
import styles from './GitHubProjectTemplatesTable.module.css';

export type GitHubProjectTemplatesTableProps = {
  /** Every template, in any order; the table sorts them. */
  templates: GitHubProjectTemplate[];
  /**
   * How many projects were provisioned from each template, keyed by template
   * name; a template without an entry has none. Leave it out while the counts
   * are not known (the projects are still loading, or failed to load), and
   * the Projects column stays blank rather than claiming zero.
   */
  projectCounts?: ReadonlyMap<string, number>;
  /**
   * Disable a template, straight from its row's "Disable" action: disabling
   * only stops new provisioning, so it asks for no confirmation. Resolve once
   * Gafaelfawr has disabled it, or reject with an `Error` whose message the
   * row shows. Reject with a {@link GitHubProjectGoneError} for a template
   * that is gone (Gafaelfawr's 404), and the message stays above the table
   * once the template leaves `templates`. The row shows the template disabled
   * once `templates` says so.
   */
  onDisableTemplate?: (template: GitHubProjectTemplate) => Promise<void>;
  /**
   * Enable a disabled template, straight from its row's "Enable" action.
   * Resolve once Gafaelfawr has enabled it, or reject with an `Error` whose
   * message the row shows, as for `onDisableTemplate`.
   */
  onEnableTemplate?: (template: GitHubProjectTemplate) => Promise<void>;
  /**
   * Delete a template, once the admin has confirmed its row's "Delete"
   * action. Resolve once Gafaelfawr has deleted it, by which time `templates`
   * should no longer hold it, or reject with an `Error` (such as Gafaelfawr's
   * refusal for a template that projects were provisioned from) whose message
   * the confirmation shows.
   */
  onDeleteTemplate?: (template: GitHubProjectTemplate) => Promise<void>;
};

/** A template with the number of projects provisioned from it, if known. */
type TemplateRow = {
  template: GitHubProjectTemplate;
  projectCount: number | undefined;
};

/**
 * A template whose row action was chosen, and its row's place among the rows
 * then, so focus can move to the row that takes that place if the template
 * is gone once the action settles.
 */
type ActionTarget = { template: GitHubProjectTemplate; index: number };

/** What the row menus can do, handed to them through {@link RowActionsContext}. */
type RowActions = {
  /**
   * Disable or enable a template; `null` when the table has no handler for
   * that change.
   */
  disable: ((template: GitHubProjectTemplate) => void) | null;
  enable: ((template: GitHubProjectTemplate) => void) | null;
  /** Ask to delete a template; `null` when the table has no delete action. */
  requestDelete: ((template: GitHubProjectTemplate) => void) | null;
  /** The names of the templates whose disable or enable is in flight. */
  changingNames: ReadonlySet<string>;
};

/**
 * Hands the row actions to the menus. A context rather than a column argument
 * keeps the column definitions, and so each menu, stable while the handlers
 * change: a new cell renderer would remount every menu trigger, dropping
 * keyboard focus from the one in use.
 */
const RowActionsContext = createContext<RowActions>({
  disable: null,
  enable: null,
  requestDelete: null,
  changingNames: new Set(),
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
 * A row's actions menu: Edit (a link to the template's page), Disable or
 * Enable, whichever applies, and Delete. The trigger's accessible name
 * carries the template's name, since every row's icon is the same, and its
 * `data-template-name` the name, so focus can be moved to it.
 */
function TemplateActionsMenu({
  template,
}: {
  template: GitHubProjectTemplate;
}) {
  const { disable, enable, requestDelete, changingNames } =
    useContext(RowActionsContext);
  const isChanging = changingNames.has(template.name);

  return (
    // Not modal, so the menu leaves the page's pointer events and
    // `aria-hidden` to the confirmation dialog its Delete item opens (see
    // GitHubProjectsTable's menu).
    <DropdownMenu modal={false}>
      <DropdownMenu.Trigger asChild showChevron={false}>
        <button
          type="button"
          className={styles.menuButton}
          aria-label={`Actions for ${template.name}`}
          data-template-name={template.name}
        >
          <MoreHorizontal size={16} aria-hidden="true" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Content align="end">
        <DropdownMenu.Item asChild>
          <Link href={githubProjectTemplatePath(template.name)}>Edit</Link>
        </DropdownMenu.Item>
        {template.enabled && disable ? (
          <DropdownMenu.Item
            disabled={isChanging}
            onSelect={() => disable(template)}
          >
            Disable
          </DropdownMenu.Item>
        ) : null}
        {!template.enabled && enable ? (
          <DropdownMenu.Item
            disabled={isChanging}
            onSelect={() => enable(template)}
          >
            Enable
          </DropdownMenu.Item>
        ) : null}
        {requestDelete ? (
          <DropdownMenu.Item onSelect={() => requestDelete(template)}>
            Delete
          </DropdownMenu.Item>
        ) : null}
      </DropdownMenu.Content>
    </DropdownMenu>
  );
}

const columns: DataTableColumnDef<TemplateRow>[] = [
  {
    id: 'name',
    accessorFn: (row) => row.template.name,
    header: 'Name',
    sortFn: 'text',
    cell: (info) => (
      <span className={styles.nameCell}>
        <Link
          href={githubProjectTemplatePath(info.row.original.template.name)}
          className={styles.name}
        >
          {info.row.original.template.name}
        </Link>
        {info.row.original.template.enabled ? null : (
          <Badge color="gray" size="sm">
            Disabled
          </Badge>
        )}
      </span>
    ),
  },
  {
    id: 'owners',
    accessorFn: (row) =>
      row.template.owners.map((owner) => owner.name).join(', '),
    header: 'Owners',
    sortFn: 'text',
    cell: (info) => (
      <span className={styles.owners}>{info.getValue<string>()}</span>
    ),
  },
  {
    id: 'workflow',
    // Sort by what the column shows, with "any workflow" (empty) first.
    accessorFn: (row) => shortenWorkflow(row.template.workflow) ?? '',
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
    id: 'projects',
    accessorFn: (row) => row.projectCount,
    header: 'Projects',
    sortFn: 'basic',
    cell: (info) => {
      const count = info.getValue<number | undefined>();
      if (count === undefined) return null;
      const { name } = info.row.original.template;
      // The cell shows the bare count, so the link's name says what it
      // counts; it starts with the count, so it still contains what is shown.
      return (
        <Link
          href={githubProjectTemplateProjectsPath(name)}
          aria-label={`${count} ${count === 1 ? 'project' : 'projects'} provisioned from ${name}`}
        >
          {count}
        </Link>
      );
    },
    meta: { align: 'right' },
  },
  {
    id: 'created',
    accessorFn: (row) => new Date(row.template.created),
    header: 'Created',
    sortFn: 'datetime',
    cell: (info) => (
      <span className={styles.created}>
        {formatUtcTimestamp(info.row.original.template.created)}
      </span>
    ),
    meta: { align: 'right' },
  },
];

/** The columns plus a trailing column of row action menus. */
const columnsWithActions: DataTableColumnDef<TemplateRow>[] = [
  ...columns,
  {
    id: 'actions',
    header: () => <span className={styles.visuallyHidden}>Actions</span>,
    enableSorting: false,
    meta: { align: 'right' },
    cell: (info) => (
      <TemplateActionsMenu template={info.row.original.template} />
    ),
  },
];

/** A failed disable or enable, shown in the template's row until dismissed. */
type StatusFailure = {
  /**
   * The template as it was when its change was chosen, and its row's place
   * then, to name it and move focus once its row is gone.
   */
  target: ActionTarget;
  action: 'disable' | 'enable';
  message: string;
  /**
   * Whether the failure says the template is gone (Gafaelfawr's 404, as a
   * {@link GitHubProjectGoneError}), so it outlives the template's row.
   */
  isGone: boolean;
};

/**
 * `failures` without those that no longer apply, or `failures` itself when
 * every one still does. A failed disable or enable is about one template in
 * one state, so it goes once that template has changed state (from another
 * tab, say) or is gone, except that a failure saying the template is gone
 * stays: its row going is what it said would happen.
 */
function currentFailures(
  failures: ReadonlyMap<string, StatusFailure>,
  templates: GitHubProjectTemplate[]
): ReadonlyMap<string, StatusFailure> {
  const current = new Map<string, StatusFailure>();
  for (const [name, failure] of failures) {
    const template = templates.find((candidate) => candidate.name === name);
    if (
      template
        ? template.enabled === (failure.action === 'disable')
        : failure.isGone
    ) {
      current.set(name, failure);
    }
  }
  return current.size === failures.size ? failures : current;
}

/**
 * A failed disable or enable of a template and its Dismiss button, whose name
 * says which failure it dismisses, since several can be on screen at once.
 */
function StatusFailureMessage({
  name,
  failure,
  onDismiss,
}: {
  name: string;
  failure: StatusFailure;
  onDismiss: () => void;
}) {
  return (
    <div className={styles.failure}>
      <ErrorMessage
        strategy="dynamic"
        role="alert"
        message={`Could not ${failure.action} ${name}: ${failure.message}`}
      />
      <Button
        type="button"
        appearance="text"
        tone="secondary"
        size="sm"
        leadingIcon={X}
        aria-label={`Dismiss the failure for ${name}`}
        onClick={onDismiss}
      >
        Dismiss
      </Button>
    </div>
  );
}

/**
 * The detail row beneath a template: a failed disable or enable, if any,
 * then its description, the pattern a repository name must match to be
 * provisioned from it, and the scopes the projects it provisions get.
 */
function TemplateDetail({
  template,
  statusFailure,
  onDismissFailure,
}: {
  template: GitHubProjectTemplate;
  statusFailure: StatusFailure | null;
  onDismissFailure: () => void;
}) {
  return (
    <div className={styles.detail}>
      {statusFailure !== null ? (
        <StatusFailureMessage
          name={template.name}
          failure={statusFailure}
          onDismiss={onDismissFailure}
        />
      ) : null}
      {template.description ? (
        <p className={styles.description}>{template.description}</p>
      ) : null}
      <dl className={styles.facts}>
        <div className={styles.fact}>
          <dt>Repository pattern</dt>
          <dd>
            {template.repository_pattern ? (
              <code>{template.repository_pattern}</code>
            ) : (
              <span className={styles.muted}>Any repository name</span>
            )}
          </dd>
        </div>
        <div className={styles.fact}>
          <dt>Scopes</dt>
          <dd>
            {template.scopes.length > 0 ? (
              <ul
                className={styles.scopeList}
                aria-label={`${template.name} scopes`}
              >
                {template.scopes.map((scope) => (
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
      </dl>
    </div>
  );
}

/**
 * Presentational listing of GitHub project templates: the pre-approved shapes
 * that provisioners such as Templatebot register GitHub projects from.
 *
 * Each template is a two-row unit: a primary row of its name (a link to the
 * template's page, with a "Disabled" badge when it may no longer be
 * provisioned from), the owners whose repositories it may be used for, the
 * workflow it constrains projects to, how many projects were provisioned from
 * it (a link to the listing of those projects), and when it was created, over
 * a full-width detail row with its
 * description, repository pattern and scopes.
 *
 * Gafaelfawr returns every template in one response, so the sort (by name,
 * ascending, to start with) works over the whole list. The project counts are
 * the container's to work out, from a separate request; until it has them,
 * or if that request fails, the Projects column is blank.
 *
 * With any of `onDisableTemplate`, `onEnableTemplate` and `onDeleteTemplate`,
 * each row ends in an actions menu offering Edit (the template's page),
 * Disable or Enable, whichever applies, and Delete, for the handlers given.
 * Disabling a template only stops new provisioning and revokes nothing, so
 * Disable and Enable act at once, and a failure is shown in the template's
 * row until dismissed, the next action on that row, or the template changing
 * or going away. Each row's change is its own request, so each row shows its
 * own failure, and none of these touches another row's. Delete cannot be
 * undone, so it opens a confirmation naming the
 * template (`DeleteGitHubProjectTemplateModal`), and only confirming calls the
 * handler; the dialog stays open, its buttons disabled, until that settles,
 * and a failure (such as Gafaelfawr's refusal for a template that projects
 * were provisioned from) is shown in it. Either way a failure leaves the row
 * as it was: the rows only change when the container passes new `templates`.
 * Once the confirmation closes, keyboard focus returns to the row's menu or,
 * when a delete removed the row, moves to the menu of the row now in its
 * place.
 *
 * A failure that says the template is gone (a {@link GitHubProjectGoneError},
 * for Gafaelfawr's 404) does not go with the row, which the container's
 * refetch drops: a failed disable or enable moves above the table until
 * dismissed, and a failed delete stays in its confirmation until it is
 * closed.
 *
 * Like the other admin tables, the component knows nothing about loading or
 * failure of the listing itself, which the container renders in its place.
 */
export default function GitHubProjectTemplatesTable({
  templates,
  projectCounts,
  onDisableTemplate,
  onEnableTemplate,
  onDeleteTemplate,
}: GitHubProjectTemplatesTableProps) {
  const rows = useMemo(
    () =>
      templates.map(
        (template): TemplateRow => ({
          template,
          projectCount: projectCounts
            ? (projectCounts.get(template.name) ?? 0)
            : undefined,
        })
      ),
    [templates, projectCounts]
  );

  // The template whose delete is being confirmed. It outlives the dialog's
  // `open` flag so the dialog keeps naming it while it animates closed.
  const [confirmation, setConfirmation] = useState<ActionTarget | null>(null);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isConfirmPending, setIsConfirmPending] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  // Each row's disable or enable is its own request, so any number can be in
  // flight at once; a row's item stays unavailable until its own settles.
  const [changingNames, setChangingNames] = useState<ReadonlySet<string>>(
    () => new Set()
  );
  // Likewise each row's failed disable or enable, by template name, so two
  // rows whose changes both fail each show their own.
  const [statusFailures, setStatusFailures] = useState<
    ReadonlyMap<string, StatusFailure>
  >(() => new Map());

  // Drop the failures that no longer apply, adjusting state during render,
  // and leave every other row's alone.
  const keptFailures = currentFailures(statusFailures, templates);
  if (keptFailures !== statusFailures) {
    setStatusFailures(keptFailures);
  }

  // Where focus can be moved: the rows' menu triggers, found under the
  // container, and the empty-table message.
  const containerRef = useRef<HTMLDivElement>(null);
  const emptyMessageRef = useRef<HTMLSpanElement>(null);
  // The target whose row takes focus when the dialog finishes closing, set
  // only as it is closed, so a stray close event moves nothing.
  const focusOnCloseRef = useRef<ActionTarget | null>(null);

  /** The rows' menu triggers, in display order. */
  const menuTriggers = useCallback(
    () =>
      Array.from(
        containerRef.current?.querySelectorAll<HTMLButtonElement>(
          'button[data-template-name]'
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
      (trigger) => trigger.dataset.templateName === target.template.name
    );
    if (own) {
      own.focus();
    } else if (triggers.length > 0) {
      triggers[Math.min(target.index, triggers.length - 1)].focus();
    } else {
      emptyMessageRef.current?.focus();
    }
  };

  /** `template` with its row's place among the rows. */
  const targetOf = useCallback(
    (template: GitHubProjectTemplate): ActionTarget => ({
      template,
      index: menuTriggers().findIndex(
        (trigger) => trigger.dataset.templateName === template.name
      ),
    }),
    [menuTriggers]
  );

  const requestDelete = useCallback(
    (template: GitHubProjectTemplate) => {
      setStatusFailures((current) => withoutEntry(current, template.name));
      setConfirmError(null);
      setConfirmation(targetOf(template));
      setIsConfirmOpen(true);
    },
    [targetOf]
  );

  const changeStatus = useCallback(
    async (template: GitHubProjectTemplate, action: 'disable' | 'enable') => {
      const handler =
        action === 'disable' ? onDisableTemplate : onEnableTemplate;
      if (!handler) return;
      const target = targetOf(template);
      setStatusFailures((current) => withoutEntry(current, template.name));
      setChangingNames((current) => new Set(current).add(template.name));
      try {
        await handler(template);
      } catch (error) {
        setStatusFailures((current) =>
          withEntry(current, template.name, {
            target,
            action,
            message: messageOf(error),
            isGone: error instanceof GitHubProjectGoneError,
          })
        );
      } finally {
        setChangingNames((current) => {
          const next = new Set(current);
          next.delete(template.name);
          return next;
        });
      }
    },
    [onDisableTemplate, onEnableTemplate, targetOf]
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
    if (!confirmation || !onDeleteTemplate) return;
    setIsConfirmPending(true);
    setConfirmError(null);
    try {
      await onDeleteTemplate(confirmation.template);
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
  // row's menu, or, for a template that is gone, to the row now in its place,
  // rather than dropping to the page body.
  const dismissStatusFailure = (target: ActionTarget) => {
    focusRowMenu(target);
    setStatusFailures((current) => withoutEntry(current, target.template.name));
  };

  // The failures whose templates are gone, which have no row to be shown in.
  const goneFailures = Array.from(keptFailures.values()).filter(
    (failure) =>
      !templates.some(
        (template) => template.name === failure.target.template.name
      )
  );

  const hasActions =
    onDisableTemplate !== undefined ||
    onEnableTemplate !== undefined ||
    onDeleteTemplate !== undefined;
  const rowActions: RowActions = {
    disable: onDisableTemplate
      ? (template) => changeStatus(template, 'disable')
      : null,
    enable: onEnableTemplate
      ? (template) => changeStatus(template, 'enable')
      : null,
    requestDelete: onDeleteTemplate ? requestDelete : null,
    changingNames,
  };

  return (
    <div ref={containerRef} className={styles.container}>
      {/* A failure saying its template is gone outlives the row, which the
          listing's refetch drops, so the admin can still read why the
          change failed. */}
      {goneFailures.length > 0 ? (
        <div className={styles.goneFailures}>
          {goneFailures.map((failure) => (
            <StatusFailureMessage
              key={failure.target.template.name}
              name={failure.target.template.name}
              failure={failure}
              onDismiss={() => dismissStatusFailure(failure.target)}
            />
          ))}
        </div>
      ) : null}

      <RowActionsContext.Provider value={rowActions}>
        <DataTable
          columns={hasActions ? columnsWithActions : columns}
          data={rows}
          initialSorting={[{ id: 'name', desc: false }]}
          getRowId={(row) => row.template.name}
          aria-label="GitHub project templates"
          emptyContent={
            // Focusable from script, so focus has somewhere to go when the
            // last row is deleted.
            <span ref={emptyMessageRef} tabIndex={-1}>
              No GitHub project templates are defined in this environment yet.
            </span>
          }
          renderDetailRow={(row) => (
            <TemplateDetail
              template={row.template}
              statusFailure={keptFailures.get(row.template.name) ?? null}
              onDismissFailure={() =>
                dismissStatusFailure(targetOf(row.template))
              }
            />
          )}
        />
      </RowActionsContext.Provider>

      {onDeleteTemplate ? (
        <DeleteGitHubProjectTemplateModal
          isOpen={isConfirmOpen}
          name={confirmation?.template.name ?? ''}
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
