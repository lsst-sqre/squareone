import {
  type GitHubProjectTemplate,
  mockGitHubProjectTemplates,
} from '@lsst-sqre/gafaelfawr-client';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { GitHubProjectFailureError } from '../../lib/githubProjects/errors';
import GitHubProjectForm from './GitHubProjectForm';

const scopes = [
  { name: 'exec:linkcheck', description: 'Check documentation links' },
  { name: 'read:tap', description: 'Query TAP services' },
  { name: 'write:docverse', description: 'Publish documentation' },
];

/** Two owners, a repository pattern, a reusable workflow and two scopes. */
const technote = mockGitHubProjectTemplates.find(
  (template) => template.name === 'technote'
) as GitHubProjectTemplate;

const meta = {
  title: 'Components/GitHubProjectForm',
  component: GitHubProjectForm,
  args: {
    availableScopes: scopes,
    defaultValues: { requested_by: 'gafaelfawr:vera' },
    onSubmit: fn(async () => {}),
    onCancel: fn(),
    isSubmitting: false,
    disabled: false,
  },
  // Run these stories as interaction tests in the `storybook` vitest project.
  tags: ['test'],
} satisfies Meta<typeof GitHubProjectForm>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * A repository and its scopes are all a project needs; requested-by starts as
 * the signed-in admin, and the help text names the bot username Gafaelfawr
 * will derive.
 */
export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole('textbox', { name: /^requested by/i })
    ).toHaveValue('gafaelfawr:vera');

    await userEvent.type(
      canvas.getByRole('textbox', { name: /^repository/i }),
      'lsst-sqre/sqr-120'
    );
    await expect(
      canvas.getByText(/leave blank to use bot-gh-lsst-sqre-sqr-120/i)
    ).toBeInTheDocument();
    await userEvent.click(
      canvas.getByRole('checkbox', { name: /exec:linkcheck/ })
    );
    await userEvent.click(
      canvas.getByRole('button', { name: /register project/i })
    );

    await waitFor(() =>
      expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          repository: 'lsst-sqre/sqr-120',
          requested_by: 'gafaelfawr:vera',
          scopes: ['exec:linkcheck'],
          max_lifetime: { type: 'preset', seconds: 3600 },
        })
      )
    );
  },
};

/** Malformed values are caught before anything is sent. */
export const InvalidValues: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.type(
      canvas.getByRole('textbox', { name: /^repository/i }),
      'sqr-120'
    );
    await userEvent.type(
      canvas.getByRole('textbox', { name: /^bot username/i }),
      'bot-docs'
    );
    await userEvent.type(
      canvas.getByRole('textbox', { name: /^workflow/i }),
      'ci.yaml'
    );
    await userEvent.type(
      canvas.getByRole('textbox', { name: /^ref/i }),
      'main'
    );
    await userEvent.click(
      canvas.getByRole('button', { name: /register project/i })
    );

    await expect(
      await canvas.findByText(/^Repository must be a GitHub repository/)
    ).toBeInTheDocument();
    await expect(
      canvas.getByText(/must start with "bot-gh-"/)
    ).toBeInTheDocument();
    await expect(canvas.getByText(/^Workflow must be/)).toBeInTheDocument();
    await expect(
      canvas.getByText(/^Ref must start with refs\//)
    ).toBeInTheDocument();
    await expect(args.onSubmit).not.toHaveBeenCalled();
  },
};

/**
 * Gafaelfawr's 409 for constraints that overlap another project is shown on
 * the repository, with the admin's input kept.
 */
