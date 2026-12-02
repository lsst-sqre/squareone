import {
  type GitHubProjectTemplate,
  mockGitHubProjectTemplates,
} from '@lsst-sqre/gafaelfawr-client';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test } from 'vitest';

import GitHubProjectTemplatesTable, {
  type GitHubProjectTemplatesTableProps,
} from './GitHubProjectTemplatesTable';

/** The mock template with this name. */
function template(name: string): GitHubProjectTemplate {
  const found = mockGitHubProjectTemplates.find(
    (candidate) => candidate.name === name
  );
  if (!found) throw new Error(`No mock GitHub project template ${name}`);
  return found;
}

function renderTable(props: Partial<GitHubProjectTemplatesTableProps> = {}) {
  render(
    <GitHubProjectTemplatesTable
      templates={mockGitHubProjectTemplates}
      {...props}
    />
  );
}

/** The table's per-template row groups, skipping the header. */
function templateGroups(): HTMLElement[] {
  const table = screen.getByRole('table');
  // Each template is its own <tbody> of a primary row over a detail row.
  return within(table).getAllByRole('rowgroup').slice(1);
}

/**
 * The name shown in a row group's first cell: the one lowercase slug there,
 * which the "Disabled" badge beside it is not.
 */
function nameOf(group: HTMLElement): string {
  return (
    within(within(group).getAllByRole('cell')[0]).getByText(/^[a-z0-9-]+$/)
      .textContent ?? ''
  );
}

/** The template names, in display order. */
function listedNames(): string[] {
  return templateGroups().map(nameOf);
}

/** The primary row of the template named `name`. */
function rowOf(name: string): HTMLElement {
  const group = templateGroups().find(
    (candidate) => nameOf(candidate) === name
  );
  if (!group) throw new Error(`No row for ${name}`);
  return within(group).getAllByRole('row')[0];
}

/** The detail row beneath the template named `name`. */
function detailRowOf(name: string): HTMLElement {
  const primary = rowOf(name);
  const group = primary.closest('tbody');
  if (!group) throw new Error(`No row group for ${name}`);
  return within(group).getAllByRole('row')[1];
}

/** The text of each cell of the template's primary row. */
function cellsOf(name: string): string[] {
  return within(rowOf(name))
    .getAllByRole('cell')
    .map((cell) => cell.textContent ?? '');
}

describe('GitHubProjectTemplatesTable', () => {
  test('columns are the name, owners, workflow, project count and creation time', () => {
    renderTable();

    expect(
      within(screen.getByRole('table'))
        .getAllByRole('columnheader')
        .map((header) => header.textContent)
    ).toEqual(['Name', 'Owners', 'Workflow', 'Projects', 'Created']);
  });

  test('sorts by name, ascending, by default', () => {
    renderTable({ templates: [...mockGitHubProjectTemplates].reverse() });

    expect(listedNames()).toEqual(['legacy-docs', 'technote', 'times-square']);
  });

  test('badges a disabled template', () => {
    renderTable();

    expect(within(rowOf('legacy-docs')).getByText('Disabled')).toBeVisible();
    expect(
      within(rowOf('technote')).queryByText('Disabled')
    ).not.toBeInTheDocument();
  });

  test('lists the owners whose repositories may be provisioned', () => {
    renderTable();

    expect(cellsOf('technote')[1]).toBe('lsst-sqre, lsst-dm');
    expect(cellsOf('times-square')[1]).toBe('lsst');
  });

  test('shortens the workflow, or says any workflow matches', () => {
    renderTable();

    expect(cellsOf('technote')[2]).toBe(
      'lsst-sqre/rubin-sphinx-technote-workflows/ci.yaml'
    );
    expect(cellsOf('times-square')[2]).toBe('deploy.yaml');
    expect(cellsOf('legacy-docs')[2]).toBe('Any workflow');
  });

  test('counts the projects provisioned from each template', () => {
    renderTable({ projectCounts: new Map([['technote', 4]]) });

    expect(cellsOf('technote')[3]).toBe('4');
    // A template with no projects counts zero once the counts are known.
    expect(cellsOf('times-square')[3]).toBe('0');
  });

  test('leaves the counts blank when they are not known', () => {
    renderTable({ projectCounts: undefined });

    for (const name of ['technote', 'times-square', 'legacy-docs']) {
      expect(cellsOf(name)[3]).toBe('');
    }
  });

  test('sorts by project count', async () => {
    renderTable({
      projectCounts: new Map([
        ['technote', 4],
        ['legacy-docs', 1],
      ]),
    });

    await userEvent.click(screen.getByRole('button', { name: /projects/i }));

    expect(
      screen.getByRole('columnheader', { name: /projects/i })
    ).toHaveAttribute('aria-sort', 'descending');
    expect(listedNames()).toEqual(['technote', 'legacy-docs', 'times-square']);
  });

  test('shows when each template was created', () => {
    renderTable();

    expect(cellsOf('times-square')[4]).toBe('2026-11-18 10:00 UTC');
  });

  test('describes each template beneath it', () => {
    renderTable();

    expect(
      within(detailRowOf('technote')).getByText(
        template('technote').description ?? ''
      )
    ).toBeVisible();
  });

  test('shows the repository pattern, or that any repository name is allowed', () => {
    renderTable();

    expect(
      within(detailRowOf('technote')).getByText('^[a-z]+-[0-9]{3,}$')
    ).toBeVisible();
    expect(
      within(detailRowOf('times-square')).getByText('Any repository name')
    ).toBeVisible();
  });

  test('lists the scopes a provisioned project gets', () => {
    renderTable();

    const scopes = within(detailRowOf('technote')).getByRole('list', {
      name: 'technote scopes',
    });
    expect(
      within(scopes)
        .getAllByRole('listitem')
        .map((item) => item.textContent)
    ).toEqual(['write:docverse', 'exec:linkcheck']);
  });

  test('says when a template grants no scopes', () => {
    renderTable({
      templates: [{ ...template('technote'), scopes: [] }],
    });

    expect(
      within(detailRowOf('technote')).getByText('No scopes')
    ).toBeVisible();
  });

  test('says when no templates are defined', () => {
    renderTable({ templates: [] });

    expect(
      screen.getByText(/no github project templates are defined/i)
    ).toBeInTheDocument();
  });
});
