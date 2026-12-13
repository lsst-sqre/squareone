import {
  type GitHubProjectTemplate,
  mockGitHubProjectTemplates,
} from '@lsst-sqre/gafaelfawr-client';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, within } from 'storybook/test';

import GitHubProjectTemplateSummary from './GitHubProjectTemplateSummary';

/** The mock template with this name. */
function mockTemplate(name: string): GitHubProjectTemplate {
  const found = mockGitHubProjectTemplates.find(
    (template) => template.name === name
  );
  if (!found) throw new Error(`No mock GitHub project template ${name}`);
  return found;
}

const meta = {
  title: 'Components/GitHubProjectTemplateSummary',
  component: GitHubProjectTemplateSummary,
  parameters: {
    layout: 'padded',
  },
  args: {
    template: mockTemplate('technote'),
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
} satisfies Meta<typeof GitHubProjectTemplateSummary>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The value the summary gives for `key`. */
function value(canvasElement: HTMLElement, key: string): HTMLElement {
  const term = within(canvasElement)
    .getAllByRole('term')
    .find((candidate) => candidate.textContent === key);
  const definition = term?.nextElementSibling;
  if (!(definition instanceof HTMLElement)) throw new Error(`No ${key}`);
  return definition;
}

/**
 * Two owners and a repository pattern, a reusable workflow and two scopes;
 * the environment and ref are left open.
 */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole('region', { name: /technote template/i })
    ).toBeInTheDocument();
    await expect(value(canvasElement, 'Owners')).toHaveTextContent(
      'lsst-sqre, lsst-dm'
    );
    await expect(value(canvasElement, 'Environment')).toHaveTextContent(
      'Any environment'
    );
    await expect(
      within(
        canvas.getByRole('list', { name: 'technote scopes' })
      ).getAllByRole('listitem')
    ).toHaveLength(2);
    await expect(value(canvasElement, 'Maximum lifetime')).toHaveTextContent(
      '1 hour'
    );
  },
};

/** An environment and ref constraint, one owner and any repository name. */
export const Constrained: Story = {
  args: {
    template: mockTemplate('times-square'),
  },
  play: async ({ canvasElement }) => {
    await expect(value(canvasElement, 'Repository pattern')).toHaveTextContent(
      'Any repository name'
    );
    await expect(value(canvasElement, 'Ref')).toHaveTextContent(
      'refs/heads/main'
    );
    await expect(value(canvasElement, 'Maximum lifetime')).toHaveTextContent(
      '30 minutes'
    );
  },
};

/** A template that also stores a token identity with its tokens. */
export const WithIdentity: Story = {
  args: {
    template: mockTemplate('legacy-docs'),
  },
  play: async ({ canvasElement }) => {
    await expect(value(canvasElement, 'Groups')).toHaveTextContent(
      'g_docs (4200003)'
    );
  },
};
