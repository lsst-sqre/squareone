import { GafaelfawrError } from '@lsst-sqre/gafaelfawr-client';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import GitHubProjectRefreshFailure from './GitHubProjectRefreshFailure';

const meta = {
  title: 'Components/GitHubProjectRefreshFailure',
  component: GitHubProjectRefreshFailure,
  parameters: {
    layout: 'padded',
  },
  args: {
    subject: 'this GitHub project',
    error: new GafaelfawrError(
      'Failed to fetch GitHub project: 502 Bad Gateway',
      502
    ),
    onRetry: fn(),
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
} satisfies Meta<typeof GitHubProjectRefreshFailure>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * A detail page's refetch that Gafaelfawr answered with a 502: what could not
 * be refreshed, Gafaelfawr's message, and a Retry that fetches again.
 */
export const Default: Story = {
  play: async ({ args, canvasElement }) => {
    const warning = within(canvasElement).getByRole('alert');
    await expect(warning).toHaveTextContent(
      'Could not refresh this GitHub project.'
    );
    await expect(warning).toHaveTextContent(
      'Failed to fetch GitHub project: 502 Bad Gateway'
    );
    await expect(warning).toHaveTextContent(
      'The page shows what was last loaded.'
    );

    await userEvent.click(
      within(warning).getByRole('button', { name: 'Retry' })
    );
    await expect(args.onRetry).toHaveBeenCalledTimes(1);
  },
};

/**
 * The registration page's template list, whose retry says what it fetches
 * again.
 */
export const RetryLabel: Story = {
  args: {
    subject: 'the template list',
    error: new GafaelfawrError('Service unavailable', 503),
    retryLabel: 'Reload templates',
  },
  play: async ({ args, canvasElement }) => {
    const warning = within(canvasElement).getByRole('alert');
    await expect(warning).toHaveTextContent(
      'Could not refresh the template list.'
    );

    await userEvent.click(
      within(warning).getByRole('button', { name: 'Reload templates' })
    );
    await expect(args.onRetry).toHaveBeenCalledTimes(1);
  },
};

/**
 * A form page's login info whose refresh came back empty: the fetch gives no
 * reason, so the warning names none.
 */
export const WithoutReason: Story = {
  args: {
    subject: 'the sign-in information',
    error: undefined,
  },
  play: async ({ args, canvasElement }) => {
    const warning = within(canvasElement).getByRole('alert');
    const lead = within(warning).getByText(
      'Could not refresh the sign-in information.'
    );
    // The lead stands alone in its paragraph.
    await expect(lead.parentElement).toHaveTextContent(
      /^Could not refresh the sign-in information\.$/
    );
    await expect(warning).toHaveTextContent(
      'The page shows what was last loaded.'
    );

    await userEvent.click(
      within(warning).getByRole('button', { name: 'Retry' })
    );
    await expect(args.onRetry).toHaveBeenCalledTimes(1);
  },
};

/** A listing's refetch that never reached Gafaelfawr. */
export const NetworkFailure: Story = {
  args: {
    subject: 'the GitHub project templates',
    error: new TypeError('Failed to fetch'),
  },
  play: async ({ canvasElement }) => {
    const warning = within(canvasElement).getByRole('alert');
    await expect(warning).toHaveTextContent(
      'Could not refresh the GitHub project templates.'
    );
    await expect(warning).toHaveTextContent('Failed to fetch');
  },
};
