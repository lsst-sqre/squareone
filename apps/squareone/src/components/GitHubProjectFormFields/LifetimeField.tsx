import { Controller, useFormContext } from 'react-hook-form';

import type { GitHubProjectSharedFormValues } from '../../lib/githubProjects/formValues';
import { validateLifetime } from '../../lib/githubProjects/lifetime';
import MaxLifetimeField from '../MaxLifetimeField';

export type LifetimeFieldProps = {
  /** Id of the lifetime select. */
  id: string;
  /**
   * Help text beneath the field; defaults to {@link MaxLifetimeField}'s,
   * which speaks of a project.
   */
  description?: string;
  disabled?: boolean;
};

/**
 * The maximum token lifetime ({@link MaxLifetimeField}), checking the form of
 * a custom amount; Gafaelfawr's limits come back as its 422.
 */
export default function LifetimeField({
  id,
  description,
  disabled = false,
}: LifetimeFieldProps) {
  const {
    control,
    formState: { errors },
  } = useFormContext<GitHubProjectSharedFormValues>();

  return (
    <Controller
      name="max_lifetime"
      control={control}
      rules={{ validate: (value) => validateLifetime(value) ?? true }}
      render={({ field }) => (
        <MaxLifetimeField
          id={id}
          value={field.value}
          onChange={field.onChange}
          onBlur={field.onBlur}
          inputRef={field.ref}
          disabled={disabled}
          description={description}
          error={errors.max_lifetime?.message}
        />
      )}
    />
  );
}
