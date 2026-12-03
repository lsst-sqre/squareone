import { render, screen, waitFor } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, test, vi } from 'vitest';

import { GitHubProjectFailureError } from '../../lib/githubProjects/errors';
import GitHubProjectTemplateForm, {
  type GitHubProjectTemplateFormProps,
} from './GitHubProjectTemplateForm';

const scopes = [
  { name: 'exec:linkcheck', description: 'Check documentation links' },
  { name: 'write:docverse', description: 'Publish documentation' },
];

function renderForm(props: Partial<GitHubProjectTemplateFormProps> = {}) {
  const onSubmit = vi.fn<GitHubProjectTemplateFormProps['onSubmit']>(
    async () => {}
  );
  render(
    <GitHubProjectTemplateForm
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

async function create() {
  await userEvent.click(
    screen.getByRole('button', { name: /create template/i })
  );
}

/** Fill in a valid name and one owner. */
async function fillRequired() {
  await userEvent.type(field(/^name/i), 'technote');
  await userEvent.type(field(/^owners/i), 'lsst-sqre');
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

describe('GitHubProjectTemplateForm', () => {
  test('renders the template fields', () => {
    renderForm();

    expect(field(/^name/i)).toBeInTheDocument();
    expect(field(/^description/i)).toBeInTheDocument();
    expect(field(/^owners/i)).toBeInTheDocument();
    expect(field(/^repository pattern/i)).toBeInTheDocument();
    expect(field(/^workflow/i)).toBeInTheDocument();
    expect(field(/^environment/i)).toBeInTheDocument();
    expect(field(/^ref/i)).toBeInTheDocument();
    expect(screen.getByRole('group', { name: /^scopes/i })).toBeInTheDocument();
    expect(
      screen.getByRole('combobox', { name: /maximum lifetime/i })
    ).toHaveTextContent('1 hour');
  });

  test('has no repository, requested-by or bot username, which come with each project', () => {
    renderForm();

    expect(
      screen.queryByRole('textbox', { name: /^repository$/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('textbox', { name: /^requested by/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('textbox', { name: /^bot username/i })
    ).not.toBeInTheDocument();
  });

  test('says the constraints apply to every project provisioned from it', () => {
    renderForm();

    expect(
      screen.getByText(/every project provisioned from this template/i)
    ).toBeInTheDocument();
  });

  test('submits a name, an owner and scopes', async () => {
    const { onSubmit } = renderForm();

    await fillRequired();
    await userEvent.click(
      screen.getByRole('checkbox', { name: /write:docverse/ })
    );
    await create();

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      name: 'technote',
      owners: 'lsst-sqre',
      scopes: ['write:docverse'],
      max_lifetime: { type: 'preset', seconds: 3600 },
      repository_pattern: '',
      workflow: '',
    });
  });

  test('takes several owners, one per line', async () => {
    const { onSubmit } = renderForm();

    await userEvent.type(field(/^name/i), 'technote');
    await userEvent.type(field(/^owners/i), 'lsst-sqre{Enter}lsst-dm');
    await create();

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0].owners).toBe('lsst-sqre\nlsst-dm');
  });

  test('requires a name and an owner before sending anything', async () => {
    const { onSubmit } = renderForm();

    await create();

    expect(await screen.findByText(/name is required/i)).toBeInTheDocument();
    expect(
      screen.getByText(/enter at least one github organization or user/i)
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  test('submits on one click while focus is in an invalid field', async () => {
    const user = userEvent.setup();
    const { onSubmit } = renderForm({ defaultValues: { name: 'technote' } });
    const owners = field(/^owners/i);
    await user.type(owners, 'lsst_sqre');
    const button = screen.getByRole('button', { name: /create template/i });

    // The press takes focus from the field. Nothing may appear above the
    // button while it is held, or the button moves out from under the
    // pointer and the release, and so the click, misses it.
    await press(user, button);
    expect(owners).not.toHaveFocus();
    expect(
      screen.queryByText(/is not a GitHub organization or user name/)
    ).not.toBeInTheDocument();
    await release(user, button);

    expect(
      await screen.findByText(/is not a GitHub organization or user name/)
    ).toBeInTheDocument();
    expect(owners).toHaveFocus();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  test('clears an error as the field is corrected, so one click then sends', async () => {
    const user = userEvent.setup();
    const { onSubmit } = renderForm({ defaultValues: { name: 'technote' } });
    const owners = field(/^owners/i);
    await user.type(owners, 'lsst_sqre');
    await create();
    expect(
      await screen.findByText(/is not a GitHub organization or user name/)
    ).toBeInTheDocument();

    await user.clear(owners);
    await user.type(owners, 'lsst-sqre');
    expect(owners).toHaveFocus();
    expect(
      screen.queryByText(/is not a GitHub organization or user name/)
    ).not.toBeInTheDocument();
    const button = screen.getByRole('button', { name: /create template/i });
    await press(user, button);
    await release(user, button);

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0].owners).toBe('lsst-sqre');
  });

  test.each([
    [/^name/i, 'Tech Note', /^Name must be lowercase letters/],
    [/^owners/i, 'lsst/sqre', /is not a GitHub organization or user name/],
    [/^workflow/i, 'ci.yaml', /^Workflow must be/],
    [/^ref/i, 'main', /must start with refs\//],
  ])(
    'catches an invalid %s before sending anything',
    async (name, value, message) => {
      const { onSubmit } = renderForm({
        defaultValues: { name: 'technote', owners: 'lsst-sqre' },
      });

      await userEvent.clear(field(name));
      await userEvent.type(field(name), value);
      await create();

      expect(await screen.findByText(message)).toBeInTheDocument();
      expect(onSubmit).not.toHaveBeenCalled();
    }
  );

  test('leaves the repository pattern to Gafaelfawr', async () => {
    const { onSubmit } = renderForm();

    await fillRequired();
    // `[[` types a literal `[` in user-event's keyboard syntax.
    await userEvent.type(field(/^repository pattern/i), '^[[a-z');
    await create();

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0].repository_pattern).toBe('^[a-z');
  });

  test.each([
    ['name', /^name/i, 'GitHub project template technote already exists'],
    ['owners', /^owners/i, 'GitHub owner no-such-owner not found'],
    [
      'repository_pattern',
      /^repository pattern/i,
      'Value error, repository_pattern is not a valid regular expression',
    ],
  ])(
    "shows Gafaelfawr's message on the %s field, keeping the input",
    async (fieldName, label, message) => {
      const onSubmit = vi.fn(async () => {
        throw new GitHubProjectFailureError({
          message,
          field: fieldName,
          retryable: false,
        });
      });
      renderForm({
        onSubmit,
        defaultValues: {
          name: 'technote',
          owners: 'lsst-sqre\nno-such-owner',
          repository_pattern: '^[a-z',
          environment: 'production',
        },
      });

      await create();

      await waitFor(() =>
        expect(field(label)).toHaveAccessibleDescription(
          expect.stringContaining(message)
        )
      );
      expect(field(/^name/i)).toHaveValue('technote');
      expect(field(/^owners/i)).toHaveValue('lsst-sqre\nno-such-owner');
      expect(field(/^environment/i)).toHaveValue('production');
    }
  );

  test('moves focus to the field the failure names once the form is enabled again', async () => {
    // As in the page, the form is disabled while the request is in flight, so
    // the field cannot take focus until the failure has re-enabled it.
    function Harness() {
      const [isSubmitting, setIsSubmitting] = useState(false);
      return (
        <GitHubProjectTemplateForm
          availableScopes={scopes}
          defaultValues={{ name: 'technote', owners: 'lsst-sqre' }}
          isSubmitting={isSubmitting}
          onSubmit={async () => {
            setIsSubmitting(true);
            try {
              // Let React render the disabled form, as during a request.
              await new Promise((resolve) => setTimeout(resolve, 20));
              throw new GitHubProjectFailureError({
                message: 'GitHub project template technote already exists',
                field: 'name',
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

    await create();

    await waitFor(() => expect(field(/^name/i)).toHaveFocus());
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
        name: 'technote',
        owners: 'lsst-sqre',
        max_lifetime: { type: 'custom', amount: '12', unit: 'hours' },
      },
    });

    await create();

    await waitFor(() =>
      expect(
        screen.getByRole('textbox', { name: /custom maximum lifetime/i })
      ).toHaveAccessibleDescription(
        expect.stringContaining('max_lifetime must be at most 21600s')
      )
    );
  });

  test('opens the identity section to show an error on one of its fields', async () => {
    const onSubmit = vi.fn(async () => {
      throw new GitHubProjectFailureError({
        message: 'Invalid group name',
        field: 'groups',
        retryable: false,
      });
    });
    renderForm({
      onSubmit,
      defaultValues: { name: 'technote', owners: 'lsst-sqre' },
    });

    expect(field(/^groups/i)).not.toBeVisible();
    await create();

    await waitFor(() => expect(field(/^groups/i)).toBeVisible());
    expect(field(/^groups/i)).toHaveAccessibleDescription(
      expect.stringContaining('Invalid group name')
    );
  });

  test('shows a failure that names no field above the form, with a retry when one can help', async () => {
    const onSubmit = vi
      .fn<GitHubProjectTemplateFormProps['onSubmit']>()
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
      defaultValues: { name: 'technote', owners: 'lsst-sqre' },
    });

    await create();

    expect(
      await screen.findByText('Failed to create the template.')
    ).toBeInTheDocument();
    expect(screen.getByText(/nothing was changed/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /try again/i }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(screen.queryByText(/nothing was changed/i)).not.toBeInTheDocument()
    );
  });

  test('shows any other rejection above the form without a retry', async () => {
    renderForm({
      onSubmit: async () => {
        throw new Error('Something went wrong');
      },
      defaultValues: { name: 'technote', owners: 'lsst-sqre' },
    });

    await create();

    expect(await screen.findByText('Something went wrong')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /try again/i })
    ).not.toBeInTheDocument();
  });

  test('disables every field and the submit button', () => {
    renderForm({ disabled: true });

    expect(field(/^name/i)).toBeDisabled();
    expect(field(/^owners/i)).toBeDisabled();
    expect(
      screen.getByRole('checkbox', { name: /write:docverse/ })
    ).toBeDisabled();
    expect(
      screen.getByRole('button', { name: /create template/i })
    ).toBeDisabled();
  });

  test('offers Cancel when given a handler', async () => {
    const onCancel = vi.fn();
    renderForm({ onCancel });

    await userEvent.click(screen.getByRole('button', { name: /cancel/i }));

    expect(onCancel).toHaveBeenCalled();
  });
});

describe('GitHubProjectTemplateForm in edit mode', () => {
  const template = {
    name: 'technote',
    owners: 'lsst-sqre\nlsst-dm',
    repository_pattern: '^[a-z]+-[0-9]{3,}$',
    scopes: ['write:docverse'],
  };

  test('saves the seeded values with a "Save changes" button', async () => {
    const { onSubmit } = renderForm({ mode: 'edit', defaultValues: template });

    expect(
      screen.queryByRole('button', { name: /create template/i })
    ).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0]).toMatchObject(template);
  });

  test('shows the name but does not let it be changed', async () => {
    renderForm({ mode: 'edit', defaultValues: template });

    const name = field(/^name/i);
    expect(name).toHaveValue('technote');
    expect(name).toHaveAttribute('readonly');
    expect(name).toHaveAccessibleDescription(/cannot be changed/i);
    await userEvent.type(name, 'x');
    expect(name).toHaveValue('technote');
  });

  test('names a failed save as such', async () => {
    renderForm({
      mode: 'edit',
      defaultValues: template,
      onSubmit: async () => {
        throw new Error('Something went wrong');
      },
    });

    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(
      await screen.findByText('Failed to save the template.')
    ).toBeInTheDocument();
  });
});
