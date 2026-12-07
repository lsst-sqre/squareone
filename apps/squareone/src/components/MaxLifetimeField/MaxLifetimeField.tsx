import { FormField, Select } from '@lsst-sqre/squared';

import {
  LIFETIME_PRESETS,
  type LifetimeUnit,
  type LifetimeValue,
  toCustomLifetime,
} from '../../lib/githubProjects/lifetime';
import styles from './MaxLifetimeField.module.css';

/** The select value of the Custom choice; presets use their seconds. */
const CUSTOM = 'custom';

const UNITS: readonly LifetimeUnit[] = ['minutes', 'hours'];

const DEFAULT_DESCRIPTION =
  'The longest a token minted for this project can live. Gafaelfawr refuses a lifetime over the limit configured for this environment.';

export type MaxLifetimeFieldProps = {
  /** Id of the lifetime select, which the field's label points at. */
  id: string;
  value: LifetimeValue;
  onChange: (value: LifetimeValue) => void;
  /**
   * Called when the custom amount loses focus, as a form library's field
   * `onBlur` expects (react-hook-form marks the field touched).
   */
  onBlur?: () => void;
  disabled?: boolean;
  /** Error to show on the field, from validation or from Gafaelfawr. */
  error?: string;
  /** Help text beneath the field. */
  description?: string;
  /**
   * Receives the element to focus when the field has an error: the custom
   * amount while Custom is chosen, otherwise the lifetime select. Pass a form
   * library's field ref here.
   */
  inputRef?: (element: HTMLElement | null) => void;
};

/**
 * The maximum lifetime of the tokens a GitHub project (or template) mints.
 *
 * A select of the {@link LIFETIME_PRESETS} (15 minutes to 6 hours) and
 * "Custom", which reveals a number and a minutes or hours unit. Controlled:
 * the value is a {@link LifetimeValue}, with a custom amount kept as typed so
 * the caller validates it (`validateLifetime`) and converts it to seconds
 * (`lifetimeToSeconds`). Switching to Custom seeds the amount from the preset
 * that was chosen, so it starts from a value that already works.
 *
 * Gafaelfawr's cap on the lifetime is configured per environment and cannot
 * be discovered, so an over-cap value is refused by Gafaelfawr, and the caller
 * shows its message on this field through `error`.
 */
export default function MaxLifetimeField({
  id,
  value,
  onChange,
  onBlur,
  disabled = false,
  error,
  description = DEFAULT_DESCRIPTION,
  inputRef,
}: MaxLifetimeFieldProps) {
  const isCustom = value.type === 'custom';
  const selectValue = isCustom ? CUSTOM : String(value.seconds);
  const selectLabel = isCustom
    ? 'Custom'
    : (LIFETIME_PRESETS.find((preset) => preset.seconds === value.seconds)
        ?.label ?? 'Custom');

  const handleSelect = (choice: string) => {
    if (choice === CUSTOM) {
      if (!isCustom) {
        onChange(toCustomLifetime(value.seconds));
      }
      return;
    }
    onChange({ type: 'preset', seconds: Number(choice) });
  };

  return (
    <FormField error={error} description={description}>
      <FormField.Label htmlFor={id}>Maximum lifetime</FormField.Label>
      <div className={styles.controls}>
        <FormField.Select
          id={id}
          ref={isCustom ? undefined : inputRef}
          value={selectValue}
          onValueChange={handleSelect}
          disabled={disabled}
          // The select names itself, with its choice, because the squared
          // Select otherwise announces only the raw value.
          aria-label={`Maximum lifetime: ${selectLabel}`}
        >
          {LIFETIME_PRESETS.map((preset) => (
            <Select.Item key={preset.seconds} value={String(preset.seconds)}>
              {preset.label}
            </Select.Item>
          ))}
          <Select.Item value={CUSTOM}>Custom</Select.Item>
        </FormField.Select>

        {value.type === 'custom' && (
          <>
            <FormField.TextInput
              ref={inputRef}
              className={styles.amount}
              aria-label="Custom maximum lifetime"
              inputMode="decimal"
              autoComplete="off"
              value={value.amount}
              onChange={(event) =>
                onChange({ ...value, amount: event.target.value })
              }
              onBlur={onBlur}
              disabled={disabled}
            />
            <Select
              value={value.unit}
              onValueChange={(unit) =>
                onChange({ ...value, unit: unit as LifetimeUnit })
              }
              disabled={disabled}
              aria-label={`Lifetime unit: ${value.unit}`}
            >
              {UNITS.map((unit) => (
                <Select.Item key={unit} value={unit}>
                  {unit}
                </Select.Item>
              ))}
            </Select>
          </>
        )}
      </div>
    </FormField>
  );
}
