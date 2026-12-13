import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import DeleteGitHubProjectTemplateModal from './DeleteGitHubProjectTemplateModal';

const meta = {
  title: 'Components/GitHubProjectModals/DeleteGitHubProjectTemplateModal',
  component: DeleteGitHubProjectTemplateModal,
  parameters: {
    layout: 'centered',
  },
  args: {
    isOpen: true,
    name: 'legacy-docs',
    isDeleting: false,
    onConfirm: fn(),
    onCancel: fn(),
  },
  // Run these stories as interaction tests in the `storybook` vitest project.
  tags: ['test'],
} satisfies Meta<typeof DeleteGitHubProjectTemplateModal>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * The confirmation names the template, says deleting cannot be undone, and
 * that a template with projects can only be disabled; confirming asks for the
 * delete.
 */
export const Default: Story = {
  play: async ({ args }) => {
    // The dialog is portaled out of the story's canvas.
    const body = within(document.body);
    const dialog = await body.findByRole('dialog', {
      name: 'Are you sure you want to delete this template?',
    });

    await expect(dialog).toHaveAccessibleDescription(
      /legacy-docs.*cannot be undone.*disable it instead/
    );

    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Delete template' })
    );
    await expect(args.onConfirm).toHaveBeenCalledTimes(1);
    await expect(args.onCancel).not.toHaveBeenCalled();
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
      within(dialog).getByRole('button', { name: 'Delete template' })
    ).toBeDisabled();
    await expect(
      within(dialog).getByRole('button', { name: 'Cancel' })
    ).toBeDisabled();

    await userEvent.keyboard('{Escape}');
    await expect(args.onCancel).not.toHaveBeenCalled();
  },
};

/**
 * Gafaelfawr's refusal to delete a template that projects were provisioned
 * from stays in the dialog, with the advice to disable the template instead.
 */
export const InUse: Story = {
  name: 'In use',
  args: {
    name: 'technote',
    error:
      'GitHub project template technote is used by 2 projects and cannot be deleted, disable it instead. To retire the template, disable it: no new projects can then be provisioned from it, and the projects already provisioned from it keep working.',
  },
  play: async () => {
    const dialog = await within(document.body).findByRole('dialog');

    await expect(within(dialog).getByRole('alert')).toHaveTextContent(
      /Failed to delete the template\. .*used by 2 projects.*To retire the template, disable it/
    );
    await expect(
      within(dialog).getByRole('button', { name: 'Delete template' })
    ).toBeEnabled();
  },
};
