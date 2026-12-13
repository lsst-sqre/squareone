import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import DeleteGitHubProjectModal from './DeleteGitHubProjectModal';

const meta = {
  title: 'Components/GitHubProjectModals/DeleteGitHubProjectModal',
  component: DeleteGitHubProjectModal,
  parameters: {
    layout: 'centered',
  },
  args: {
    isOpen: true,
    repository: 'lsst-sqre/sqr-120',
    isDeleting: false,
    onConfirm: fn(),
    onCancel: fn(),
  },
  // Run these stories as interaction tests in the `storybook` vitest project.
  tags: ['test'],
} satisfies Meta<typeof DeleteGitHubProjectModal>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * The confirmation names the repository, warns that the project's
 * outstanding tokens are revoked and that deleting cannot be undone;
 * confirming asks for the delete.
 */
export const Default: Story = {
  play: async ({ args }) => {
    // The dialog is portaled out of the story's canvas.
    const body = within(document.body);
    const dialog = await body.findByRole('dialog', {
      name: 'Are you sure you want to delete this project?',
    });

    await expect(dialog).toHaveAccessibleDescription(
      /lsst-sqre\/sqr-120.*outstanding tokens are revoked.*cannot be undone/
    );

    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Delete project' })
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
export const Deleting: Story = {
  args: {
    isDeleting: true,
  },
  play: async ({ args }) => {
    const dialog = await within(document.body).findByRole('dialog');

    await expect(
      within(dialog).getByRole('button', { name: 'Delete project' })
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

/** A failed delete stays in the dialog, so the admin can retry or cancel. */
export const Failed: Story = {
  args: {
    error: 'Gafaelfawr is unavailable',
  },
  play: async () => {
    const dialog = await within(document.body).findByRole('dialog');

    await expect(within(dialog).getByRole('alert')).toHaveTextContent(
      'Failed to delete the project. Gafaelfawr is unavailable'
    );
    await expect(
      within(dialog).getByRole('button', { name: 'Delete project' })
    ).toBeEnabled();
  },
};

/** The dialog in dark mode, so its adaptive tokens stay verifiable there. */
export const Dark: Story = {
  // Pins the theme global to dark, which in docs mode would flip the shared
  // <html data-theme> for every story on the page; keep it out of autodocs.
  tags: ['!autodocs'],
  globals: {
    theme: 'dark',
  },
  play: async () => {
    await expect(
      await within(document.body).findByRole('dialog')
    ).toBeInTheDocument();
  },
};
