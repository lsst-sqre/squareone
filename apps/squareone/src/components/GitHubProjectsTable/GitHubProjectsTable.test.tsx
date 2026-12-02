import {
  type GitHubProject,
  mockGitHubProjects,
} from '@lsst-sqre/gafaelfawr-client';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';

import GitHubProjectsTable, {
  type GitHubProjectsTableProps,
} from './GitHubProjectsTable';

/** The mock project with this id. */
function project(id: number): GitHubProject {
  const found = mockGitHubProjects.find((candidate) => candidate.id === id);
  if (!found) throw new Error(`No mock GitHub project ${id}`);
  return found;
}

function renderTable(props: Partial<GitHubProjectsTableProps> = {}) {
  const onFilterChange = vi.fn();
  render(
    <GitHubProjectsTable
      projects={mockGitHubProjects}
      filter=""
      onFilterChange={onFilterChange}
      {...props}
    />
  );
  return { onFilterChange };
}

/** The table's primary rows (one per project), skipping the header row. */
function primaryRows(): HTMLElement[] {
  const table = screen.getByRole('table');
  // Each project is its own <tbody> of a primary row over a detail row.
  return within(table)
    .getAllByRole('rowgroup')
    .slice(1)
    .map((group) => within(group).getAllByRole('row')[0]);
}

/** The `owner/name` of each listed project, in display order. */
function listedRepositories(): string[] {
  return primaryRows().map(
    (row) =>
      within(within(row).getAllByRole('cell')[0]).getByText(/^[^/\s]+\/\S+$/)
        .textContent ?? ''
  );
}

/** The detail row beneath the primary row of `repository`. */
function detailRowOf(repository: string): HTMLElement {
  const table = screen.getByRole('table');
  const group = within(table)
    .getAllByRole('rowgroup')
    .slice(1)
    .find((candidate) => within(candidate).queryByText(repository));
  if (!group) throw new Error(`No row for ${repository}`);
  return within(group).getAllByRole('row')[1];
}

describe('GitHubProjectsTable', () => {
  test('columns are the repository, its workflow and when it was created', () => {
    renderTable();

    expect(
      within(screen.getByRole('table'))
        .getAllByRole('columnheader')
        .map((header) => header.textContent)
    ).toEqual(['Repository', 'Workflow', 'Created']);
  });

  test('sorts by repository, ascending, by default', () => {
    // Hand the projects over in an order that is not the sorted one.
    renderTable({ projects: [...mockGitHubProjects].reverse() });

    expect(listedRepositories()).toEqual([
      'lsst-sqre/old-pipeline',
      'lsst-sqre/phalanx',
      'lsst-sqre/sqr-062',
      'lsst-sqre/sqr-120',
      'lsst/times-square-notebooks',
    ]);
    expect(
      screen.getByRole('columnheader', { name: /repository/i })
    ).toHaveAttribute('aria-sort', 'ascending');
  });

  test('marks a disabled project with a Disabled badge', () => {
    renderTable();

    const [disabledRow] = primaryRows();
    expect(
      within(disabledRow).getByText('lsst-sqre/old-pipeline')
    ).toBeVisible();
    expect(within(disabledRow).getByText('Disabled')).toBeInTheDocument();
    // Only the one disabled project carries the badge.
    expect(screen.getAllByText('Disabled')).toHaveLength(1);
  });

  test('shows the workflow without its .github/workflows/ directory', () => {
    renderTable();

    expect(screen.getByText('linkcheck.yaml')).toBeInTheDocument();
    expect(
      screen.getAllByText('lsst-sqre/rubin-sphinx-technote-workflows/ci.yaml')
    ).toHaveLength(2);
    expect(screen.queryByText(/\.github\/workflows/)).not.toBeInTheDocument();
  });

  test('says "Any workflow" for a project without a workflow constraint', () => {
    renderTable({ projects: [project(4)] });

    expect(screen.getByText('Any workflow')).toBeInTheDocument();
  });

  test('formats the creation time as a stable UTC timestamp', () => {
    renderTable({ projects: [project(3)] });

    expect(screen.getByText('2026-09-18 16:45 UTC')).toBeInTheDocument();
  });

  test('lists the project scopes as badges in the detail row', () => {
    renderTable();

    const detail = detailRowOf('lsst-sqre/sqr-062');
    const scopes = within(detail).getByRole('list', {
      name: 'lsst-sqre/sqr-062 scopes',
    });
    expect(
      within(scopes)
        .getAllByRole('listitem')
        .map((item) => item.textContent)
    ).toEqual(['write:docverse', 'exec:linkcheck']);
  });

  test('says "No scopes" for a project that grants none', () => {
    renderTable();

    expect(
      within(detailRowOf('lsst/times-square-notebooks')).getByText('No scopes')
    ).toBeInTheDocument();
  });

  test('shows the environment, ref and template constraints when set', () => {
    renderTable();

    const notebooks = within(detailRowOf('lsst/times-square-notebooks'));
    expect(notebooks.getByText('Environment')).toBeInTheDocument();
    expect(notebooks.getByText('production')).toBeInTheDocument();

    const phalanx = within(detailRowOf('lsst-sqre/phalanx'));
    expect(phalanx.getByText('Ref')).toBeInTheDocument();
    expect(phalanx.getByText('refs/heads/main')).toBeInTheDocument();

    const technote = within(detailRowOf('lsst-sqre/sqr-120'));
    expect(technote.getByText('Template')).toBeInTheDocument();
    expect(technote.getByText('technote')).toBeInTheDocument();
  });

  test('leaves out the constraints a project does not set', () => {
    renderTable();

    const detail = within(detailRowOf('lsst-sqre/sqr-062'));
    expect(detail.queryByText('Environment')).not.toBeInTheDocument();
    expect(detail.queryByText('Ref')).not.toBeInTheDocument();
  });

  test('shows the description when there is one', () => {
    renderTable();

    expect(
      within(detailRowOf('lsst-sqre/phalanx')).getByText(
        'Nightly link checks for the Phalanx docs'
      )
    ).toBeInTheDocument();
  });

  test('shows only the projects whose repository contains the filter', () => {
    renderTable({ filter: 'SQR-' });

    expect(listedRepositories()).toEqual([
      'lsst-sqre/sqr-062',
      'lsst-sqre/sqr-120',
    ]);
  });

  test('says how many projects the filter shows out of the total', () => {
    renderTable({ filter: 'sqr-' });

    expect(screen.getByText('Showing 2 of 5 projects')).toBeInTheDocument();
  });

  test('gives the total when nothing is filtered', () => {
    renderTable();

    expect(screen.getByText('5 projects')).toBeInTheDocument();
  });

  test('says no projects match when the filter rules them all out', () => {
    renderTable({ filter: 'no-such-repo' });

    expect(screen.getByText(/no projects match/i)).toBeInTheDocument();
    expect(screen.getByText('Showing 0 of 5 projects')).toBeInTheDocument();
    // The box stays, so the filter can be changed.
    expect(
      screen.getByRole('searchbox', { name: /filter by repository/i })
    ).toHaveValue('no-such-repo');
  });

  test('reports each change to the filter box', async () => {
    const { onFilterChange } = renderTable();

    await userEvent.type(
      screen.getByRole('searchbox', { name: /filter by repository/i }),
      'p'
    );

    expect(onFilterChange).toHaveBeenCalledWith('p');
  });

  test('shows an empty state, without a filter box, with no projects', () => {
    renderTable({ projects: [] });

    expect(
      screen.getByText(/no github projects are registered/i)
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('searchbox', { name: /filter by repository/i })
    ).not.toBeInTheDocument();
  });
});
