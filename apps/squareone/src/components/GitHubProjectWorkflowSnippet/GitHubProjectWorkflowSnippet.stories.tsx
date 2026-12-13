import {
  type GitHubProject,
  mockGitHubProjects,
} from '@lsst-sqre/gafaelfawr-client';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, spyOn, userEvent, within } from 'storybook/test';

import GitHubProjectWorkflowSnippet from './GitHubProjectWorkflowSnippet';

/** The mock project with this id. */
function mockProject(id: number): GitHubProject {
  const found = mockGitHubProjects.find((project) => project.id === id);
  if (!found) throw new Error(`No mock GitHub project ${id}`);
  return found;
}

const meta = {
  title: 'Components/GitHubProjectWorkflowSnippet',
  component: GitHubProjectWorkflowSnippet,
  parameters: {
    layout: 'padded',
  },
  args: {
    // Hand-registered: a workflow in the repository, an exact ref, one scope.
    project: mockProject(3),
    baseUrl: 'https://data-dev.lsst.cloud',
  },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: '800px' }}>
        <Story />
      </div>
    ),
  ],
  // Run these stories as interaction tests in the `storybook` vitest project.
  tags: ['test'],
} satisfies Meta<typeof GitHubProjectWorkflowSnippet>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The constraints the job must meet, as the section lists them. */
function constraintItems(canvasElement: HTMLElement): string[] {
  return within(
    within(canvasElement).getByRole('list', { name: /constraints/i })
  )
    .getAllByRole('listitem')
    .map((item) => item.textContent ?? '');
}

/**
 * The token step for the site's base URL and the project's one scope, with
 * the workflow and ref the job must run under; the copy button copies the
 * fragment as shown.
 */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const block = canvas.getByRole('group', {
      name: 'Workflow snippet for lsst-sqre/phalanx',
    });
    const code = block.querySelector('code')?.textContent ?? '';
    await expect(code).toContain('id-token: write');
    await expect(code).toContain('id: gafaelfawr');
    await expect(code).toContain('base-url: https://data-dev.lsst.cloud');
    await expect(code).toContain('scopes: exec:linkcheck');

    await expect(constraintItems(canvasElement)).toEqual([
      'The job is defined in .github/workflows/linkcheck.yaml of lsst-sqre/phalanx.',
      'The run is for the Git ref refs/heads/main.',
    ]);

    const writeText = spyOn(navigator.clipboard, 'writeText').mockResolvedValue(
      undefined
    );
    try {
      await userEvent.click(
        within(block).getByRole('button', { name: 'Copy code to clipboard' })
      );
      await expect(writeText).toHaveBeenCalledWith(code);
    } finally {
      writeText.mockRestore();
    }
  },
};

/**
 * A project provisioned from the technote template pins a reusable workflow,
 * so the steps belong in that workflow; its two scopes share the input's line.
 */
export const ReusableWorkflow: Story = {
  args: {
    project: mockProject(1),
  },
  play: async ({ canvasElement }) => {
    const code =
      within(canvasElement)
        .getByRole('group', { name: /workflow snippet for/i })
        .querySelector('code')?.textContent ?? '';
    await expect(code).toContain('scopes: write:docverse exec:linkcheck\n');
    await expect(constraintItems(canvasElement)).toEqual([
      expect.stringMatching(
        /^The job is defined in the reusable workflow .*, so the steps above belong in that reusable workflow\.$/
      ),
    ]);
  },
};

/**
 * A project with no scopes gets a step without a `scopes` input; its
 * environment constraint is named with the key that sets it.
 */
export const EnvironmentWithoutScopes: Story = {
  args: {
    project: mockProject(5),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const code =
      canvas
        .getByRole('group', { name: /workflow snippet for/i })
        .querySelector('code')?.textContent ?? '';
    await expect(code).not.toContain('scopes');
    await expect(canvasElement).toHaveTextContent(/grants no scopes/);
    await expect(constraintItems(canvasElement)).toContainEqual(
      'The job runs in the GitHub environment production: set environment: production on the job.'
    );
  },
};

/** A project without constraints says any run of the repository qualifies. */
export const NoConstraints: Story = {
  args: {
    project: {
      ...mockProject(3),
      workflow: null,
      environment: null,
      ref: null,
    },
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).queryByRole('list', { name: /constraints/i })
    ).toBeNull();
    await expect(canvasElement).toHaveTextContent(
      /places no constraints on the job/
    );
  },
};

/**
 * A disabled project warns that the exchange is refused until it is enabled;
 * its ref constraint is a prefix.
 */
export const Disabled: Story = {
  args: {
    project: mockProject(4),
  },
  play: async ({ canvasElement }) => {
    await expect(canvasElement).toHaveTextContent(
      /Gafaelfawr refuses every token exchange for it until it is enabled/
    );
    await expect(constraintItems(canvasElement)).toEqual([
      'The run is for a Git ref starting with refs/tags/.',
    ]);
  },
};
