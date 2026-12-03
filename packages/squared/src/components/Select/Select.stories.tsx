import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Button } from '../Button';
import FormField from '../FormField';
import { Select } from './Select';
import styles from './Select.module.css';

const meta: Meta<typeof Select> = {
  title: 'Components/Select',
  component: Select,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  argTypes: {
    placeholder: {
      control: 'text',
      description: 'Placeholder text when no option is selected',
    },
    size: {
      control: 'radio',
      options: ['sm', 'md', 'lg'],
      description: 'Size of the select trigger',
    },
    fullWidth: {
      control: 'boolean',
      description: 'Whether the select should take full width',
    },
    disabled: {
      control: 'boolean',
      description: 'Whether the select is disabled',
    },
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

// Basic select story
export const BasicSelect: Story = {
  render: () => (
    <Select placeholder="Choose a country">
      <Select.Group label="North America">
        <Select.Item value="us">United States</Select.Item>
        <Select.Item value="ca">Canada</Select.Item>
        <Select.Item value="mx">Mexico</Select.Item>
      </Select.Group>
      <Select.Separator />
      <Select.Group label="Europe">
        <Select.Item value="uk">United Kingdom</Select.Item>
        <Select.Item value="fr">France</Select.Item>
        <Select.Item value="de">Germany</Select.Item>
        <Select.Item value="es">Spain</Select.Item>
      </Select.Group>
      <Select.Separator />
      <Select.Group label="Asia">
        <Select.Item value="jp">Japan</Select.Item>
        <Select.Item value="cn">China</Select.Item>
        <Select.Item value="kr">South Korea</Select.Item>
      </Select.Group>
    </Select>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole('combobox');

    // Test that select is rendered with placeholder
    expect(trigger).toBeInTheDocument();
    expect(trigger).toHaveTextContent('Choose a country');

    // Test opening the dropdown
    await userEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');

    // Test that groups are rendered (search in document since groups are portaled)
    await waitFor(() => {
      expect(
        within(document.body).getByText('North America')
      ).toBeInTheDocument();
    });
    expect(within(document.body).getByText('Europe')).toBeInTheDocument();
    expect(within(document.body).getByText('Asia')).toBeInTheDocument();

    // Test that options are rendered (search in document since options are portaled)
    await waitFor(() => {
      expect(
        within(document.body).getByRole('option', { name: 'United States' })
      ).toBeInTheDocument();
    });
    expect(
      within(document.body).getByRole('option', { name: 'France' })
    ).toBeInTheDocument();
  },
};

// Pre-selected value
export const WithDefaultValue: Story = {
  render: () => (
    <Select defaultValue="uk">
      <Select.Group label="Europe">
        <Select.Item value="uk">United Kingdom</Select.Item>
        <Select.Item value="fr">France</Select.Item>
        <Select.Item value="de">Germany</Select.Item>
      </Select.Group>
    </Select>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole('combobox');

    // Test that the pre-selected value is displayed
    expect(trigger).toHaveTextContent('United Kingdom');
  },
};

// Disabled options
export const WithDisabledOptions: Story = {
  render: () => (
    <Select placeholder="Choose a service level">
      <Select.Item value="basic">Basic</Select.Item>
      <Select.Item value="premium">Premium</Select.Item>
      <Select.Item value="enterprise" disabled>
        Enterprise (Coming Soon)
      </Select.Item>
    </Select>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole('combobox');

    await userEvent.click(trigger);

    const disabledOption = await waitFor(() =>
      within(document.body).getByRole('option', {
        name: 'Enterprise (Coming Soon)',
      })
    );
    expect(disabledOption).toHaveAttribute('data-disabled');
  },
};

// Size variants
export const SizeVariants: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <Select size="sm" placeholder="Small select">
        <Select.Item value="small">Small option</Select.Item>
      </Select>
      <Select size="md" placeholder="Medium select">
        <Select.Item value="medium">Medium option</Select.Item>
      </Select>
      <Select size="lg" placeholder="Large select">
        <Select.Item value="large">Large option</Select.Item>
      </Select>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const triggers = canvas.getAllByRole('combobox');

    expect(triggers[0]).toHaveClass(styles.sm);
    expect(triggers[1]).toHaveClass(styles.md);
    expect(triggers[2]).toHaveClass(styles.lg);
  },
};

