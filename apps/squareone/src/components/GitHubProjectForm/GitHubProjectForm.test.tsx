import {
  type GitHubProjectTemplate,
  mockGitHubProjectTemplates,
} from '@lsst-sqre/gafaelfawr-client';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, test, vi } from 'vitest';

import { GitHubProjectFailureError } from '../../lib/githubProjects/errors';
import GitHubProjectForm, {
  type GitHubProjectFormProps,
} from './GitHubProjectForm';

const scopes = [
  { name: 'exec:linkcheck', description: 'Check documentation links' },
  { name: 'write:docverse', description: 'Publish documentation' },
];

function renderForm(props: Partial<GitHubProjectFormProps> = {}) {
  const onSubmit = vi.fn<GitHubProjectFormProps['onSubmit']>(async () => {});
  render(
    <GitHubProjectForm
      availableScopes={scopes}
      onSubmit={onSubmit}
      {...props}
    />
  );
  return { onSubmit: (props.onSubmit as typeof onSubmit) ?? onSubmit };
}

function field(name: RegExp) {
  return screen.getByRole('textbox', { name });
}

async function register() {
  await userEvent.click(
    screen.getByRole('button', { name: /register project/i })
  );
}

/**
 * Press the mouse on an element and hold it there a moment, as a person
 * clicking does; {@link release} completes the click.
 */
async function press(user: UserEvent, element: HTMLElement) {
  await user.pointer({ keys: '[MouseLeft>]', target: element });
  await new Promise((resolve) => setTimeout(resolve, 50));
}

async function release(user: UserEvent, element: HTMLElement) {
  await user.pointer({ keys: '[/MouseLeft]', target: element });
}

