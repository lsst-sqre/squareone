import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, test, vi } from 'vitest';

import {
  DEFAULT_LIFETIME,
  type LifetimeValue,
} from '../../lib/githubProjects/lifetime';
import MaxLifetimeField, {
  type MaxLifetimeFieldProps,
} from './MaxLifetimeField';

/** The field with its value held in state, reporting each change. */
function Harness({
  initialValue = DEFAULT_LIFETIME,
  onChange = vi.fn(),
  ...props
}: Partial<MaxLifetimeFieldProps> & { initialValue?: LifetimeValue }) {
  const [value, setValue] = useState(initialValue);
  return (
    <MaxLifetimeField
      id="lifetime"
      {...props}
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange(next);
      }}
    />
  );
}

function lifetimeSelect() {
  return screen.getByRole('combobox', { name: /maximum lifetime/i });
}

async function choose(option: string) {
  await userEvent.click(lifetimeSelect());
  await userEvent.click(await screen.findByRole('option', { name: option }));
}

describe('MaxLifetimeField', () => {
  test('defaults to the one-hour preset', () => {
    render(<Harness />);

    expect(lifetimeSelect()).toHaveTextContent('1 hour');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  test('takes focus from its label', async () => {
    render(<Harness />);
    const select = lifetimeSelect();
    expect(select).toHaveAttribute('id', 'lifetime');

    await userEvent.click(screen.getByText('Maximum lifetime'));

    // The squared Select opens on a label's click, on the chosen preset.
    expect(select).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('option', { name: '1 hour' })).toHaveFocus();
  });

  test('offers the presets and Custom', async () => {
    render(<Harness />);

    await userEvent.click(lifetimeSelect());

    const options = await screen.findAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual([
      '15 minutes',
      '30 minutes',
      '1 hour',
      '2 hours',
      '6 hours',
      'Custom',
    ]);
  });

  test('reports a chosen preset as its seconds', async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);

    await choose('2 hours');

    expect(onChange).toHaveBeenLastCalledWith({
      type: 'preset',
      seconds: 7200,
    });
  });

  test('reveals a number and a unit for Custom, seeded from the preset', async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);

    await choose('Custom');

    expect(onChange).toHaveBeenLastCalledWith({
      type: 'custom',
      amount: '1',
      unit: 'hours',
    });
    expect(
      screen.getByRole('textbox', { name: /custom maximum lifetime/i })
    ).toHaveValue('1');
    expect(
      screen.getByRole('combobox', { name: /lifetime unit/i })
    ).toHaveTextContent('hours');
  });

  test('reports a typed custom amount and a changed unit', async () => {
    const onChange = vi.fn();
    render(
      <Harness
        onChange={onChange}
        initialValue={{ type: 'custom', amount: '1', unit: 'hours' }}
      />
    );

    const amount = screen.getByRole('textbox', {
      name: /custom maximum lifetime/i,
    });
    await userEvent.clear(amount);
    await userEvent.type(amount, '45');
    expect(onChange).toHaveBeenLastCalledWith({
      type: 'custom',
      amount: '45',
      unit: 'hours',
    });

    await userEvent.click(
      screen.getByRole('combobox', { name: /lifetime unit/i })
    );
    await userEvent.click(
      await screen.findByRole('option', { name: 'minutes' })
    );
    expect(onChange).toHaveBeenLastCalledWith({
      type: 'custom',
      amount: '45',
      unit: 'minutes',
    });
  });

  test('opens a stored value that is not a preset as Custom', () => {
    render(
      <Harness
        initialValue={{ type: 'custom', amount: '90', unit: 'minutes' }}
      />
    );

    expect(lifetimeSelect()).toHaveTextContent('Custom');
    expect(
      screen.getByRole('textbox', { name: /custom maximum lifetime/i })
    ).toHaveValue('90');
  });

  test('goes back to a preset from Custom', async () => {
    const onChange = vi.fn();
    render(
      <Harness
        onChange={onChange}
        initialValue={{ type: 'custom', amount: '90', unit: 'minutes' }}
      />
    );

    await choose('30 minutes');

    expect(onChange).toHaveBeenLastCalledWith({
      type: 'preset',
      seconds: 1800,
    });
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  test('reports a blur of the custom amount', async () => {
    const onBlur = vi.fn();
    render(
      <Harness
        onBlur={onBlur}
        initialValue={{ type: 'custom', amount: '1', unit: 'hours' }}
      />
    );

    await userEvent.click(
      screen.getByRole('textbox', { name: /custom maximum lifetime/i })
    );
    await userEvent.tab();

    expect(onBlur).toHaveBeenCalled();
  });

  test('shows an error on the field', () => {
    render(
      <Harness
        initialValue={{ type: 'custom', amount: '9', unit: 'hours' }}
        error="max_lifetime must be at most 21600s"
      />
    );

    expect(
      screen.getByText('max_lifetime must be at most 21600s')
    ).toBeInTheDocument();
    expect(
      screen.getByRole('textbox', { name: /custom maximum lifetime/i })
    ).toHaveAttribute('aria-invalid', 'true');
  });

  test('disables every control', () => {
    render(
      <Harness
        disabled
        initialValue={{ type: 'custom', amount: '1', unit: 'hours' }}
      />
    );

    expect(lifetimeSelect()).toBeDisabled();
    expect(
      screen.getByRole('textbox', { name: /custom maximum lifetime/i })
    ).toBeDisabled();
    expect(
      screen.getByRole('combobox', { name: /lifetime unit/i })
    ).toBeDisabled();
  });
});
