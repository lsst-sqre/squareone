import { fireEvent, render, screen } from '@testing-library/react';
import { Home } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';
import Button from './Button';

describe('Button', () => {
  describe('Basic rendering', () => {
    it('renders button with text', () => {
      render(<Button>Click me</Button>);
      expect(
        screen.getByRole('button', { name: /click me/i })
      ).toBeInTheDocument();
    });

    it('renders as a link when as="a" is provided', () => {
      render(
        <Button as="a" href="https://example.com">
          Link Button
        </Button>
      );
      const link = screen.getByRole('link', { name: /link button/i });
      expect(link).toBeInTheDocument();
      expect(link).toHaveAttribute('href', 'https://example.com');
    });
  });

  describe('Variant prop', () => {
    it('applies primary variant correctly', () => {
      const { container } = render(<Button variant="primary">Primary</Button>);
      const button = container.querySelector('button');
      expect(button).toHaveClass('solid', 'primary');
    });

    it('applies secondary variant correctly', () => {
      const { container } = render(
        <Button variant="secondary">Secondary</Button>
      );
      const button = container.querySelector('button');
      expect(button).toHaveClass('outline', 'secondary');
    });

    it('applies danger variant correctly', () => {
      const { container } = render(<Button variant="danger">Danger</Button>);
      const button = container.querySelector('button');
      expect(button).toHaveClass('solid', 'danger');
    });
  });

  describe('Appearance and tone props', () => {
    it('applies appearance and tone classes', () => {
      const { container } = render(
        <Button appearance="outline" tone="tertiary">
          Outline Tertiary
        </Button>
      );
      const button = container.querySelector('button');
      expect(button).toHaveClass('outline', 'tertiary');
    });

    it('appearance and tone override variant prop', () => {
      const { container } = render(
        <Button appearance="text" tone="danger">
          Override
        </Button>
      );
      const button = container.querySelector('button');
      expect(button).toHaveClass('text', 'danger');
      expect(button).not.toHaveClass('solid', 'primary');
    });
  });

  describe('Size variations', () => {
    it('applies small size class', () => {
      const { container } = render(<Button size="sm">Small</Button>);
      expect(container.querySelector('button')).toHaveClass('sm');
    });

    it('applies medium size class by default', () => {
      const { container } = render(<Button>Medium</Button>);
      expect(container.querySelector('button')).toHaveClass('md');
    });

    it('applies large size class', () => {
      const { container } = render(<Button size="lg">Large</Button>);
      expect(container.querySelector('button')).toHaveClass('lg');
    });
  });

  describe('Block prop', () => {
    it('applies block class when block is true', () => {
      const { container } = render(<Button block>Block Button</Button>);
      expect(container.querySelector('button')).toHaveClass('block');
    });

    it('does not apply block class when block is false', () => {
      const { container } = render(
        <Button block={false}>Normal Button</Button>
      );
      expect(container.querySelector('button')).not.toHaveClass('block');
    });
  });

  describe('Icons', () => {
    it('renders leading icon', () => {
      render(<Button leadingIcon={Home}>Home</Button>);
      const icon = document.querySelector('.leadingIcon svg');
      expect(icon).toBeInTheDocument();
    });

    it('renders trailing icon', () => {
      render(<Button trailingIcon={Home}>Home</Button>);
      const icon = document.querySelector('.trailingIcon svg');
      expect(icon).toBeInTheDocument();
    });

    it('renders both leading and trailing icons', () => {
      render(
        <Button leadingIcon={Home} trailingIcon={Home}>
          Both Icons
        </Button>
      );
      const leadingIcon = document.querySelector('.leadingIcon');
      const trailingIcon = document.querySelector('.trailingIcon');
      expect(leadingIcon).toBeInTheDocument();
      expect(trailingIcon).toBeInTheDocument();
    });
  });

  describe('States', () => {
    it('disables button when disabled prop is true', () => {
      render(<Button disabled>Disabled</Button>);
      expect(screen.getByRole('button')).toBeDisabled();
    });

    it('shows loading state and disables button', () => {
      const { container } = render(<Button loading>Loading</Button>);
      const button = screen.getByRole('button');
      expect(button).toBeDisabled();
      expect(button).toHaveAttribute('aria-busy', 'true');
      expect(container.querySelector('.spinner')).toBeInTheDocument();
    });

    it('keeps the loading spinner out of the accessibility tree', () => {
      // The spinner is decorative; `aria-busy` on the control is what reports
      // the pending state. A live region here would be a second one competing
      // with whatever region the page already uses to announce the outcome of
      // the same action — and it mounts already holding its message, which
      // assistive tech announces unreliably in any case.
      const { container } = render(<Button loading>Save</Button>);

      expect(screen.queryByRole('status')).not.toBeInTheDocument();
      expect(container.querySelector('.spinner')).toHaveAttribute(
        'aria-hidden',
        'true'
      );
    });

    it('keeps the accessible name stable across the loading transition', () => {
      const { rerender } = render(<Button>Save</Button>);
      expect(screen.getByRole('button')).toHaveAccessibleName('Save');

      // A labelled spinner would fold "Loading" into the button's name, so the
      // control an assistive-tech user activated appears to rename itself mid
      // action.
      rerender(<Button loading>Save</Button>);
      expect(screen.getByRole('button')).toHaveAccessibleName('Save');
    });

    it('applies loading class when loading', () => {
      const { container } = render(<Button loading>Loading</Button>);
      expect(container.querySelector('button')).toHaveClass('loading');
    });

    it('hides icons when loading', () => {
      render(
        <Button loading leadingIcon={Home} trailingIcon={Home}>
          Loading
        </Button>
      );
      expect(document.querySelector('.leadingIcon')).not.toBeInTheDocument();
      expect(document.querySelector('.trailingIcon')).not.toBeInTheDocument();
    });
  });

  describe('focusableWhenLoading', () => {
    it('stays focusable while loading, marked aria-disabled and busy', () => {
      const { container } = render(
        <Button loading focusableWhenLoading>
          Load more
        </Button>
      );
      const button = screen.getByRole('button');

      // Not natively disabled, which would drop keyboard focus from it.
      expect(button).toBeEnabled();
      expect(button).toHaveAttribute('aria-disabled', 'true');
      expect(button).toHaveAttribute('aria-busy', 'true');
      expect(container.querySelector('.spinner')).toBeInTheDocument();
      // It looks as a natively disabled loading button does.
      expect(button).toHaveClass('loading');
      expect(button).toHaveClass('disabled');

      button.focus();
      expect(button).toHaveFocus();
    });

    it('ignores activation while loading, including form submission', () => {
      const handleClick = vi.fn();
      const handleSubmit = vi.fn((event: { preventDefault: () => void }) =>
        event.preventDefault()
      );
      render(
        <form onSubmit={handleSubmit}>
          <Button
            type="submit"
            loading
            focusableWhenLoading
            onClick={handleClick}
          >
            Save
          </Button>
        </form>
      );

      fireEvent.click(screen.getByRole('button'));

      expect(handleClick).not.toHaveBeenCalled();
      expect(handleSubmit).not.toHaveBeenCalled();
    });

    it('is an ordinary button when not loading', () => {
      const handleClick = vi.fn();
      render(
        <Button focusableWhenLoading onClick={handleClick}>
          Load more
        </Button>
      );
      const button = screen.getByRole('button');

      expect(button).not.toHaveAttribute('aria-disabled');
      expect(button).not.toHaveClass('disabled');
      fireEvent.click(button);
      expect(handleClick).toHaveBeenCalledTimes(1);
    });

    it('is still natively disabled when disabled is set', () => {
      render(
        <Button loading focusableWhenLoading disabled>
          Load more
        </Button>
      );

      expect(screen.getByRole('button')).toBeDisabled();
    });
  });

  describe('Event handlers', () => {
    it('calls onClick handler when clicked', () => {
      const handleClick = vi.fn();
      render(<Button onClick={handleClick}>Click me</Button>);
      fireEvent.click(screen.getByRole('button'));
      expect(handleClick).toHaveBeenCalledTimes(1);
    });

    it('does not call onClick when disabled', () => {
      const handleClick = vi.fn();
      render(
        <Button disabled onClick={handleClick}>
          Disabled
        </Button>
      );
      fireEvent.click(screen.getByRole('button'));
      expect(handleClick).not.toHaveBeenCalled();
    });

    it('does not call onClick when loading', () => {
      const handleClick = vi.fn();
      render(
        <Button loading onClick={handleClick}>
          Loading
        </Button>
      );
      fireEvent.click(screen.getByRole('button'));
      expect(handleClick).not.toHaveBeenCalled();
    });
  });

  describe('Custom className', () => {
    it('applies custom className along with component classes', () => {
      const { container } = render(
        <Button className="custom-class">Custom</Button>
      );
      const button = container.querySelector('button');
      expect(button).toHaveClass('custom-class');
      expect(button).toHaveClass('button'); // Still has base class
    });
  });

  describe('Forwarded ref', () => {
    it('forwards ref to button element', () => {
      const ref = vi.fn();
      render(<Button ref={ref}>Button</Button>);
      expect(ref).toHaveBeenCalled();
      expect(ref.mock.calls[0][0]).toBeInstanceOf(HTMLButtonElement);
    });
  });

  describe('Accessibility', () => {
    it('has proper ARIA attributes when loading', () => {
      render(<Button loading>Loading Button</Button>);
      const button = screen.getByRole('button');
      expect(button).toHaveAttribute('aria-busy', 'true');
    });

    it('preserves aria-label when provided', () => {
      render(<Button aria-label="Custom label">Button</Button>);
      expect(screen.getByLabelText('Custom label')).toBeInTheDocument();
    });
  });
});