// Full width variant
export const FullWidth: Story = {
  render: () => (
    <div style={{ width: '400px' }}>
      <Select fullWidth placeholder="Full width select">
        <Select.Item value="option1">Option 1</Select.Item>
        <Select.Item value="option2">Option 2</Select.Item>
        <Select.Item value="option3">Option 3</Select.Item>
      </Select>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const parentElement = canvasElement.parentElement ?? document.body;
    const canvas = within(parentElement);
    const container = canvas
      .getByRole('combobox')
      .closest('[class*="container"]');
    expect(container).toHaveClass(styles.fullWidth);
  },
};

// Long scrollable list
export const ScrollableList: Story = {
  render: () => (
    <Select placeholder="Choose a programming language">
      <Select.Group label="Popular">
        <Select.Item value="javascript">JavaScript</Select.Item>
        <Select.Item value="typescript">TypeScript</Select.Item>
        <Select.Item value="python">Python</Select.Item>
        <Select.Item value="java">Java</Select.Item>
        <Select.Item value="csharp">C#</Select.Item>
      </Select.Group>
      <Select.Separator />
      <Select.Group label="Systems">
        <Select.Item value="rust">Rust</Select.Item>
        <Select.Item value="cpp">C++</Select.Item>
        <Select.Item value="c">C</Select.Item>
        <Select.Item value="go">Go</Select.Item>
        <Select.Item value="zig">Zig</Select.Item>
      </Select.Group>
      <Select.Separator />
      <Select.Group label="Functional">
        <Select.Item value="haskell">Haskell</Select.Item>
        <Select.Item value="elm">Elm</Select.Item>
        <Select.Item value="clojure">Clojure</Select.Item>
        <Select.Item value="ocaml">OCaml</Select.Item>
      </Select.Group>
      <Select.Separator />
      <Select.Group label="Web Assembly">
        <Select.Item value="wasm">WebAssembly</Select.Item>
        <Select.Item value="wat">WebAssembly Text</Select.Item>
      </Select.Group>
    </Select>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole('combobox');

    await userEvent.click(trigger);

    // Test scroll buttons appear (should be present for long lists)
    const scrollButtons = document.querySelectorAll(`[class*="scrollButton"]`);
    expect(scrollButtons.length).toBeGreaterThan(0);
  },
};

// Disabled state
export const DisabledState: Story = {
  render: () => (
    <Select disabled placeholder="This select is disabled">
      <Select.Item value="option1">Option 1</Select.Item>
      <Select.Item value="option2">Option 2</Select.Item>
    </Select>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole('combobox');

    expect(trigger).toBeDisabled();

    // Test that clicking doesn't open the dropdown
    await userEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  },
};

// Error state (using FormField)
export const WithFormFieldError: Story = {
  render: () => (
    <FormField error="Please select a valid option" required>
      <FormField.Label htmlFor="country-select">Country</FormField.Label>
      <FormField.Select
        id="country-select"
        placeholder="Choose your country"
        aria-invalid={true}
      >
        <Select.Group label="North America">
          <Select.Item value="us">United States</Select.Item>
          <Select.Item value="ca">Canada</Select.Item>
        </Select.Group>
        <Select.Group label="Europe">
          <Select.Item value="uk">United Kingdom</Select.Item>
          <Select.Item value="fr">France</Select.Item>
        </Select.Group>
      </FormField.Select>
    </FormField>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole('combobox');
    const errorMessage = canvas.getByText('Please select a valid option');
    const label = canvas.getByText('Country');

    // Test error state styling and ARIA attributes
    expect(trigger).toHaveAttribute('aria-invalid', 'true');
    expect(trigger).toHaveAttribute('aria-describedby');
    expect(errorMessage).toHaveAttribute('role', 'status');
    expect(errorMessage).toHaveAttribute('aria-live', 'polite');

    // Test required label
    const requiredIndicator = label.querySelector(`[class*="required"]`);
    expect(requiredIndicator).toBeInTheDocument();
  },
};

// FormField integration with description
export const WithFormFieldDescription: Story = {
  render: () => (
    <FormField description="Select your primary programming language">
      <FormField.Label htmlFor="language-select">
        Programming Language
      </FormField.Label>
      <FormField.Select id="language-select" placeholder="Choose a language">
        <Select.Group label="Popular">
          <Select.Item value="javascript">JavaScript</Select.Item>
          <Select.Item value="python">Python</Select.Item>
          <Select.Item value="java">Java</Select.Item>
        </Select.Group>
      </FormField.Select>
    </FormField>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole('combobox');
    const description = canvas.getByText(
      'Select your primary programming language'
    );

    // Test that description is properly associated
    expect(trigger).toHaveAttribute('aria-describedby');
    expect(description).toBeInTheDocument();
  },
};

