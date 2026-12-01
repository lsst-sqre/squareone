import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Button } from '../Button';
import { Checkbox } from '../Checkbox';
import { TextInput } from '../TextInput';
import { Popover } from './Popover';

const meta: Meta<typeof Popover> = {
  title: 'Components/Popover',
  component: Popover,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          '`Popover` shows a panel of interactive content anchored to a ' +
          'trigger button. Reach for it when a control needs more than a ' +
          'list of actions — for example a filter that holds a text box and a ' +
          'checklist. It is built on Radix UI primitives, so focus ' +
          'management, dismissal, and ARIA wiring work out of the box.\n\n' +
          'For a list of actions or a checklist on its own, use ' +
          '`DropdownMenu`: its menu roles give arrow-key navigation and ' +
          'typeahead, which also make it the wrong home for a text box. To ' +
          'pick one value in a form, use `Select`.\n\n' +
          '**Anatomy** — compose these subcomponents:\n\n' +
          '- `Popover` (root) — owns the open state. Uncontrolled by default; ' +
          'pass `open` + `onOpenChange` to control it, or `defaultOpen` to ' +
          'set the initial state. `modal` (default `true`, like ' +
          '`DropdownMenu`) keeps focus inside the popover and makes the rest ' +
          'of the page inert while it is open.\n' +
          '- `Popover.Trigger` — the button that opens the popover. Renders a ' +
          'styled button with a chevron affordance by default; set ' +
          '`showChevron={false}` to hide it, or `asChild` to use your own ' +
          'element (for example a squared `Button`) as the trigger.\n' +
          '- `Popover.Content` — the panel (`role="dialog"`), rendered in a ' +
          'portal so it escapes overflow clipping. Name it with `aria-label` ' +
          'or `aria-labelledby`. Tune placement with `align` (`start` by ' +
          'default) and `sideOffset` (`6` by default). Content taller than ' +
          'the space beside the trigger scrolls inside the panel.\n' +
          '- `Popover.Close` — closes the popover, for a "Done" button; pass ' +
          '`asChild` to render a squared `Button`.\n\n' +
          'Opening the popover moves focus to the first focusable element in ' +
          'it; Escape, a click outside, or `Popover.Close` closes it and ' +
          'returns focus to the trigger.',
      },
    },
  },
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof meta>;

// The default trigger renders a styled button with a chevron affordance and
// opens a panel of content. Opening moves focus into the panel; Escape closes
// it and returns focus to the trigger.
export const Default: Story = {
  render: () => (
    <Popover>
      <Popover.Trigger>Details</Popover.Trigger>
      <Popover.Content aria-label="Token details">
        <p style={{ margin: 0 }}>
          Service tokens are created for bot users and never expire unless an
          expiration is set.
        </p>
      </Popover.Content>
    </Popover>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(document.body);
    const trigger = canvas.getByRole('button', { name: 'Details' });

    expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    await userEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');

    // The panel is portaled, so search the whole document. With nothing
    // focusable inside, focus moves to the panel itself.
    const dialog = await waitFor(() =>
      body.getByRole('dialog', { name: 'Token details' })
    );
    await waitFor(() => expect(dialog).toHaveFocus());

    // A panel that fits shows all of its content, with no scrollbar.
    expect(dialog.scrollHeight).toBeLessThanOrEqual(dialog.clientHeight);

    await userEvent.keyboard('{Escape}');
    await waitFor(() =>
      expect(body.queryByRole('dialog')).not.toBeInTheDocument()
    );
    expect(trigger).toHaveFocus();
  },
};

const scopeOptions = ['admin:token', 'exec:notebook', 'read:tap', 'user:token'];

