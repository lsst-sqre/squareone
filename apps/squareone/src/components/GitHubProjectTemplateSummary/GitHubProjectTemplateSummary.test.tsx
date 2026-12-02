import {
  type GitHubProjectTemplate,
  mockGitHubProjectTemplates,
} from '@lsst-sqre/gafaelfawr-client';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, test } from 'vitest';

import GitHubProjectTemplateSummary from './GitHubProjectTemplateSummary';

/** The mock template with this name. */
function mockTemplate(name: string): GitHubProjectTemplate {
  const found = mockGitHubProjectTemplates.find(
    (template) => template.name === name
  );
  if (!found) throw new Error(`No mock GitHub project template ${name}`);
  return found;
}

/** Two owners, a repository pattern, a reusable workflow, two scopes. */
const technote = mockTemplate('technote');
/** An environment, a ref, one scope and a 30-minute lifetime. */
const timesSquare = mockTemplate('times-square');

function renderSummary(template: GitHubProjectTemplate = technote) {
  return render(<GitHubProjectTemplateSummary template={template} />);
}

/** The summary, named by its heading. */
function summary() {
  return screen.getByRole('region', { name: /technote template/i });
}

/** The value the summary gives for `key`. */
function value(key: string): HTMLElement {
  const term = screen
    .getAllByRole('term')
    .find((candidate) => candidate.textContent === key);
  const definition = term?.nextElementSibling;
  if (!(definition instanceof HTMLElement)) throw new Error(`No ${key}`);
  return definition;
}

describe('GitHubProjectTemplateSummary', () => {
  test('is a region named after the template', () => {
    renderSummary();

    expect(summary()).toBeInTheDocument();
    expect(
      within(summary()).getByText(technote.description ?? '')
    ).toBeInTheDocument();
  });

  test('lists the owners and the repository pattern', () => {
    renderSummary();

    expect(value('Owners')).toHaveTextContent('lsst-sqre, lsst-dm');
    expect(value('Repository pattern')).toHaveTextContent('^[a-z]+-[0-9]{3,}$');
  });

  test('lists the constraints, saying which match anything', () => {
    renderSummary();

    expect(value('Workflow')).toHaveTextContent(
      'lsst-sqre/rubin-sphinx-technote-workflows/.github/workflows/ci.yaml'
    );
    expect(value('Environment')).toHaveTextContent('Any environment');
    expect(value('Ref')).toHaveTextContent('Any ref');
  });

  test('lists the constraints that are set', () => {
    renderSummary(timesSquare);

    expect(value('Repository pattern')).toHaveTextContent(
      'Any repository name'
    );
    expect(value('Environment')).toHaveTextContent('production');
    expect(value('Ref')).toHaveTextContent('refs/heads/main');
  });

  test('lists the scopes', () => {
    renderSummary();

    expect(
      within(screen.getByRole('list', { name: 'technote scopes' }))
        .getAllByRole('listitem')
        .map((item) => item.textContent)
    ).toEqual(['write:docverse', 'exec:linkcheck']);
  });

  test('says when the template gives no scopes', () => {
    renderSummary({ ...technote, scopes: [] });

    expect(value('Scopes')).toHaveTextContent('No scopes');
  });

  test('gives the maximum lifetime in words', () => {
    renderSummary(timesSquare);

    expect(value('Maximum lifetime')).toHaveTextContent('30 minutes');
  });

  test('lists the token identity only when the template sets one', () => {
    renderSummary();

    expect(
      screen.getAllByRole('term').map((term) => term.textContent)
    ).not.toEqual(expect.arrayContaining(['UID']));
    expect(
      screen.getAllByRole('term').map((term) => term.textContent)
    ).not.toEqual(expect.arrayContaining(['Groups']));
  });

  test('lists a token identity the template sets', () => {
    renderSummary(mockTemplate('legacy-docs'));

    expect(value('UID')).toHaveTextContent('4200001');
    expect(value('GID')).toHaveTextContent('4200001');
    expect(value('Groups')).toHaveTextContent('g_docs (4200003)');
  });
});
