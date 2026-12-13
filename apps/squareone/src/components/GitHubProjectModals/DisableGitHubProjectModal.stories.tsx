import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import DisableGitHubProjectModal from './DisableGitHubProjectModal';

const meta = {
  title: 'Components/GitHubProjectModals/DisableGitHubProjectModal',
  component: DisableGitHubProjectModal,
  parameters: {
    layout: 'centered',
  },
  args: {
    isOpen: true,
    repository: 'lsst-sqre/sqr-120',
    isDisabling: false,
    onConfirm: fn(),
    onCancel: fn(),
  },
  // Run these stories as interaction tests in the `storybook` vitest project.
  tags: ['test'],
} satisfies Meta<typeof DisableGitHubProjectModal>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * The confirmation names the repository and warns that the project's
 * outstanding tokens are revoked; confirming asks for the disable.
 */
export const Default: Story = {
  play: async ({ args }) => {
    // The dialog is portaled out of the story's canvas.
    const body = within(document.body);
    const dialog = await body.findByRole('dialog', {
      name: 'Are you sure you want to disable this project?',
    });

    await expect(dialog).toHaveAccessibleDescription(
      /lsst-sqre\/sqr-120.*outstanding tokens are revoked/
    );

    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Disable project' })
    );
    await expect(args.onConfirm).toHaveBeenCalledTimes(1);
    await expect(args.onCancel).not.toHaveBeenCalled();
  },
};

/** Cancelling asks for nothing to change. */
export const Cancel: Story = {
  play: async ({ args }) => {
    const dialog = await within(document.body).findByRole('dialog');

    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Cancel' })
    );
    await expect(args.onCancel).toHaveBeenCalledTimes(1);
    await expect(args.onConfirm).not.toHaveBeenCalled();
  },
};

/** While the request is in flight the dialog can be neither used nor closed. */
export const Disabling: Story = {
  args: {
    isDisabling: true,
  },
  play: async ({ args }) => {
    const dialog = await within(document.body).findByRole('dialog');

    await expect(
      within(dialog).getByRole('button', { name: 'Disable project' })
    ).toBeDisabled();
    await expect(
      within(dialog).getByRole('button', { name: 'Cancel' })
    ).toBeDisabled();
    await expect(
      within(dialog).queryByRole('button', { name: 'Close' })
    ).toBeNull();

    await userEvent.keyboard('{Escape}');
    await expect(args.onCancel).not.toHaveBeenCalled();
  },
};

/** A failed disable stays in the dialog, so the admin can retry or cancel. */
export const Failed: Story = {
  args: {
    error: 'GitHub project 4 not found',
  },
  play: async () => {
    const dialog = await within(document.body).findByRole('dialog');

    await expect(within(dialog).getByRole('alert')).toHaveTextContent(
      'Failed to disable the project. GitHub project 4 not found'
    );
    await expect(
      within(dialog).getByRole('button', { name: 'Disable project' })
    ).toBeEnabled();
  },
};
