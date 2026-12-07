import type { LucideIcon } from 'lucide-react';
import type React from 'react';
import { forwardRef } from 'react';
import styles from './Button.module.css';

export type ButtonAppearance = 'solid' | 'outline' | 'text';
export type ButtonTone = 'primary' | 'secondary' | 'tertiary' | 'danger';
export type ButtonVariant = 'primary' | 'secondary' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

type PolymorphicButtonProps<T extends React.ElementType = 'button'> = {
  as?: T;
  appearance?: ButtonAppearance;
  tone?: ButtonTone;
  variant?: ButtonVariant;
  block?: boolean;
  leadingIcon?: LucideIcon;
  trailingIcon?: LucideIcon;
  size?: ButtonSize;
  loading?: boolean;
  /**
   * Keep the button focusable while `loading`, for a control that stays where
   * it is while its action runs (a "Load more" button, say). By default a
   * loading button is natively `disabled`, which drops keyboard focus from it.
   * With this opt-in it is instead marked `aria-disabled` (and `aria-busy`),
   * looks the same, and ignores activation until `loading` clears. Native
   * `disabled` still applies when `disabled` is set.
   */
  focusableWhenLoading?: boolean;
  children: React.ReactNode;
} & React.ComponentPropsWithoutRef<T>;

export type ButtonProps<T extends React.ElementType = 'button'> =
  PolymorphicButtonProps<T>;

function preventActivation(event: React.MouseEvent) {
  event.preventDefault();
}

const Button = forwardRef<any, ButtonProps<any>>(
  (
    {
      as: Component = 'button',
      appearance,
      tone,
      variant,
      block = false,
      leadingIcon,
      trailingIcon,
      size = 'md',
      loading = false,
      focusableWhenLoading = false,
      disabled = false,
      children,
      className,
      onClick,
      ...props
    },
    ref
  ) => {
    // A loading button that keeps its focus: unusable, but not natively
    // disabled.
    const inert = loading && focusableWhenLoading && !disabled;

    // Resolve appearance and tone from variant if provided
    let finalAppearance = appearance;
    let finalTone = tone;

    if (variant && !appearance && !tone) {
      switch (variant) {
        case 'primary':
          finalAppearance = 'solid';
          finalTone = 'primary';
          break;
        case 'secondary':
          finalAppearance = 'outline';
          finalTone = 'secondary';
          break;
        case 'danger':
          finalAppearance = 'solid';
          finalTone = 'danger';
          break;
      }
    }

    // Default values if not specified
    finalAppearance = finalAppearance || 'solid';
    finalTone = finalTone || 'primary';

    const classNames = [
      styles.button,
      styles[finalAppearance],
      styles[finalTone],
      styles[size],
      block && styles.block,
      loading && styles.loading,
      (disabled || inert) && styles.disabled,
      className,
    ]
      .filter(Boolean)
      .join(' ');

    // Render icon helper
    const renderIcon = (
      icon: LucideIcon | undefined,
      position: 'leading' | 'trailing'
    ) => {
      if (!icon) return null;

      const iconClass =
        position === 'leading' ? styles.leadingIcon : styles.trailingIcon;

      const Icon = icon;
      return (
        <span className={iconClass}>
          <Icon size={size === 'sm' ? 14 : size === 'lg' ? 20 : 16} />
        </span>
      );
    };

    const buttonContent = (
      <>
        {/*
          The spinner is decorative: `aria-busy` on the control (below) is what
          reports the pending state to assistive tech. It deliberately carries
          no `role="status"` / label, for two reasons. A live region that mounts
          already holding its message is announced unreliably, so it never was a
          dependable announcement; and a button is usually sitting beside the
          region that reports the *outcome* of the same action, where a second
          polite region means one action produces two competing announcements —
          and any `getByRole('status')` covering that state resolves to two
          elements and throws. A consumer that needs the pending state spoken
          should own that message in its own live region, where it can also say
          what is pending rather than just "Loading".
        */}
        {loading && (
          <span className={styles.spinner} aria-hidden="true">
            <svg
              className={styles.spinnerSvg}
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <circle
                className={styles.spinnerCircle}
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="3"
              />
            </svg>
          </span>
        )}
        {!loading && renderIcon(leadingIcon, 'leading')}
        <span className={styles.label}>{children}</span>
        {!loading && renderIcon(trailingIcon, 'trailing')}
      </>
    );

    return (
      <Component
        ref={ref}
        className={classNames}
        disabled={disabled || (loading && !inert)}
        aria-busy={loading}
        {...props}
        aria-disabled={inert || props['aria-disabled']}
        // An inert button still receives clicks (and Enter / Space), so drop
        // them, and the form submission or navigation they would trigger.
        onClick={inert ? preventActivation : onClick}
      >
        {buttonContent}
      </Component>
    );
  }
);

Button.displayName = 'Button';

export default Button;