export const OverlapConflict: Story = {
  args: {
    defaultValues: {
      repository: 'lsst-sqre/sqr-120',
      requested_by: 'gafaelfawr:vera',
    },
    onSubmit: fn(async () => {
      throw new GitHubProjectFailureError({
        message: 'Constraints overlap GitHub project 3 for lsst-sqre/sqr-120',
        field: 'repository',
        retryable: false,
      });
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole('button', { name: /register project/i })
    );

    const repository = canvas.getByRole('textbox', { name: /^repository/i });
    await waitFor(() =>
      expect(repository).toHaveAccessibleDescription(
        expect.stringContaining('Constraints overlap GitHub project 3')
      )
    );
    await expect(repository).toHaveValue('lsst-sqre/sqr-120');
  },
};

/** A lifetime over Gafaelfawr's cap is refused on the lifetime field. */
export const LifetimeOverCap: Story = {
  args: {
    defaultValues: {
      repository: 'lsst-sqre/sqr-120',
      max_lifetime: { type: 'custom', amount: '12', unit: 'hours' },
    },
    onSubmit: fn(async () => {
      throw new GitHubProjectFailureError({
        message: 'max_lifetime must be at most 21600s',
        field: 'max_lifetime',
        retryable: false,
      });
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole('button', { name: /register project/i })
    );

    await waitFor(() =>
      expect(
        canvas.getByRole('textbox', { name: /custom maximum lifetime/i })
      ).toHaveAccessibleDescription(
        expect.stringContaining('max_lifetime must be at most 21600s')
      )
    );
  },
};

/** When GitHub is unavailable nothing changed, so the form offers a retry. */
export const GitHubUnavailable: Story = {
  args: {
    defaultValues: { repository: 'lsst-sqre/sqr-120' },
    onSubmit: fn(async () => {
      throw new GitHubProjectFailureError({
        message:
          'Gafaelfawr could not reach GitHub to look up the repository, so nothing was changed. Try again in a few minutes.',
        field: null,
        retryable: true,
      });
    }),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole('button', { name: /register project/i })
    );

    await expect(
      await canvas.findByText(/nothing was changed/i)
    ).toBeInTheDocument();
    await userEvent.click(canvas.getByRole('button', { name: /try again/i }));
    await waitFor(() => expect(args.onSubmit).toHaveBeenCalledTimes(2));
  },
};

/** An environment may offer no scope a project can be given. */
export const NoScopesAvailable: Story = {
  args: {
    availableScopes: [],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole('group', { name: /^scopes/i })
    ).toBeInTheDocument();
    await expect(canvas.queryByRole('checkbox')).not.toBeInTheDocument();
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
      canvas.getByRole('textbox', { name: /^repository/i })
    ).toBeDisabled();
    await expect(
      canvas.getByRole('button', { name: /register project/i })
    ).toBeDisabled();
  },
};

/**
 * Editing a project on its detail page: every field starts at the project's
 * value, the help text says that clearing the bot username derives it again,
 * and saving hands back the edited values.
 */
export const Edit: Story = {
  args: {
    mode: 'edit',
    onCancel: undefined,
    defaultValues: {
      repository: 'lsst-sqre/phalanx',
      description: 'Nightly link checks for the Phalanx docs',
      username: 'bot-gh-lsst-sqre-phalanx',
      workflow: '.github/workflows/linkcheck.yaml',
      ref: 'refs/heads/main',
      scopes: ['exec:linkcheck'],
      max_lifetime: { type: 'preset', seconds: 1800 },
    },
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole('textbox', { name: /^bot username/i })
    ).toHaveAccessibleDescription(
      /clear it to have gafaelfawr derive bot-gh-lsst-sqre-phalanx/i
    );

    await userEvent.clear(canvas.getByRole('textbox', { name: /^ref/i }));
    await userEvent.click(
      canvas.getByRole('checkbox', { name: /write:docverse/ })
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          repository: 'lsst-sqre/phalanx',
          ref: '',
          scopes: ['exec:linkcheck', 'write:docverse'],
        })
      )
    );
  },
};

/**
 * Provisioning from a template: the form asks only for the repository,
 * description and requested-by, and shows what the template applies in place
 * of the other fields.
 */
export const FromTemplate: Story = {
  args: {
    template: technote,
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.queryByRole('textbox', { name: /^bot username/i })
    ).not.toBeInTheDocument();
    await expect(canvas.queryByRole('checkbox')).not.toBeInTheDocument();
    await expect(
      canvas.getByRole('region', { name: /technote template/i })
    ).toBeInTheDocument();

    await userEvent.type(
      canvas.getByRole('textbox', { name: /^repository/i }),
      'lsst-sqre/sqr-120'
    );
    await expect(
      canvas.getByRole('textbox', { name: /^repository/i })
    ).toHaveAccessibleDescription(/bot-gh-lsst-sqre-sqr-120/);
    await userEvent.click(
      canvas.getByRole('button', { name: 'Provision project' })
    );

    await waitFor(() =>
      expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          repository: 'lsst-sqre/sqr-120',
          requested_by: 'gafaelfawr:vera',
        })
      )
    );
  },
};

/**
 * Gafaelfawr's refusal of a repository the template does not allow is shown
 * on the repository, with the admin's input kept.
 */
export const FromTemplateRepositoryNotAllowed: Story = {
  args: {
    template: technote,
    defaultValues: {
      repository: 'lsst/sqr-120',
      requested_by: 'gafaelfawr:vera',
    },
    onSubmit: fn(async () => {
      throw new GitHubProjectFailureError({
        message:
          'Repository lsst/sqr-120 is not allowed by GitHub project template technote',
        field: 'repository',
        retryable: false,
      });
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole('button', { name: 'Provision project' })
    );

    const repository = canvas.getByRole('textbox', { name: /^repository/i });
    await waitFor(() =>
      expect(repository).toHaveAccessibleDescription(
        expect.stringContaining('is not allowed by GitHub project template')
      )
    );
    await expect(repository).toHaveValue('lsst/sqr-120');
  },
};
