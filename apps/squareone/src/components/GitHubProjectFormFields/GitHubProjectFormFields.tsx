import { FormField } from '@lsst-sqre/squared';
import { useEffect, useState } from 'react';
import {
  Controller,
  type FieldPath,
  type FieldValues,
  type UseFormSetFocus,
  useFormContext,
} from 'react-hook-form';

import type {
  GitHubProjectScopeOption,
  GitHubProjectSharedFormValues,
} from '../../lib/githubProjects/formValues';
import { validateLifetime } from '../../lib/githubProjects/lifetime';
import {
  validateGitRef,
  validateWorkflow,
} from '../../lib/githubProjects/validation';
import {
  validateGroupsField,
  validateIdField,
} from '../../lib/tokens/serviceTokenMetadata';
import MaxLifetimeField from '../MaxLifetimeField';
import { ScopeSelector } from '../TokenForm';
import styles from './GitHubProjectFormFields.module.css';

/*
 * The fields the GitHub project and template forms share, with the same
 * controls and rules: a template fixes them for every project provisioned from
 * it. Each group reads the form it sits in through react-hook-form's
 * `useFormContext`, so it must render inside a `FormProvider` whose values
 * include {@link GitHubProjectSharedFormValues}. Ids are `<idPrefix>-<field>`.
 */

/** The fields inside the collapsible token identity section. */
export const IDENTITY_FIELDS = ['uid', 'gid', 'groups'] as const;

/** Adapt a `string | null` validator to react-hook-form's `true | string`. */
function rule(validator: (value: string) => string | null) {
  return (value: string) => validator(value) ?? true;
}

/**
 * Focus a field of the form as soon as the form is enabled.
 *
 * The forms disable every input while a request is in flight, and a failure
 * comes back before React has rendered them enabled again, so focusing the
 * field Gafaelfawr's error names right away (react-hook-form's `shouldFocus`)
 * would focus a disabled input, which does nothing, and leave focus on the
 * page. This waits for the render that enables the form, and for anything
 * else rendered with it, such as an identity section opened to show the
 * field.
 *
 * @param setFocus - The form's `setFocus`
 * @param disabled - Whether the form's inputs are disabled now
 * @returns A function that asks for a field to be focused
 */
export function useFocusWhenEnabled<T extends FieldValues>(
  setFocus: UseFormSetFocus<T>,
  disabled: boolean
): (field: FieldPath<T>) => void {
  const [pending, setPending] = useState<FieldPath<T> | null>(null);

  useEffect(() => {
    if (pending !== null && !disabled) {
      setFocus(pending);
      setPending(null);
    }
  }, [pending, disabled, setFocus]);

  return setPending;
}

export type ConstraintFieldsProps = {
  /** Prefix of the inputs' ids. */
  idPrefix: string;
  /** Text beneath the legend, saying what the constraints apply to. */
  hint: string;
  /** Help text of the workflow field. */
  workflowDescription: string;
  disabled?: boolean;
};

/**
 * The workflow, environment and ref constraints, under one legend. Each is
 * optional: a blank constraint matches any value.
 */
