import {
  type GitHubProject,
  mockGitHubProjects,
} from '@lsst-sqre/gafaelfawr-client';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, test } from 'vitest';

import GitHubProjectWorkflowSnippet from './GitHubProjectWorkflowSnippet';

/** The mock project with this id. */
function mockProject(id: number): GitHubProject {
  const found = mockGitHubProjects.find((project) => project.id === id);
  if (!found) throw new Error(`No mock GitHub project ${id}`);
  return found;
}

/** Hand-registered: a workflow in the repository, an exact ref, one scope. */
const phalanx = mockProject(3);

const BASE_URL = 'https://data-dev.lsst.cloud';

function renderSnippet(project: GitHubProject = phalanx) {
  return render(
    <GitHubProjectWorkflowSnippet project={project} baseUrl={BASE_URL} />
  );
}

/** The section, named by its heading. */
function section() {
  return screen.getByRole('region', { name: 'Workflow snippet' });
}

/** The code the section offers for copying. */
function snippetCode(): string {
  const code = within(section())
    .getByRole('group', { name: /workflow snippet for/i })
    .querySelector('code');
  if (!code?.textContent) throw new Error('No snippet code');
  return code.textContent;
}

describe('GitHubProjectWorkflowSnippet', () => {
  test("shows the token step with this site's base URL and the project's scopes", () => {
    renderSnippet();

    expect(
      within(section()).getByRole('group', {
        name: 'Workflow snippet for lsst-sqre/phalanx',
      })
    ).toBeInTheDocument();
    expect(snippetCode()).toContain(
      'uses: lsst-sqre/gafaelfawr-token-action@v1'
    );
    expect(snippetCode()).toContain(`base-url: ${BASE_URL}`);
    expect(snippetCode()).toContain('scopes: exec:linkcheck');
    expect(
      within(section()).getByRole('button', { name: 'Copy code to clipboard' })
    ).toBeInTheDocument();
  });

  test('warns that a disabled project refuses the exchange until enabled', () => {
    renderSnippet(mockProject(4));

    expect(section()).toHaveTextContent(
      'This project is disabled. Gafaelfawr refuses every token exchange ' +
        'for it until it is enabled, so the token step fails until then.'
    );
  });

  test('says nothing about refusal for an enabled project', () => {
    renderSnippet();

    expect(section()).not.toHaveTextContent(/disabled|refuses/i);
  });

  test('suggests trimming the requested scopes to what the job needs', () => {
    renderSnippet(mockProject(1));

    expect(section()).toHaveTextContent(
      'The scopes input asks for every scope this project grants; remove ' +
        'any that the job does not need.'
    );
  });

  test('explains the missing scopes input for a project without scopes', () => {
    renderSnippet(mockProject(5));

    expect(snippetCode()).not.toContain('scopes');
    expect(section()).toHaveTextContent(
      'This project grants no scopes, so the step has no scopes input and ' +
        'the token only identifies the job as bot-gh-lsst-times-square-notebooks.'
    );
  });

  test('says later steps of the same job read the token from the step output', () => {
    renderSnippet();

    expect(section()).toHaveTextContent(
      // A GitHub Actions expression, not a JavaScript placeholder.
      `Later steps of the same job read the token as \${{ steps.gafaelfawr.outputs.token }}.`
    );
    expect(section()).toHaveTextContent(
      'GitHub does not pass it to other jobs'
    );
  });

  describe('constraints', () => {
    /** The constraints the job must meet, as the section lists them. */
    function constraintItems(): string[] {
      return within(
        within(section()).getByRole('list', { name: /constraints/i })
      )
        .getAllByRole('listitem')
        .map((item) => item.textContent ?? '');
    }

    test('names a workflow file in the repository', () => {
      renderSnippet();

      expect(constraintItems()).toContainEqual(
        'The job is defined in .github/workflows/linkcheck.yaml of lsst-sqre/phalanx.'
      );
    });

    test('names a reusable workflow and says the steps belong in it', () => {
      renderSnippet(mockProject(1));

      expect(constraintItems()).toContainEqual(
        'The job is defined in the reusable workflow ' +
          'lsst-sqre/rubin-sphinx-technote-workflows/.github/workflows/ci.yaml, ' +
          'called from a workflow of lsst-sqre/sqr-062, so the steps above ' +
          'belong in that reusable workflow.'
      );
    });

    test('names the GitHub environment and how the job sets it', () => {
      renderSnippet(mockProject(5));

      expect(constraintItems()).toContainEqual(
        'The job runs in the GitHub environment production: set ' +
          'environment: production on the job.'
      );
    });

    test('names an exact ref', () => {
      renderSnippet();

      expect(constraintItems()).toContainEqual(
        'The run is for the Git ref refs/heads/main.'
      );
    });

    test('names a ref prefix as one', () => {
      renderSnippet(mockProject(4));

      expect(constraintItems()).toEqual([
        'The run is for a Git ref starting with refs/tags/.',
      ]);
    });

    test('says any run can obtain a token when the project sets none', () => {
      renderSnippet({
        ...phalanx,
        workflow: null,
        environment: null,
        ref: null,
      });

      expect(
        within(section()).queryByRole('list', { name: /constraints/i })
      ).not.toBeInTheDocument();
      expect(section()).toHaveTextContent(
        'This project places no constraints on the job: any workflow run ' +
          'in lsst-sqre/phalanx can obtain a token.'
      );
    });

    test('names only the constraints the project sets', () => {
      renderSnippet(mockProject(5));

      expect(constraintItems()).toEqual([
        'The job is defined in .github/workflows/deploy.yaml of lsst/times-square-notebooks.',
        'The job runs in the GitHub environment production: set ' +
          'environment: production on the job.',
      ]);
    });
  });
});
