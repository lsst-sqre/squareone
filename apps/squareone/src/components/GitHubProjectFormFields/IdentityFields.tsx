import { FormField } from '@lsst-sqre/squared';
import { useFormContext } from 'react-hook-form';

import type { GitHubProjectSharedFormValues } from '../../lib/githubProjects/formValues';
import {
  validateGroupsField,
  validateIdField,
} from '../../lib/tokens/serviceTokenMetadata';
import styles from './GitHubProjectFormFields.module.css';
import { rule } from './rule';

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
export default function IdentityFields({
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