// Form controls inside the popover: a text box, a checklist of squared
// `Checkbox`es, and a `Popover.Close` "Done" button. The trigger is a squared
// `Button` passed through `asChild`. Focus moves to the text box on open, a
// tick applies at once with the popover staying open, and "Done" closes it
// and returns focus to the trigger.
export const WithFormControls: Story = {
  render: () => {
    const [selected, setSelected] = useState<string[]>(['read:tap']);
    const [text, setText] = useState('');

    const toggle = (scope: string, checked: boolean) => {
      setSelected((current) =>
        checked
          ? [...current, scope].sort()
          : current.filter((item) => item !== scope)
      );
    };

    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          gap: '1rem',
        }}
      >
        <Popover>
          <Popover.Trigger asChild>
            <Button appearance="outline">Scopes</Button>
          </Popover.Trigger>
          <Popover.Content aria-labelledby="scope-filter-heading">
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.75rem',
              }}
            >
              <strong id="scope-filter-heading">Tokens holding all of</strong>
              <TextInput
                aria-label="Filter scopes"
                placeholder="Filter scopes"
                size="sm"
                value={text}
                onChange={(event) => setText(event.target.value)}
              />
              {scopeOptions.map((scope) => (
                <Checkbox
                  key={scope}
                  label={scope}
                  size="sm"
                  checked={selected.includes(scope)}
                  onCheckedChange={(checked) => toggle(scope, checked === true)}
                />
              ))}
              <Popover.Close asChild>
                <Button size="sm">Done</Button>
              </Popover.Close>
            </div>
          </Popover.Content>
        </Popover>
        <div>
          Selected: {selected.length > 0 ? selected.join(', ') : 'none'}
        </div>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(document.body);
    const trigger = canvas.getByRole('button', { name: 'Scopes' });

    await userEvent.click(trigger);
    const dialog = await waitFor(() =>
      body.getByRole('dialog', { name: 'Tokens holding all of' })
    );

    // Focus moves to the first focusable element, the text box, which takes
    // typing without the popover closing or swallowing keys.
    const textBox = within(dialog).getByRole('textbox', {
      name: 'Filter scopes',
    });
    await waitFor(() => expect(textBox).toHaveFocus());
    await userEvent.keyboard('tap');
    expect(textBox).toHaveValue('tap');

    // A tick applies at once and leaves the popover open.
    await userEvent.click(
      within(dialog).getByRole('checkbox', { name: 'admin:token' })
    );
    await waitFor(() =>
      expect(
        canvas.getByText('Selected: admin:token, read:tap')
      ).toBeInTheDocument()
    );
    expect(trigger).toHaveAttribute('aria-expanded', 'true');

    // Tab moves through the controls without leaving the popover.
    within(dialog).getByRole('checkbox', { name: 'user:token' }).focus();
    await userEvent.tab();
    const done = within(dialog).getByRole('button', { name: 'Done' });
    expect(done).toHaveFocus();

    // "Done" closes the popover and returns focus to the trigger.
    await userEvent.click(done);
    await waitFor(() =>
      expect(body.queryByRole('dialog')).not.toBeInTheDocument()
    );
    expect(trigger).toHaveFocus();
  },
};

// The 18 scopes Phalanx's Gafaelfawr configures: a checklist about 650px tall.
const knownScopes = [
  'admin:jupyterlab',
  'admin:notifications',
  'admin:oidc',
  'admin:token',
  'admin:userinfo',
  'exec:admin',
  'exec:internal-tools',
  'exec:notebook',
  'exec:portal',
  'exec:portal-admin',
  'read:image',
  'read:sasquatch',
  'read:tap',
  'user:token',
  'write:files',
  'write:notifications',
  'write:obsforge',
  'write:sasquatch',
];

// A short laptop screen, where a checklist of every known scope is taller than
// the space above or below a trigger in the middle of the page.
const shortLaptopViewport = {
  options: {
    shortLaptop: {
      name: 'Short laptop (1280×700)',
      styles: { width: '1280px', height: '700px' },
      type: 'desktop',
    },
  },
};

// Asserts that an element shows in full inside the popover's visible area.
const expectInView = (element: HTMLElement, container: HTMLElement) => {
  const elementRect = element.getBoundingClientRect();
  const containerRect = container.getBoundingClientRect();
  expect(elementRect.top).toBeGreaterThanOrEqual(containerRect.top);
  expect(elementRect.bottom).toBeLessThanOrEqual(containerRect.bottom);
};