// A label pointing at the select's id, which the trigger carries
export const WithLabel: Story = {
  render: () => {
    const [value, setValue] = useState('python');

    return (
      <FormField>
        <FormField.Label htmlFor="labelled-language-select">
          Programming Language
        </FormField.Label>
        <FormField.Select
          id="labelled-language-select"
          value={value}
          onValueChange={setValue}
          aria-label={`Programming Language: ${value}`}
        >
          <Select.Item value="javascript">JavaScript</Select.Item>
          <Select.Item value="python">Python</Select.Item>
          <Select.Item value="rust">Rust</Select.Item>
        </FormField.Select>
      </FormField>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole('combobox');
    expect(trigger).toHaveAttribute('id', 'labelled-language-select');

    // Clicking the label activates the select: Radix opens it on the chosen
    // option, as it does for any click no mouse press on the trigger started.
    await userEvent.click(canvas.getByText('Programming Language'));
    await waitFor(() => {
      expect(trigger).toHaveAttribute('aria-expanded', 'true');
      expect(
        within(document.body).getByRole('option', { name: 'Python' })
      ).toHaveFocus();
    });

    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};

// Controlled component example
export const ControlledSelect: Story = {
  render: () => {
    const [value, setValue] = useState<string>('');

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <Select
          value={value}
          onValueChange={setValue}
          placeholder="Choose a framework"
        >
          <Select.Group label="React">
            <Select.Item value="react">React</Select.Item>
            <Select.Item value="next">Next.js</Select.Item>
            <Select.Item value="gatsby">Gatsby</Select.Item>
          </Select.Group>
          <Select.Separator />
          <Select.Group label="Vue">
            <Select.Item value="vue">Vue.js</Select.Item>
            <Select.Item value="nuxt">Nuxt.js</Select.Item>
          </Select.Group>
        </Select>
        <div>Selected value: {value || 'None'}</div>
        <div>
          <Button size="sm" onClick={() => setValue('')}>
            Clear Selection
          </Button>
        </div>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole('combobox');
    const selectedValue = canvas.getByText(/Selected value:/);
    const clearButton = canvas.getByRole('button', { name: 'Clear Selection' });

    // Test initial state
    expect(selectedValue).toHaveTextContent('Selected value: None');

    // Test selection
    await userEvent.click(trigger);
    const reactOption = await waitFor(() =>
      within(document.body).getByRole('option', { name: 'React' })
    );
    await userEvent.click(reactOption);

    await waitFor(() => {
      expect(selectedValue).toHaveTextContent('Selected value: react');
      expect(trigger).toHaveTextContent('React');
    });

    // Test clearing
    await userEvent.click(clearButton);
    await waitFor(() => {
      expect(selectedValue).toHaveTextContent('Selected value: None');
    });
  },
};

// Interaction testing
export const InteractionTest: Story = {
  render: () => (
    <Select placeholder="Test keyboard navigation">
      <Select.Item value="first">First Option</Select.Item>
      <Select.Item value="second">Second Option</Select.Item>
      <Select.Item value="third">Third Option</Select.Item>
    </Select>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole('combobox');

    // Test keyboard opening
    trigger.focus();
    await userEvent.keyboard('{Enter}');
    expect(trigger).toHaveAttribute('aria-expanded', 'true');

    // Test arrow key navigation - navigate to second option
    await userEvent.keyboard('{ArrowDown}');
    const secondOption = await waitFor(() =>
      within(document.body).getByRole('option', { name: 'Second Option' })
    );
    expect(secondOption).toBeInTheDocument();

    // Test selection with Enter
    await userEvent.keyboard('{Enter}');
    expect(trigger).toHaveTextContent('Second Option');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  },
};

// React Hook Form integration
export const ReactHookFormIntegration: Story = {
  render: () => {
    const {
      register,
      handleSubmit,
      watch,
      setValue,
      formState: { errors },
    } = useForm({
      defaultValues: {
        country: '',
        language: 'javascript',
      },
    });

    const watchCountry = watch('country');
    const watchLanguage = watch('language');

    const onSubmit = (data: { country: string; language: string }) => {
      alert(`Form submitted: ${JSON.stringify(data, null, 2)}`);
    };

    return (
      <form onSubmit={handleSubmit(onSubmit)} style={{ width: '300px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <FormField error={errors.country?.message} required>
            <FormField.Label htmlFor="rhf-country">Country</FormField.Label>
            <FormField.Select
              id="rhf-country"
              placeholder="Select your country"
              value={watchCountry}
              onValueChange={(value) =>
                setValue('country', value, { shouldValidate: true })
              }
              {...register('country', {
                required: 'Please select a country',
              })}
            >
              <Select.Group label="North America">
                <Select.Item value="us">United States</Select.Item>
                <Select.Item value="ca">Canada</Select.Item>
              </Select.Group>
              <Select.Group label="Europe">
                <Select.Item value="uk">United Kingdom</Select.Item>
                <Select.Item value="fr">France</Select.Item>
                <Select.Item value="de">Germany</Select.Item>
              </Select.Group>
            </FormField.Select>
          </FormField>

          <FormField>
            <FormField.Label htmlFor="rhf-language">
              Programming Language
            </FormField.Label>
            <FormField.Select
              id="rhf-language"
              value={watchLanguage}
              {...register('language')}
              onValueChange={(value) => setValue('language', value)}
            >
              <Select.Item value="javascript">JavaScript</Select.Item>
              <Select.Item value="typescript">TypeScript</Select.Item>
              <Select.Item value="python">Python</Select.Item>
              <Select.Item value="java">Java</Select.Item>
            </FormField.Select>
          </FormField>

          <Button type="submit">Submit Form</Button>
        </div>
      </form>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    // Test pre-filled language field
    const languageSelect = canvas.getAllByRole('combobox')[1];
    expect(languageSelect).toHaveTextContent('JavaScript');

    // Test form submission without required field - should show validation error
    const submitButton = canvas.getByRole('button', { name: 'Submit Form' });
    await userEvent.click(submitButton);

    // Wait for validation error to appear
    await waitFor(() => {
      const errorMessage = canvas.getByText('Please select a country');
      expect(errorMessage).toBeInTheDocument();
    });

    // Test that country field is marked as invalid
    const countrySelect = canvas.getAllByRole('combobox')[0];
    expect(countrySelect).toHaveAttribute('aria-invalid', 'true');

    // Now select a country and test successful submission
    await userEvent.click(countrySelect);

    // Wait for dropdown to open and options to appear
    await waitFor(() => {
      expect(within(document.body).getByRole('listbox')).toBeInTheDocument();
    });

    const usOption = await waitFor(() =>
      within(document.body).getByRole('option', { name: 'United States' })
    );
    await userEvent.click(usOption);

    // Wait for error to clear
    await waitFor(() => {
      expect(
        canvas.queryByText('Please select a country')
      ).not.toBeInTheDocument();
    });

    // Test that country field is no longer invalid
    await waitFor(
      () => {
        // React Hook Form may set aria-invalid to false or remove it entirely
        const ariaInvalid = countrySelect.getAttribute('aria-invalid');
        expect(ariaInvalid === 'false' || ariaInvalid === null).toBe(true);
      },
      { timeout: 3000 }
    );

    // Test form submission with valid data
    await userEvent.click(submitButton);

    // Form should submit successfully (alert will be shown in browser)
  },
};

// The select under the dark toolbar theme, so the migration of the chevron
// `.icon` and the `[data-placeholder]` trigger text off the fixed
// `--rsd-color-gray-500` scale token onto the adaptive
// `--rsd-component-text-secondary-color` token (plus the group label and hover
// surfaces) is visually verifiable in dark mode and can't silently rot — the
// placeholder and chevron previously rendered near-invisible gray-500 on the
// dark background. Pins the `withThemeByDataAttribute` global to `dark` so the
// toolbar renders the story with `data-theme="dark"` (toggle the toolbar theme
// to compare against the light stories above). Opens the menu so the muted
// group label is also visible in dark mode.
export const Dark: Story = {
  // Pins the theme global to dark, which in docs mode would flip the shared
  // <html data-theme> for every story on the page; keep it out of autodocs.
  tags: ['!autodocs'],
  globals: {
    theme: 'dark',
  },
  render: () => (
    <Select placeholder="Choose a country">
      <Select.Group label="North America">
        <Select.Item value="us">United States</Select.Item>
        <Select.Item value="ca">Canada</Select.Item>
      </Select.Group>
      <Select.Separator />
      <Select.Group label="Europe">
        <Select.Item value="uk">United Kingdom</Select.Item>
        <Select.Item value="fr">France</Select.Item>
      </Select.Group>
    </Select>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole('combobox');

    // The placeholder text renders (it maps to an adaptive, legible token in
    // both themes rather than the old near-invisible fixed gray-500).
    expect(trigger).toHaveTextContent('Choose a country');

    // Open the menu so the muted group labels are visible in dark mode.
    await userEvent.click(trigger);
    await waitFor(() => {
      expect(
        within(document.body).getByText('North America')
      ).toBeInTheDocument();
    });
    expect(within(document.body).getByText('Europe')).toBeInTheDocument();
  },
};

// The colors of the item states, as `getComputedStyle` reports them. Light
// theme tints a highlighted (and focus-visible) item with
// `--rsd-color-primary-50` and a checked item with `--rsd-color-primary-100`,
// both under `--rsd-color-primary-900` text, with a `--rsd-color-primary-600`
// check mark. Dark theme gives both states the adaptive
// `--rsd-component-surface-secondary-background-color` under
// `--rsd-component-text-color`, a dark surface with light text, with a
// brighter `--rsd-color-primary-400` check mark that stays legible on it.
type SelectItemColors = {
  highlighted: { background: string; text: string };
  checked: { background: string; text: string };
  checkMark: string;
};

const lightItemColors: SelectItemColors = {
  highlighted: { background: 'rgb(251, 254, 254)', text: 'rgb(15, 18, 18)' },
  checked: { background: 'rgb(245, 245, 245)', text: 'rgb(15, 18, 18)' },
  checkMark: 'rgb(5, 139, 140)',
};

const darkItemColors: SelectItemColors = {
  highlighted: { background: 'rgb(49, 53, 54)', text: 'rgb(220, 224, 227)' },
  checked: { background: 'rgb(49, 53, 54)', text: 'rgb(220, 224, 227)' },
  checkMark: 'rgb(0, 186, 188)',
};

// Waits for `item`'s colors to settle (the item transitions between states).
const expectItemColors = async (
  item: HTMLElement,
  colors: { background: string; text: string }
) => {
  await waitFor(() => {
    const style = getComputedStyle(item);
    expect(style.backgroundColor).toBe(colors.background);
    expect(style.color).toBe(colors.text);
  });
};

const HighlightSelect = () => (
  <Select defaultValue="ca">
    <Select.Item value="us">United States</Select.Item>
    <Select.Item value="ca">Canada</Select.Item>
    <Select.Item value="uk">United Kingdom</Select.Item>
  </Select>
);

// Opens the select from the keyboard and moves the highlight off the checked
// item, then checks the colors of the highlighted, checked, and plain items.
const playHighlightedItems =
  (colors: SelectItemColors): Story['play'] =>
  async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(document.body);

    // Opening the select from the keyboard focuses the checked item.
    canvas.getByRole('combobox').focus();
    await userEvent.keyboard('{Enter}');
    const canada = await waitFor(() =>
      body.getByRole('option', { name: 'Canada' })
    );
    await waitFor(() => expect(canada).toHaveFocus());

    // The arrow keys move the keyboard highlight (and focus ring) on.
    await userEvent.keyboard('{ArrowDown}');
    const unitedKingdom = body.getByRole('option', { name: 'United Kingdom' });
    await waitFor(() => expect(unitedKingdom).toHaveFocus());
    expect(unitedKingdom).toHaveAttribute('data-highlighted');
    await expectItemColors(unitedKingdom, colors.highlighted);

    // The checked item keeps its surface and its check mark, which set it
    // apart from an unchecked item, which has neither.
    expect(canada).toHaveAttribute('data-state', 'checked');
    expect(canada).not.toHaveAttribute('data-highlighted');
    await expectItemColors(canada, colors.checked);
    const checkMark = canada.querySelector('svg');
    expect(checkMark).toBeInTheDocument();
    await waitFor(() => {
      expect(getComputedStyle(checkMark as SVGElement).color).toBe(
        colors.checkMark
      );
    });

    const unitedStates = body.getByRole('option', { name: 'United States' });
    expect(unitedStates).toHaveAttribute('data-state', 'unchecked');
    expect(unitedStates.querySelector('svg')).not.toBeInTheDocument();
    await waitFor(() => {
      expect(getComputedStyle(unitedStates).backgroundColor).toBe(
        'rgba(0, 0, 0, 0)'
      );
    });
  };

// The highlighted, focus-visible, and checked item states in light theme.
export const HighlightedItems: Story = {
  tags: ['!autodocs'],
  render: () => <HighlightSelect />,
  play: playHighlightedItems(lightItemColors),
};

// The highlighted, focus-visible, and checked item states under the dark
// toolbar theme: a dark surface under light text, with the checked item set
// apart by its surface and a legible check mark. Pins the
// `withThemeByDataAttribute` global to `dark`.
export const HighlightedItemsDark: Story = {
  // Pins the theme global to dark, which in docs mode would flip the shared
  // <html data-theme> for every story on the page; keep it out of autodocs.
  tags: ['!autodocs'],
  globals: {
    theme: 'dark',
  },
  render: () => <HighlightSelect />,
  play: playHighlightedItems(darkItemColors),
};
