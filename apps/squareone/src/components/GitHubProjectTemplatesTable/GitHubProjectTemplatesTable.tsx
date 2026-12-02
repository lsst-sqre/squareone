'use client';

import type { GitHubProjectTemplate } from '@lsst-sqre/gafaelfawr-client';
import { Badge, DataTable, type DataTableColumnDef } from '@lsst-sqre/squared';
import { useMemo } from 'react';

import { shortenWorkflow } from '../../lib/githubProjects/workflow';
import { formatUtcTimestamp } from '../../lib/utils/dateFormatters';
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
};

/** A template with the number of projects provisioned from it, if known. */
type TemplateRow = {
  template: GitHubProjectTemplate;
  projectCount: number | undefined;
};

const columns: DataTableColumnDef<TemplateRow>[] = [
  {
    id: 'name',
    accessorFn: (row) => row.template.name,
    header: 'Name',
    sortFn: 'text',
    cell: (info) => (
      <span className={styles.nameCell}>
        <span className={styles.name}>{info.row.original.template.name}</span>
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
    cell: (info) => info.getValue<number | undefined>() ?? null,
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

/**
 * The detail row beneath a template: its description, the pattern a
 * repository name must match to be provisioned from it, and the scopes the
 * projects it provisions get.
 */
function TemplateDetail({ template }: { template: GitHubProjectTemplate }) {
  return (
    <div className={styles.detail}>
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
 * Each template is a two-row unit: a primary row of its name (with a
 * "Disabled" badge when it may no longer be provisioned from), the owners
 * whose repositories it may be used for, the workflow it constrains projects
 * to, how many projects were provisioned from it, and when it was created,
 * over a full-width detail row with its description, repository pattern and
 * scopes.
 *
 * Gafaelfawr returns every template in one response, so the sort (by name,
 * ascending, to start with) works over the whole list. The project counts are
 * the container's to work out, from a separate request; until it has them,
 * or if that request fails, the Projects column is blank.
 *
 * Like the other admin tables, the component knows nothing about loading or
 * failure of the listing itself, which the container renders in its place.
 */
export default function GitHubProjectTemplatesTable({
  templates,
  projectCounts,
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

  return (
    <DataTable
      columns={columns}
      data={rows}
      initialSorting={[{ id: 'name', desc: false }]}
      getRowId={(row) => row.template.name}
      aria-label="GitHub project templates"
      emptyContent="No GitHub project templates are defined in this environment yet."
      renderDetailRow={(row) => <TemplateDetail template={row.template} />}
    />
  );
}