// Content taller than the space beside the trigger opens no taller than that
// space and scrolls inside the popover, so the mouse wheel, the scrollbar, or
// Tab reaches every control. This story renders on a short laptop screen,
// where a heading, a text box, and a checklist of all 18 known scopes don't
// fit.
export const TallContent: Story = {
  tags: ['!autodocs'],
  parameters: {
    viewport: shortLaptopViewport,
  },
  globals: {
    viewport: { value: 'shortLaptop', isRotated: false },
  },
  render: () => {
    const [selected, setSelected] = useState<string[]>([]);

    const toggle = (scope: string, checked: boolean) => {
      setSelected((current) =>
        checked
          ? [...current, scope].sort()
          : current.filter((item) => item !== scope)
      );
    };

    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          gap: '1rem',
        }}
      >
        <Popover>
          <Popover.Trigger>Scopes</Popover.Trigger>
          <Popover.Content aria-labelledby="tall-scope-filter-heading">
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.75rem',
              }}
            >
              <strong id="tall-scope-filter-heading">
                Tokens holding all of
              </strong>
              <TextInput
                aria-label="Filter scopes"
                placeholder="Filter scopes"
              />
              {knownScopes.map((scope) => (
                <Checkbox
                  key={scope}
                  label={scope}
                  checked={selected.includes(scope)}
                  onCheckedChange={(checked) => toggle(scope, checked === true)}
                />
              ))}
            </div>
          </Popover.Content>
        </Popover>
        <div>
          Selected: {selected.length > 0 ? selected.join(', ') : 'none'}
        </div>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(document.body);
    const trigger = canvas.getByRole('button', { name: 'Scopes' });

    await userEvent.click(trigger);
    const dialog = await waitFor(() =>
      body.getByRole('dialog', { name: 'Tokens holding all of' })
    );
    const lastCheckbox = within(dialog).getByRole('checkbox', {
      name: 'write:sasquatch',
    });

    // The popover stays inside the viewport and scrolls instead of growing
    // past it, with the last checkbox out of view. Measure once Radix has
    // placed the popover and its open animation, which scales it, has ended.
    // Allow a pixel for rounding of the space Radix measures.
    await waitFor(() => {
      expect(dialog.getAnimations()).toHaveLength(0);
      const rect = dialog.getBoundingClientRect();
      expect(rect.top).toBeGreaterThanOrEqual(0);
      expect(rect.bottom).toBeLessThanOrEqual(window.innerHeight + 1);
      expect(dialog.scrollHeight).toBeGreaterThan(dialog.clientHeight);
      expect(lastCheckbox.getBoundingClientRect().bottom).toBeGreaterThan(
        rect.bottom
      );
    });

    // Scrolling to the end of the popover brings the last checkbox into view,
    // where the pointer can tick it.
    dialog.scrollTop = dialog.scrollHeight;
    await waitFor(() => expectInView(lastCheckbox, dialog));
    await userEvent.click(lastCheckbox);
    await waitFor(() =>
      expect(lastCheckbox).toHaveAttribute('aria-checked', 'true')
    );
    expect(trigger).toHaveAttribute('aria-expanded', 'true');

    // Tab from the top reaches a checkbox below the fold and scrolls it into
    // view.
    dialog.scrollTop = 0;
    const firstCheckbox = within(dialog).getByRole('checkbox', {
      name: 'admin:jupyterlab',
    });
    firstCheckbox.focus();
    const checkboxes = within(dialog).getAllByRole('checkbox');
    for (const checkbox of checkboxes.slice(1)) {
      await userEvent.tab();
      expect(checkbox).toHaveFocus();
    }
    expectInView(lastCheckbox, dialog);
  },
};

// The popover under the dark toolbar theme. The surface, its border, and its
// text ride the adaptive `--rsd-component-*` tokens, so they re-map under
// `data-theme="dark"` with no dark-only overrides. Pins the
// `withThemeByDataAttribute` global to `dark` and opens the popover so the
// surface renders.
export const Dark: Story = {
  // Pins the theme global to dark, which in docs mode would flip the shared
  // <html data-theme> for every story on the page; keep it out of autodocs.
  tags: ['!autodocs'],
  globals: {
    theme: 'dark',
  },
  render: () => (
    <Popover>
      <Popover.Trigger>Scopes</Popover.Trigger>
      <Popover.Content aria-label="Scope filter">
        <div
          style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}
        >
          <TextInput aria-label="Filter scopes" placeholder="Filter scopes" />
          {scopeOptions.map((scope) => (
            <Checkbox
              key={scope}
              label={scope}
              size="sm"
              defaultChecked={scope === 'read:tap'}
            />
          ))}
        </div>
      </Popover.Content>
    </Popover>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Scopes' }));

    const dialog = await waitFor(() =>
      within(document.body).getByRole('dialog', { name: 'Scope filter' })
    );

    // The surface uses the dark page background and divider colors rather
    // than a fixed light gray scale (as CodeBlock's dark stories check theirs).
    await waitFor(() => {
      const style = getComputedStyle(dialog);
      expect(style.backgroundColor).toBe('rgb(31, 33, 33)');
      expect(style.borderTopColor).toBe('rgb(49, 53, 54)');
    });
  },
};
