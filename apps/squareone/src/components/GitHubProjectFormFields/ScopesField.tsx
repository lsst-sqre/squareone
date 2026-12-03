import { FormField } from '@lsst-sqre/squared';
import { Controller, useFormContext } from 'react-hook-form';

import type {
  GitHubProjectScopeOption,
  GitHubProjectSharedFormValues,
} from '../../lib/githubProjects/formValues';
import { ScopeSelector } from '../TokenForm';

export type ScopesFieldProps = {
  /** The scopes on offer, possibly none. */
  availableScopes: GitHubProjectScopeOption[];
  /** Help text beneath the legend. */
  description: string;
  disabled?: boolean;
};

/** The scope checkboxes. Leaving every scope unchecked is allowed. */
export default function ScopesField({
  availableScopes,
  description,
  disabled = false,
}: ScopesFieldProps) {
  const {
    control,
    formState: { errors },
  } = useFormContext<GitHubProjectSharedFormValues>();

  return (
    <FormField error={errors.scopes?.message}>
      <Controller
        name="scopes"
        control={control}
        render={({ field }) => (
          <ScopeSelector
            legend="Scopes"
            description={description}
            required={false}
            scopes={availableScopes}
            selectedScopes={field.value}
            onChange={field.onChange}
            disabled={disabled}
            name="scopes"
          />
        )}
      />
    </FormField>
  );
}