describe('GitHubProjectForm', () => {
  test('renders the registration fields', () => {
    renderForm();

    expect(field(/^repository/i)).toBeInTheDocument();
    expect(field(/^description/i)).toBeInTheDocument();
    expect(field(/^requested by/i)).toBeInTheDocument();
    expect(field(/^bot username/i)).toBeInTheDocument();
    expect(field(/^workflow/i)).toBeInTheDocument();
    expect(field(/^environment/i)).toBeInTheDocument();
    expect(field(/^ref/i)).toBeInTheDocument();
    expect(screen.getByRole('group', { name: /^scopes/i })).toBeInTheDocument();
    expect(
      screen.getByRole('combobox', { name: /maximum lifetime/i })
    ).toHaveTextContent('1 hour');
  });

  test('says that unset constraints match anything', () => {
    renderForm();

    expect(
      screen.getByText(/leave a constraint blank to match any/i)
    ).toBeInTheDocument();
  });

  test('submits a repository and scopes alone', async () => {
    const { onSubmit } = renderForm();

    await userEvent.type(field(/^repository/i), 'lsst-sqre/sqr-120');
    await userEvent.click(
      screen.getByRole('checkbox', { name: /exec:linkcheck/ })
    );
    await register();

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      repository: 'lsst-sqre/sqr-120',
      scopes: ['exec:linkcheck'],
      max_lifetime: { type: 'preset', seconds: 3600 },
      username: '',
      workflow: '',
    });
  });

  test('allows a project without scopes', async () => {
    const { onSubmit } = renderForm();

    await userEvent.type(field(/^repository/i), 'lsst-sqre/sqr-120');
    await register();

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0].scopes).toEqual([]);
  });

  test('starts requested-by from the default and submits its edits', async () => {
    const { onSubmit } = renderForm({
      defaultValues: { requested_by: 'gafaelfawr:vera' },
    });

    const requestedBy = field(/^requested by/i);
    expect(requestedBy).toHaveValue('gafaelfawr:vera');

    await userEvent.clear(requestedBy);
    await userEvent.type(requestedBy, 'slack:U024BE7LH');
    await userEvent.type(field(/^repository/i), 'lsst-sqre/sqr-120');
    await register();

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0].requested_by).toBe('slack:U024BE7LH');
  });

  test('submits a cleared requested-by as blank', async () => {
    const { onSubmit } = renderForm({
      defaultValues: { requested_by: 'gafaelfawr:vera' },
    });

    await userEvent.clear(field(/^requested by/i));
    await userEvent.type(field(/^repository/i), 'lsst-sqre/sqr-120');
    await register();

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0].requested_by).toBe('');
  });

  test.each([
    [/^repository/i, 'sqr-120', /^Repository must be a GitHub repository/],
    [/^bot username/i, 'bot-docs', /must start with "bot-gh-"/],
    [/^workflow/i, 'ci.yaml', /^Workflow must be/],
    [/^ref/i, 'main', /must start with refs\//],
  ])(
    'catches an invalid %s before sending anything',
    async (name, value, message) => {
      const { onSubmit } = renderForm();

      if (!name.test('Repository')) {
        await userEvent.type(field(/^repository/i), 'lsst-sqre/sqr-120');
      }
      await userEvent.type(field(name), value);
      await register();

      expect(await screen.findByText(message)).toBeInTheDocument();
      expect(onSubmit).not.toHaveBeenCalled();
    }
  );

  test('requires a repository', async () => {
    const { onSubmit } = renderForm();

    await register();

    expect(
      await screen.findByText(/repository is required/i)
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  test('submits on one click while focus is in an invalid field', async () => {
    const user = userEvent.setup();
    const { onSubmit } = renderForm({
      defaultValues: { repository: 'lsst-sqre/sqr-120' },
    });
    const username = field(/^bot username/i);
    await user.type(username, 'bot-gh-Docs');
    const button = screen.getByRole('button', { name: /register project/i });

    // The press takes focus from the field. Nothing may appear above the
    // button while it is held, or the button moves out from under the
    // pointer and the release, and so the click, misses it.
    await press(user, button);
    expect(username).not.toHaveFocus();
    expect(screen.queryByText(/^Bot username must/)).not.toBeInTheDocument();
    await release(user, button);

    expect(await screen.findByText(/^Bot username must/)).toBeInTheDocument();
    expect(username).toHaveFocus();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  test('clears an error as the field is corrected, so one click then sends', async () => {
    const user = userEvent.setup();
    const { onSubmit } = renderForm({
      defaultValues: { repository: 'lsst-sqre/sqr-120' },
    });
    const username = field(/^bot username/i);
    await user.type(username, 'bot-gh-Docs');
    await register();
    expect(await screen.findByText(/^Bot username must/)).toBeInTheDocument();

    await user.clear(username);
    await user.type(username, 'bot-gh-docs');
    expect(username).toHaveFocus();
    expect(screen.queryByText(/^Bot username must/)).not.toBeInTheDocument();
    const button = screen.getByRole('button', { name: /register project/i });
    await press(user, button);
    await release(user, button);

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0].username).toBe('bot-gh-docs');
  });

  test('catches a blank custom lifetime before sending anything', async () => {
    const { onSubmit } = renderForm({
      defaultValues: {
        repository: 'lsst-sqre/sqr-120',
        max_lifetime: { type: 'custom', amount: '', unit: 'hours' },
      },
    });

    await register();

    expect(
      await screen.findByText(/enter the maximum lifetime in hours/i)
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  test('names the bot username Gafaelfawr derives for the repository', async () => {
    renderForm();

    expect(screen.getByText(/bot-gh-<owner>-<repo>/)).toBeInTheDocument();

    await userEvent.type(field(/^repository/i), 'lsst-sqre/SQR-120');

    expect(
      await screen.findByText(/bot-gh-lsst-sqre-sqr-120/)
    ).toBeInTheDocument();
  });

  test('opens the identity section to show an invalid UID', async () => {
    const { onSubmit } = renderForm({
      defaultValues: { repository: 'lsst-sqre/sqr-120' },
    });

    await userEvent.click(screen.getByText(/token identity/i));
    await userEvent.type(field(/^uid/i), 'abc');
    // Collapse the section again: the error must still be shown.
    await userEvent.click(screen.getByText(/token identity/i));
    await register();

    expect(
      await screen.findByText(/uid must be a positive integer/i)
    ).toBeVisible();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  test("shows Gafaelfawr's message on the field its loc names, keeping the input", async () => {
    const onSubmit = vi.fn(async () => {
      throw new GitHubProjectFailureError({
        message: 'Constraints overlap GitHub project 3 for lsst-sqre/sqr-120',
        field: 'repository',
        retryable: false,
      });
    });
    renderForm({ onSubmit });

    await userEvent.type(field(/^repository/i), 'lsst-sqre/sqr-120');
    await userEvent.type(field(/^environment/i), 'production');
    await register();

    const message = await screen.findByText(
      'Constraints overlap GitHub project 3 for lsst-sqre/sqr-120'
    );
    expect(field(/^repository/i)).toHaveAccessibleDescription(
      expect.stringContaining('Constraints overlap')
    );
    expect(message).toBeInTheDocument();
    expect(field(/^repository/i)).toHaveValue('lsst-sqre/sqr-120');
    expect(field(/^environment/i)).toHaveValue('production');
    expect(
      screen.queryByRole('button', { name: /try again/i })
    ).not.toBeInTheDocument();
  });

  test('moves focus to the field the failure names once the form is enabled again', async () => {
    // As in the page, the form is disabled while the request is in flight, so
    // the field cannot take focus until the failure has re-enabled it.
    function Harness() {
      const [isSubmitting, setIsSubmitting] = useState(false);
      return (
        <GitHubProjectForm
          availableScopes={scopes}
          defaultValues={{ repository: 'lsst-sqre/sqr-120' }}
          isSubmitting={isSubmitting}
          onSubmit={async () => {
            setIsSubmitting(true);
            try {
              // Let React render the disabled form, as during a request.
              await new Promise((resolve) => setTimeout(resolve, 20));
              throw new GitHubProjectFailureError({
                message: 'Constraints overlap GitHub project 3',
                field: 'repository',
                retryable: false,
              });
            } finally {
              setIsSubmitting(false);
            }
          }}
        />
      );
    }
    render(<Harness />);

    await register();

    await waitFor(() => expect(field(/^repository/i)).toHaveFocus());
  });

  test('shows an over-cap lifetime on the lifetime field', async () => {
    const onSubmit = vi.fn(async () => {
      throw new GitHubProjectFailureError({
        message: 'max_lifetime must be at most 21600s',
        field: 'max_lifetime',
        retryable: false,
      });
    });
    renderForm({
      onSubmit,
      defaultValues: {
        repository: 'lsst-sqre/sqr-120',
        max_lifetime: { type: 'custom', amount: '12', unit: 'hours' },
      },
    });

    await register();

    await screen.findByText('max_lifetime must be at most 21600s');
    expect(
      screen.getByRole('textbox', { name: /custom maximum lifetime/i })
    ).toHaveAccessibleDescription(
      expect.stringContaining('max_lifetime must be at most 21600s')
    );
  });

  test('shows a failure that names no field above the form, with a retry when one can help', async () => {
    const onSubmit = vi
      .fn<GitHubProjectFormProps['onSubmit']>()
      .mockRejectedValueOnce(
        new GitHubProjectFailureError({
          message: 'Gafaelfawr could not reach GitHub, so nothing was changed.',
          field: null,
          retryable: true,
        })
      )
      .mockResolvedValueOnce(undefined);
    renderForm({
      onSubmit,
      defaultValues: { repository: 'lsst-sqre/sqr-120' },
    });

    await register();

    expect(await screen.findByText(/nothing was changed/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /try again/i }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(2));
    expect(onSubmit.mock.calls[1][0].repository).toBe('lsst-sqre/sqr-120');
    await waitFor(() =>
      expect(screen.queryByText(/nothing was changed/i)).not.toBeInTheDocument()
    );
  });

  test('shows any other rejection above the form without a retry', async () => {
    renderForm({
      onSubmit: async () => {
        throw new Error('Something went wrong');
      },
      defaultValues: { repository: 'lsst-sqre/sqr-120' },
    });

    await register();

    expect(await screen.findByText('Something went wrong')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /try again/i })
    ).not.toBeInTheDocument();
  });

  test('disables every field and the submit button', () => {
    renderForm({ disabled: true });

    expect(field(/^repository/i)).toBeDisabled();
    expect(
      screen.getByRole('checkbox', { name: /exec:linkcheck/ })
    ).toBeDisabled();
    expect(
      screen.getByRole('button', { name: /register project/i })
    ).toBeDisabled();
  });

  test('offers Cancel when given a handler', async () => {
    const onCancel = vi.fn();
    renderForm({ onCancel });

    await userEvent.click(screen.getByRole('button', { name: /cancel/i }));

    expect(onCancel).toHaveBeenCalled();
  });
});

describe('GitHubProjectForm in edit mode', () => {
  const project = {
    repository: 'lsst-sqre/phalanx',
    username: 'bot-gh-lsst-sqre-phalanx',
    ref: 'refs/heads/main',
    scopes: ['exec:linkcheck'],
  };

  test('saves the seeded values with a "Save changes" button', async () => {
    const { onSubmit } = renderForm({ mode: 'edit', defaultValues: project });

    expect(
      screen.queryByRole('button', { name: /register project/i })
    ).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0]).toMatchObject(project);
  });

  test('says that clearing the bot username derives it again', () => {
    renderForm({ mode: 'edit', defaultValues: project });

    expect(field(/^bot username/i)).toHaveValue('bot-gh-lsst-sqre-phalanx');
    expect(field(/^bot username/i)).toHaveAccessibleDescription(
      /clear it to have gafaelfawr derive bot-gh-lsst-sqre-phalanx/i
    );
  });

  test('says that changing the repository keeps the bot username', () => {
    renderForm({ mode: 'edit', defaultValues: project });

    expect(field(/^repository/i)).toHaveAccessibleDescription(
      /keeps the bot username/i
    );
  });

  test('names a failed save as such', async () => {
    renderForm({
      mode: 'edit',
      defaultValues: project,
      onSubmit: async () => {
        throw new Error('Something went wrong');
      },
    });

    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(
      await screen.findByText('Failed to save the project.')
    ).toBeInTheDocument();
  });
});

describe('GitHubProjectForm with a template', () => {
  const technote = mockGitHubProjectTemplates.find(
    (template) => template.name === 'technote'
  ) as GitHubProjectTemplate;

  async function provision() {
    await userEvent.click(
      screen.getByRole('button', { name: 'Provision project' })
    );
  }

  test('asks only for the repository, description and requested-by', () => {
    renderForm({ template: technote });

    expect(screen.getAllByRole('textbox').map((input) => input.id)).toEqual([
      'github-project-repository',
      'github-project-description',
      'github-project-requested-by',
    ]);
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('combobox', { name: /maximum lifetime/i })
    ).not.toBeInTheDocument();
  });

  test('shows what the template applies in place of the other fields', () => {
    renderForm({ template: technote });

    expect(
      screen.getByRole('region', { name: /technote template/i })
    ).toBeInTheDocument();
  });

  test('says Gafaelfawr checks the repository and derives the bot username', async () => {
    renderForm({ template: technote });

    await userEvent.type(field(/^repository/i), 'lsst-sqre/sqr-120');

    expect(field(/^repository/i)).toHaveAccessibleDescription(
      /technote template allows it.*bot-gh-lsst-sqre-sqr-120/i
    );
  });

  test('submits with a "Provision project" button', async () => {
    const { onSubmit } = renderForm({
      template: technote,
      defaultValues: { requested_by: 'gafaelfawr:vera' },
    });

    expect(
      screen.queryByRole('button', { name: /register project/i })
    ).not.toBeInTheDocument();
    await userEvent.type(field(/^repository/i), 'lsst-sqre/sqr-120');
    await userEvent.type(field(/^description/i), 'Docs for SQR-120');
    await provision();

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      repository: 'lsst-sqre/sqr-120',
      description: 'Docs for SQR-120',
      requested_by: 'gafaelfawr:vera',
    });
  });

  test('does not hold back a submit over a field the template sets', async () => {
    const { onSubmit } = renderForm({
      template: technote,
      defaultValues: { repository: 'lsst-sqre/sqr-120', ref: 'main' },
    });

    await provision();

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
  });

  test('shows a refused repository on the repository field, keeping the input', async () => {
    renderForm({
      template: technote,
      onSubmit: async () => {
        throw new GitHubProjectFailureError({
          message:
            'Repository lsst/sqr-120 is not allowed by template technote',
          field: 'repository',
          retryable: false,
        });
      },
    });

    await userEvent.type(field(/^repository/i), 'lsst/sqr-120');
    await provision();

    await waitFor(() =>
      expect(field(/^repository/i)).toHaveAccessibleDescription(
        expect.stringContaining('is not allowed by template technote')
      )
    );
    expect(field(/^repository/i)).toHaveValue('lsst/sqr-120');
  });

  test('shows a failure on a field the template sets above the form', async () => {
    renderForm({
      template: technote,
      defaultValues: { repository: 'lsst-sqre/sqr-120' },
      onSubmit: async () => {
        throw new GitHubProjectFailureError({
          message: 'Username bot-gh-lsst-sqre-sqr-120 is already in use',
          field: 'username',
          retryable: false,
        });
      },
    });

    await provision();

    expect(
      await screen.findByText('Failed to provision the project.')
    ).toBeInTheDocument();
    expect(
      screen.getByText(/bot-gh-lsst-sqre-sqr-120 is already in use/)
    ).toBeInTheDocument();
  });

  test('restores the full form, with its values, when the template is cleared', async () => {
    const { rerender } = render(
      <GitHubProjectForm
        availableScopes={scopes}
        onSubmit={vi.fn()}
        template={null}
      />
    );
    await userEvent.type(field(/^workflow/i), '.github/workflows/ci.yaml');
    await userEvent.click(
      screen.getByRole('checkbox', { name: /exec:linkcheck/ })
    );

    rerender(
      <GitHubProjectForm
        availableScopes={scopes}
        onSubmit={vi.fn()}
        template={technote}
      />
    );
    await userEvent.type(field(/^repository/i), 'lsst-sqre/sqr-120');
    rerender(
      <GitHubProjectForm
        availableScopes={scopes}
        onSubmit={vi.fn()}
        template={null}
      />
    );

    expect(field(/^repository/i)).toHaveValue('lsst-sqre/sqr-120');
    expect(field(/^workflow/i)).toHaveValue('.github/workflows/ci.yaml');
    expect(
      screen.getByRole('checkbox', { name: /exec:linkcheck/ })
    ).toBeChecked();
    expect(
      screen.getByRole('button', { name: /register project/i })
    ).toBeInTheDocument();
  });

  test("drops the last attempt's failure when the template changes", async () => {
    const onSubmit = vi.fn(async () => {
      throw new GitHubProjectFailureError({
        message: 'GitHub project template technote is disabled.',
        field: null,
        retryable: false,
      });
    });
    const { rerender } = render(
      <GitHubProjectForm
        availableScopes={scopes}
        onSubmit={onSubmit}
        template={technote}
        defaultValues={{ repository: 'lsst-sqre/sqr-120' }}
      />
    );
    await provision();
    expect(await screen.findByText(/is disabled/)).toBeInTheDocument();

    rerender(
      <GitHubProjectForm
        availableScopes={scopes}
        onSubmit={onSubmit}
        template={null}
        defaultValues={{ repository: 'lsst-sqre/sqr-120' }}
      />
    );

    expect(screen.queryByText(/is disabled/)).not.toBeInTheDocument();
  });
});
