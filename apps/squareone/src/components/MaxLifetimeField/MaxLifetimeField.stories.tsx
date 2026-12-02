import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { useState } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';

import {
  DEFAULT_LIFETIME,
  type LifetimeValue,
} from '../../lib/githubProjects/lifetime';
import MaxLifetimeField from './MaxLifetimeField';

/** The field with its value held in state, as a form holds it. */
function StatefulMaxLifetimeField(
  props: React.ComponentProps<typeof MaxLifetimeField>
) {
  const [value, setValue] = useState<LifetimeValue>(props.value);
  return (
    <MaxLifetimeField
      {...props}
      value={value}
      onChange={(next) => {
        setValue(next);
        props.onChange(next);
      }}
    />
  );
}

const meta = {
  title: 'Components/MaxLifetimeField',
  component: MaxLifetimeField,
  render: (args) => <StatefulMaxLifetimeField {...args} />,
  args: {
    id: 'max-lifetime',
    value: DEFAULT_LIFETIME,
    onChange: fn(),
    onBlur: fn(),
    disabled: false,
  },
  // Run these stories as interaction tests in the `storybook` vitest project.
  tags: ['test'],
} satisfies Meta<typeof MaxLifetimeField>;

export default meta;
type Story = StoryObj<typeof meta>;

/** One hour, the default, chosen from the presets. */
export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const select = canvas.getByRole('combobox', { name: /maximum lifetime/i });
    await expect(select).toHaveTextContent('1 hour');

    await userEvent.click(select);
    // The options are portaled out of the story's canvas.
    await userEvent.click(
      await within(document.body).findByRole('option', { name: '6 hours' })
    );
    await expect(args.onChange).toHaveBeenLastCalledWith({
      type: 'preset',
      seconds: 21600,
    });
  },
};

/**
 * "Custom" reveals a number and a unit, seeded from the preset that was
 * chosen, and reports the amount as typed.
 */
export const Custom: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole('combobox', { name: /maximum lifetime/i })
    );
    await userEvent.click(
      await within(document.body).findByRole('option', { name: 'Custom' })
    );

    const amount = canvas.getByRole('textbox', {
      name: /custom maximum lifetime/i,
    });
    await expect(amount).toHaveValue('1');
    await expect(
      canvas.getByRole('combobox', { name: /lifetime unit/i })
    ).toHaveTextContent('hours');

    await userEvent.clear(amount);
    await userEvent.type(amount, '90');
    await userEvent.click(
      canvas.getByRole('combobox', { name: /lifetime unit/i })
    );
    await userEvent.click(
      await within(document.body).findByRole('option', { name: 'minutes' })
    );
    await expect(args.onChange).toHaveBeenLastCalledWith({
      type: 'custom',
      amount: '90',
      unit: 'minutes',
    });
  },
};

/** A stored lifetime that is not a preset opens as Custom. */
export const StoredCustomValue: Story = {
  args: {
    value: { type: 'custom', amount: '90', unit: 'minutes' },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole('combobox', { name: /maximum lifetime/i })
    ).toHaveTextContent('Custom');
    await expect(
      canvas.getByRole('textbox', { name: /custom maximum lifetime/i })
    ).toHaveValue('90');
  },
};

/** Gafaelfawr's refusal of a lifetime over its cap, shown on the field. */
export const OverCap: Story = {
  args: {
    value: { type: 'custom', amount: '12', unit: 'hours' },
    error: 'max_lifetime must be at most 21600s',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByText('max_lifetime must be at most 21600s')
    ).toBeInTheDocument();
    await expect(
      canvas.getByRole('textbox', { name: /custom maximum lifetime/i })
    ).toHaveAttribute('aria-invalid', 'true');
  },
};

export const Disabled: Story = {
  args: {
    disabled: true,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole('combobox', { name: /maximum lifetime/i })
    ).toBeDisabled();
  },
};
