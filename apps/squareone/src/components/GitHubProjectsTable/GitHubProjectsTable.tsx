'use client';

import type { GitHubProject } from '@lsst-sqre/gafaelfawr-client';
import {
  Badge,
  DataTable,
  type DataTableColumnDef,
  TextInput,
} from '@lsst-sqre/squared';
import { Search } from 'lucide-react';

import { filterProjectsByRepository } from '../../lib/githubProjects/repositoryFilter';
import { shortenWorkflow } from '../../lib/githubProjects/workflow';
import { formatUtcTimestamp } from '../../lib/utils/dateFormatters';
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
};

const columns: DataTableColumnDef<GitHubProject>[] = [
  {
    accessorKey: 'repository',
    header: 'Repository',
    sortFn: 'text',
    cell: (info) => (
      <span className={styles.repositoryCell}>
        <span className={styles.repository}>
          {info.row.original.repository}
        </span>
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

/**
 * The detail row beneath a project: its description, then the scopes a
 * minted token may carry and whichever other constraints the project sets.
 */
function ProjectDetail({ project }: { project: GitHubProject }) {
  return (
    <div className={styles.detail}>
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
            <dd>{project.template}</dd>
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
 * Each project is a two-row unit: a primary row of its repository (with a
 * "Disabled" badge when it no longer matches any workflow run), the workflow
 * it is constrained to, and when it was registered, over a full-width detail
 * row with its description, scopes and any environment, ref or template.
 *
 * Gafaelfawr returns every project in one response, so both the sort (by
 * repository, ascending, to start with) and the repository filter work over
 * the whole list. The filter is controlled: the container keeps it in the URL
 * so a filtered view can be shared, and this component only narrows the rows
 * and counts them.
 *
 * Like the other admin tables, the component is driven entirely by props and
 * knows nothing about loading or failure, which the container renders in its
 * place. Its one state of its own is the empty one.
 */
export default function GitHubProjectsTable({
  projects,
  filter,
  onFilterChange,
}: GitHubProjectsTableProps) {
  const filtered = filter.trim() !== '';
  const shownProjects = filterProjectsByRepository(projects, filter);

  return (
    <div className={styles.container}>
      {projects.length > 0 ? (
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

      <DataTable
        columns={columns}
        data={shownProjects}
        initialSorting={[{ id: 'repository', desc: false }]}
        getRowId={(project) => String(project.id)}
        aria-label="GitHub projects"
        emptyContent={
          filtered
            ? `No projects match “${filter.trim()}”.`
            : 'No GitHub projects are registered in this environment yet.'
        }
        renderDetailRow={(project) => <ProjectDetail project={project} />}
      />
    </div>
  );
}
