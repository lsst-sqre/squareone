import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type React from 'react';
import { describe, expect, test, vi } from 'vitest';

import DeleteGitHubProjectModal from './DeleteGitHubProjectModal';
import DeleteGitHubProjectTemplateModal from './DeleteGitHubProjectTemplateModal';
import DisableGitHubProjectModal from './DisableGitHubProjectModal';

/** The props both confirmation modals take, under a shared pending flag. */
type ModalProps = {
  isOpen: boolean;
  repository: string;
  onConfirm: () => void;
  onCancel: () => void;
  isPending: boolean;
  error?: string | null;
};

/** Each modal, adapted to {@link ModalProps}, with the label of its action. */
const modals: {
  name: string;
  confirmLabel: RegExp;
  render: (props: ModalProps) => React.ReactElement;
}[] = [
  {
    name: 'DisableGitHubProjectModal',
    confirmLabel: /disable project/i,
    render: ({ isPending, ...props }) => (
      <DisableGitHubProjectModal {...props} isDisabling={isPending} />
    ),
  },
  {
    name: 'DeleteGitHubProjectModal',
    confirmLabel: /delete project/i,
    render: ({ isPending, ...props }) => (
      <DeleteGitHubProjectModal {...props} isDeleting={isPending} />
    ),
  },
];

describe.each(modals)('$name', ({ confirmLabel, render: renderModal }) => {
  function renderOpen(props: Partial<ModalProps> = {}) {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    const view = render(
      renderModal({
        isOpen: true,
        repository: 'lsst-sqre/sqr-120',
        onConfirm,
        onCancel,
        isPending: false,
        ...props,
      })
    );
    return { onConfirm, onCancel, ...view };
  }

  test('names the repository and says its outstanding tokens are revoked', () => {
    renderOpen();

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAccessibleDescription(/lsst-sqre\/sqr-120/);
    expect(dialog).toHaveAccessibleDescription(
      /outstanding tokens are revoked/i
    );
  });

  test('renders nothing while closed', () => {
    renderOpen({ isOpen: false });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('confirming calls onConfirm', async () => {
    const { onConfirm, onCancel } = renderOpen();

    await userEvent.click(screen.getByRole('button', { name: confirmLabel }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });

  test('cancelling calls onCancel and not onConfirm', async () => {
    const { onConfirm, onCancel } = renderOpen();

    await userEvent.click(screen.getByRole('button', { name: /cancel/i }));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  test('Escape cancels', async () => {
    const { onCancel } = renderOpen();

    await userEvent.keyboard('{Escape}');

    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  test('cannot be confirmed again or dismissed while the request is in flight', async () => {
    const { onCancel } = renderOpen({ isPending: true });

    const confirm = screen.getByRole('button', { name: confirmLabel });
    expect(confirm).toBeDisabled();
    expect(confirm).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('button', { name: /cancel/i })).toBeDisabled();
    expect(
      screen.queryByRole('button', { name: /close/i })
    ).not.toBeInTheDocument();

    await userEvent.keyboard('{Escape}');
    expect(onCancel).not.toHaveBeenCalled();
  });

  test('shows a failed attempt inside the dialog', () => {
    renderOpen({ error: 'GitHub project 4 not found' });

    expect(screen.getByRole('alert')).toHaveTextContent(
      'GitHub project 4 not found'
    );
  });
});

describe('DisableGitHubProjectModal', () => {
  test('asks to disable the project and says it can be enabled again', () => {
    render(
      <DisableGitHubProjectModal
        isOpen
        repository="lsst-sqre/sqr-120"
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
        isDisabling={false}
      />
    );

    expect(screen.getByRole('dialog')).toHaveAccessibleName(
      'Are you sure you want to disable this project?'
    );
    expect(screen.getByRole('dialog')).toHaveAccessibleDescription(
      /enable the project again/i
    );
  });

  test('names the failed action', () => {
    render(
      <DisableGitHubProjectModal
        isOpen
        repository="lsst-sqre/sqr-120"
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
        isDisabling={false}
        error="Gafaelfawr is unavailable"
      />
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      /failed to disable the project/i
    );
  });
});

describe('DeleteGitHubProjectTemplateModal', () => {
  function renderTemplateModal(
    props: Partial<
      React.ComponentProps<typeof DeleteGitHubProjectTemplateModal>
    >
  ) {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(
      <DeleteGitHubProjectTemplateModal
        isOpen
        name="legacy-docs"
        onConfirm={onConfirm}
        onCancel={onCancel}
        isDeleting={false}
        {...props}
      />
    );
    return { onConfirm, onCancel };
  }

  test('asks to delete the template, naming it, and says it cannot be undone', () => {
    renderTemplateModal({});

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAccessibleName(
      'Are you sure you want to delete this template?'
    );
    expect(dialog).toHaveAccessibleDescription(/legacy-docs/);
    expect(dialog).toHaveAccessibleDescription(/cannot be undone/i);
  });

  test('says a template with projects cannot be deleted, only disabled', () => {
    renderTemplateModal({});

    expect(screen.getByRole('dialog')).toHaveAccessibleDescription(
      /provisioned from it .* disable it instead/i
    );
  });

  test('confirming calls onConfirm', async () => {
    const { onConfirm, onCancel } = renderTemplateModal({});

    await userEvent.click(
      screen.getByRole('button', { name: 'Delete template' })
    );

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });

  test('cannot be confirmed again or dismissed while the request is in flight', async () => {
    const { onCancel } = renderTemplateModal({ isDeleting: true });

    expect(
      screen.getByRole('button', { name: 'Delete template' })
    ).toBeDisabled();
    await userEvent.keyboard('{Escape}');
    expect(onCancel).not.toHaveBeenCalled();
  });

  test('names the failed action', () => {
    renderTemplateModal({
      error: 'GitHub project template legacy-docs is used by 1 project',
    });

    expect(screen.getByRole('alert')).toHaveTextContent(
      /failed to delete the template\. github project template legacy-docs is used by 1 project/i
    );
  });
});

describe('DeleteGitHubProjectModal', () => {
  test('asks to delete the project and says it cannot be undone', () => {
    render(
      <DeleteGitHubProjectModal
        isOpen
        repository="lsst-sqre/sqr-120"
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
        isDeleting={false}
      />
    );

    expect(screen.getByRole('dialog')).toHaveAccessibleName(
      'Are you sure you want to delete this project?'
    );
    expect(screen.getByRole('dialog')).toHaveAccessibleDescription(
      /cannot be undone/i
    );
  });

  test('names the failed action', () => {
    render(
      <DeleteGitHubProjectModal
        isOpen
        repository="lsst-sqre/sqr-120"
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
        isDeleting={false}
        error="Gafaelfawr is unavailable"
      />
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      /failed to delete the project/i
    );
  });
});