export function ConstraintFields({
  idPrefix,
  hint,
  workflowDescription,
  disabled = false,
}: ConstraintFieldsProps) {
  const {
    register,
    formState: { errors },
  } = useFormContext<GitHubProjectSharedFormValues>();

  return (
    <fieldset className={styles.group}>
      <legend className={styles.groupLegend}>Constraints</legend>
      <p className={styles.hint}>{hint}</p>

      <FormField
        error={errors.workflow?.message}
        description={workflowDescription}
      >
        <FormField.Label htmlFor={`${idPrefix}-workflow`}>
          Workflow
        </FormField.Label>
        <FormField.TextInput
          id={`${idPrefix}-workflow`}
          placeholder=".github/workflows/ci.yaml"
          disabled={disabled}
          autoComplete="off"
          spellCheck={false}
          fullWidth
          {...register('workflow', { validate: rule(validateWorkflow) })}
        />
      </FormField>

      <FormField
        error={errors.environment?.message}
        description="The GitHub Actions environment the job must run in."
      >
        <FormField.Label htmlFor={`${idPrefix}-environment`}>
          Environment
        </FormField.Label>
        <FormField.TextInput
          id={`${idPrefix}-environment`}
          placeholder="production"
          disabled={disabled}
          autoComplete="off"
          spellCheck={false}
          fullWidth
          {...register('environment')}
        />
      </FormField>

      <FormField
        error={errors.ref?.message}
        description="An exact Git ref such as refs/heads/main, or a prefix ending in / such as refs/tags/."
      >
        <FormField.Label htmlFor={`${idPrefix}-ref`}>Ref</FormField.Label>
        <FormField.TextInput
          id={`${idPrefix}-ref`}
          placeholder="refs/heads/main"
          disabled={disabled}
          autoComplete="off"
          spellCheck={false}
          fullWidth
          {...register('ref', { validate: rule(validateGitRef) })}
        />
      </FormField>
    </fieldset>
  );
}

export type ScopesFieldProps = {
  /** The scopes on offer, possibly none. */
  availableScopes: GitHubProjectScopeOption[];
  /** Help text beneath the legend. */
  description: string;
  disabled?: boolean;
};

/** The scope checkboxes. Leaving every scope unchecked is allowed. */
export function ScopesField({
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
export function LifetimeField({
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

export type IdentityFieldsProps = {
  /** Prefix of the inputs' ids. */
  idPrefix: string;
  /** Text at the top of the section, saying what the identity applies to. */
  hint: string;
  /**
   * Whether the section is expanded. The form controls it, so it can open
   * the section to show an error on one of its {@link IDENTITY_FIELDS}.
   */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  disabled?: boolean;
};

/**
 * The optional UID, GID and groups stored with every minted token, in a
 * collapsible "Token identity" section, as on the service-token form.
 */
export function IdentityFields({
  idPrefix,
  hint,
  open,
  onOpenChange,
  disabled = false,
}: IdentityFieldsProps) {
  const {
    register,
    formState: { errors },
  } = useFormContext<GitHubProjectSharedFormValues>();

  return (
    <details
      className={styles.identity}
      open={open}
      onToggle={(event) => onOpenChange(event.currentTarget.open)}
    >
      <summary className={styles.identitySummary}>Token identity</summary>
      <div className={styles.identityContent}>
        <p className={styles.hint}>{hint}</p>

        <FormField error={errors.uid?.message}>
          <FormField.Label htmlFor={`${idPrefix}-uid`}>UID</FormField.Label>
          <FormField.TextInput
            id={`${idPrefix}-uid`}
            inputMode="numeric"
            placeholder="e.g. 90000"
            disabled={disabled}
            autoComplete="off"
            fullWidth
            {...register('uid', {
              validate: (value) => validateIdField(value, 'UID') ?? true,
            })}
          />
        </FormField>

        <FormField error={errors.gid?.message}>
          <FormField.Label htmlFor={`${idPrefix}-gid`}>GID</FormField.Label>
          <FormField.TextInput
            id={`${idPrefix}-gid`}
            inputMode="numeric"
            placeholder="e.g. 90001"
            disabled={disabled}
            autoComplete="off"
            fullWidth
            {...register('gid', {
              validate: (value) => validateIdField(value, 'GID') ?? true,
            })}
          />
        </FormField>

        <FormField
          error={errors.groups?.message}
          description='One group per line as "name:id" (e.g. g_developers:1001).'
        >
          <FormField.Label htmlFor={`${idPrefix}-groups`}>
            Groups
          </FormField.Label>
          <FormField.TextArea
            id={`${idPrefix}-groups`}
            rows={3}
            placeholder={'g_developers:1001\ng_ops:1002'}
            disabled={disabled}
            fullWidth
            {...register('groups', { validate: rule(validateGroupsField) })}
          />
        </FormField>
      </div>
    </details>
  );
}
