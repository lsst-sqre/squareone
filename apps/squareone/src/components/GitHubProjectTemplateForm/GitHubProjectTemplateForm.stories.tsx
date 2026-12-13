import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { GitHubProjectFailureError } from '../../lib/githubProjects/errors';
import GitHubProjectTemplateForm from './GitHubProjectTemplateForm';

const scopes = [
  { name: 'exec:linkcheck', description: 'Check documentation links' },
  { name: 'read:tap', description: 'Query TAP services' },
  { name: 'write:docverse', description: 'Publish documentation' },
];

const meta = {
  title: 'Components/GitHubProjectTemplateForm',
  component: GitHubProjectTemplateForm,
  args: {
    availableScopes: scopes,
    onSubmit: fn(async () => {}),
    onCancel: fn(),
    isSubmitting: false,
    disabled: false,
  },
  // Run these stories as interaction tests in the `storybook` vitest project.
  tags: ['test'],
} satisfies Meta<typeof GitHubProjectTemplateForm>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * A name, the owners whose repositories may use the template, and the scopes
 * its projects get are all a template needs.
 */
export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.type(
      canvas.getByRole('textbox', { name: /^name/i }),
      'technote'
    );
    await userEvent.type(
      canvas.getByRole('textbox', { name: /^owners/i }),
      'lsst-sqre{Enter}lsst-dm'
    );
    await userEvent.click(
      canvas.getByRole('checkbox', { name: /write:docverse/ })
    );
    await userEvent.click(
      canvas.getByRole('button', { name: /create template/i })
    );

    await waitFor(() =>
      expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'technote',
          owners: 'lsst-sqre\nlsst-dm',
          scopes: ['write:docverse'],
          max_lifetime: { type: 'preset', seconds: 3600 },
        })
      )
    );
  },
};

/**
 * Seeded as a link to the create page would seed it: a technote template
 * constrained to the shared technote workflow.
 */
export const Seeded: Story = {
  args: {
    defaultValues: {
      name: 'technote',
      description: 'Documentation builds for technotes created by Templatebot',
      owners: 'lsst-sqre\nlsst-dm',
      repository_pattern: '^[a-z]+-[0-9]{3,}$',
      workflow:
        'lsst-sqre/rubin-sphinx-technote-workflows/.github/workflows/ci.yaml',
      scopes: ['write:docverse'],
      max_lifetime: { type: 'preset', seconds: 1800 },
    },
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole('textbox', { name: /^repository pattern/i })
    ).toHaveValue('^[a-z]+-[0-9]{3,}$');
    await userEvent.click(
      canvas.getByRole('button', { name: /create template/i })
    );

    await waitFor(() =>
      expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'technote',
          owners: 'lsst-sqre\nlsst-dm',
          max_lifetime: { type: 'preset', seconds: 1800 },
        })
      )
    );
  },
};

/** A malformed name or owner, or no owner at all, is caught before sending. */
export const InvalidValues: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.type(
      canvas.getByRole('textbox', { name: /^name/i }),
      'Tech Notes'
    );
    await userEvent.click(
      canvas.getByRole('button', { name: /create template/i })
    );

    await expect(
      await canvas.findByText(/^Name must be lowercase letters/)
    ).toBeInTheDocument();
    await expect(
      canvas.getByText(/enter at least one github organization or user/i)
    ).toBeInTheDocument();

    await userEvent.type(
      canvas.getByRole('textbox', { name: /^owners/i }),
      'lsst/sqre'
    );
    await userEvent.click(
      canvas.getByRole('button', { name: /create template/i })
    );
    await expect(
      await canvas.findByText(/"lsst\/sqre" is not a GitHub organization/)
    ).toBeInTheDocument();
    await expect(args.onSubmit).not.toHaveBeenCalled();
  },
};

/**
 * Gafaelfawr's 409 for a name already in use is shown on the name, with the
 * admin's input kept.
 */
export const DuplicateName: Story = {
  args: {
    defaultValues: { name: 'technote', owners: 'lsst-sqre' },
    onSubmit: fn(async () => {
      throw new GitHubProjectFailureError({
        message: 'GitHub project template technote already exists',
        field: 'name',
        retryable: false,
      });
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole('button', { name: /create template/i })
    );

    const name = canvas.getByRole('textbox', { name: /^name/i });
    await waitFor(() =>
      expect(name).toHaveAccessibleDescription(
        expect.stringContaining('already exists')
      )
    );
    await expect(name).toHaveValue('technote');
  },
};

/** An owner GitHub does not know is refused on the owners field. */
export const UnknownOwner: Story = {
  args: {
    defaultValues: { name: 'technote', owners: 'lsst-sqre\nno-such-owner' },
    onSubmit: fn(async () => {
      throw new GitHubProjectFailureError({
        message: 'GitHub owner no-such-owner not found',
        field: 'owners',
        retryable: false,
      });
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole('button', { name: /create template/i })
    );

    const owners = canvas.getByRole('textbox', { name: /^owners/i });
    await waitFor(() =>
      expect(owners).toHaveAccessibleDescription(
        expect.stringContaining('GitHub owner no-such-owner not found')
      )
    );
    await expect(owners).toHaveValue('lsst-sqre\nno-such-owner');
  },
};

/** When GitHub is unavailable nothing changed, so the form offers a retry. */
export const GitHubUnavailable: Story = {
  args: {
    defaultValues: { name: 'technote', owners: 'lsst-sqre' },
    onSubmit: fn(async () => {
      throw new GitHubProjectFailureError({
        message:
          "Gafaelfawr could not reach GitHub to look up the template's owners, so nothing was changed. Try again in a few minutes.",
        field: null,
        retryable: true,
      });
    }),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole('button', { name: /create template/i })
    );

    await expect(
      await canvas.findByText(/nothing was changed/i)
    ).toBeInTheDocument();
    await userEvent.click(canvas.getByRole('button', { name: /try again/i }));
    await waitFor(() => expect(args.onSubmit).toHaveBeenCalledTimes(2));
  },
};

/** Gated: the admin lacks the scope the GitHub projects API requires. */
export const Disabled: Story = {
  args: {
    disabled: true,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole('textbox', { name: /^name/i })
    ).toBeDisabled();
    await expect(
      canvas.getByRole('button', { name: /create template/i })
    ).toBeDisabled();
  },
};

/**
 * Editing a template on its detail page: every field starts at the
 * template's value, the name is shown but cannot be changed, and saving hands
 * back the edited values.
 */
export const Edit: Story = {
  args: {
    mode: 'edit',
    onCancel: undefined,
    defaultValues: {
      name: 'technote',
      description: 'Documentation builds for technotes created by Templatebot',
      owners: 'lsst-sqre\nlsst-dm',
      repository_pattern: '^[a-z]+-[0-9]{3,}$',
      workflow:
        'lsst-sqre/rubin-sphinx-technote-workflows/.github/workflows/ci.yaml',
      scopes: ['write:docverse', 'exec:linkcheck'],
      max_lifetime: { type: 'preset', seconds: 3600 },
    },
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const name = canvas.getByRole('textbox', { name: /^name/i });
    await expect(name).toHaveAttribute('readonly');
    await expect(name).toHaveAccessibleDescription(/cannot be changed/i);

    await userEvent.click(
      canvas.getByRole('checkbox', { name: /exec:linkcheck/ })
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'technote',
          owners: 'lsst-sqre\nlsst-dm',
          scopes: ['write:docverse'],
        })
      )
    );
  },
};
