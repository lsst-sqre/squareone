import { FormField } from '@lsst-sqre/squared';
import { useFormContext } from 'react-hook-form';

import type { GitHubProjectSharedFormValues } from '../../lib/githubProjects/formValues';
import {
  validateGitRef,
  validateWorkflow,
} from '../../lib/githubProjects/validation';
import styles from './GitHubProjectFormFields.module.css';
import { rule } from './rule';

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
export default function ConstraintFields({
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
