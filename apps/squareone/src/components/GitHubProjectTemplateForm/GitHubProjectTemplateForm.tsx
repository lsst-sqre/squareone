import { Button, FormField, Note } from '@lsst-sqre/squared';
import { useState } from 'react';
import { type FieldErrors, FormProvider, useForm } from 'react-hook-form';

import { GitHubProjectFailureError } from '../../lib/githubProjects/errors';
import type { GitHubProjectScopeOption } from '../../lib/githubProjects/formValues';
import {
  EMPTY_GITHUB_PROJECT_TEMPLATE_FORM_VALUES,
  type GitHubProjectTemplateFormField,
  type GitHubProjectTemplateFormValues,
} from '../../lib/githubProjects/templateFormValues';
import {
  validateTemplateName,
  validateTemplateOwners,
} from '../../lib/githubProjects/validation';
import {
  ConstraintFields,
  IDENTITY_FIELDS,
  IdentityFields,
  LifetimeField,
  ScopesField,
  useFocusWhenEnabled,
} from '../GitHubProjectFormFields';
import styles from './GitHubProjectTemplateForm.module.css';

/** Prefix of the form's input ids. */
const ID_PREFIX = 'github-project-template';

/**
 * Whether {@link GitHubProjectTemplateForm} creates a template or edits one
 * that exists. The fields and their rules are the same, except that an
 * existing template's name cannot change; the mode also decides the wording
 * of the submit button and of a failed submit.
 */
export type GitHubProjectTemplateFormMode = 'create' | 'edit';

/** Wording that differs between creating and editing a template. */
const MODE_COPY: Record<
  GitHubProjectTemplateFormMode,
  { submitLabel: string; failureLead: string; nameHelp: string }
> = {
  create: {
    submitLabel: 'Create template',
    failureLead: 'Failed to create the template.',
    nameHelp:
      'A lowercase identifier, such as technote, that provisioners use to name the template and that is part of its address here. It cannot be changed later.',
  },
  edit: {
    submitLabel: 'Save changes',
    failureLead: 'Failed to save the template.',
    nameHelp:
      'The identifier provisioners use to name the template, and part of its address here. It cannot be changed.',
  },
};

export type GitHubProjectTemplateFormProps = {
  /** Create a new template or edit an existing one. Defaults to `'create'`. */
  mode?: GitHubProjectTemplateFormMode;
  /**
   * The scopes a template may give its projects, already narrowed to those
   * Gafaelfawr allows (`githubProjectScopeOptions`). May be empty.
   */
  availableScopes: GitHubProjectScopeOption[];
  /**
   * Seed values for the fields; omitted fields start blank, with no scopes
   * and a one-hour lifetime. The create page seeds them from the URL; the
   * detail page seeds every field from the template. The form reads them
   * once, when it mounts.
   */
  defaultValues?: Partial<GitHubProjectTemplateFormValues>;
  /**
   * Called with the form's values once every field is valid. A rejected
   * promise is shown inline with the admin's input intact: a
   * {@link GitHubProjectFailureError} naming a field goes on that field, any
   * other failure above the form, with a "Try again" button when the error
   * says a retry can help.
   */
  onSubmit: (values: GitHubProjectTemplateFormValues) => Promise<void>;
  /** Called by the Cancel button; when omitted no Cancel button is shown. */
  onCancel?: () => void;
  /** Whether a submission is in flight. */
  isSubmitting?: boolean;
  /**
   * Disable every field and the submit button, as when the admin lacks the
   * scope Gafaelfawr's GitHub projects API requires.
   */
  disabled?: boolean;
};

/** A failure shown above the form, because it names no field of the form. */
type FormFailure = { message: string; retryable: boolean };

function isFormField(field: string): field is GitHubProjectTemplateFormField {
  return Object.hasOwn(EMPTY_GITHUB_PROJECT_TEMPLATE_FORM_VALUES, field);
}

function isIdentityField(field: string): boolean {
  return (IDENTITY_FIELDS as readonly string[]).includes(field);
}

/** Adapt a `string | null` validator to react-hook-form's `true | string`. */
function rule(validator: (value: string) => string | null) {
  return (value: string) => validator(value) ?? true;
}

/**
 * Form for creating a GitHub project template, the pre-approved shape that a
 * provisioner such as Templatebot registers GitHub projects from, or editing
 * one.
 *
 * Presentational: it holds the field state, checks the fields against
 * Gafaelfawr's input rules before anything is sent, and leaves the request to
 * `onSubmit`. The name (a lowercase slug, which becomes part of the
 * template's URL) and at least one owner (GitHub organizations or users, one
 * per line) are required. The repository pattern is a regular expression that
 * Gafaelfawr checks, so a broken one comes back as its 422 on the field. The
 * workflow, environment, ref, scopes, lifetime and identity fields are the
 * project form's, with the same rules ({@link ConstraintFields} and the rest),
 * since a template fixes them for every project provisioned from it.
 *
 * In `edit` mode the name is shown read-only, since a template's name never
 * changes; turning the values into a request (a create body, or a PATCH of
 * the changed fields) is the container's job.
 *
 * A failed submit keeps the admin's input. Gafaelfawr's message goes on the
 * field its error names (a name in use on the name, an owner GitHub does not
 * know on the owners, a lifetime over the cap on the lifetime), or above the
 * form, with a retry when one can help.
 */
export default function GitHubProjectTemplateForm({
  mode = 'create',
  availableScopes,
  defaultValues,
  onSubmit,
  onCancel,
  isSubmitting = false,
  disabled = false,
}: GitHubProjectTemplateFormProps) {
  const isDisabled = isSubmitting || disabled;
  const copy = MODE_COPY[mode];

  const [failure, setFailure] = useState<FormFailure | null>(null);
  const [identityOpen, setIdentityOpen] = useState(() =>
    IDENTITY_FIELDS.some((field) => Boolean(defaultValues?.[field]))
  );

  const methods = useForm<GitHubProjectTemplateFormValues>({
    // Checked on submit, never on blur: a press on the submit button blurs the
    // field, and an error shown then would move the button out from under the
    // pointer before the release, so the click would miss it. Once a submit
    // has shown errors, each one updates as its field changes.
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: {
      ...EMPTY_GITHUB_PROJECT_TEMPLATE_FORM_VALUES,
      ...defaultValues,
    },
  });
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors },
  } = methods;
  const focusWhenEnabled = useFocusWhenEnabled(setFocus, isDisabled);

  const submit = async (values: GitHubProjectTemplateFormValues) => {
    setFailure(null);
    try {
      await onSubmit(values);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'The request failed.';
      const field =
        error instanceof GitHubProjectFailureError ? error.field : null;
      if (field && isFormField(field)) {
        if (isIdentityField(field)) {
          setIdentityOpen(true);
        }
        setError(field, { type: 'server', message });
        focusWhenEnabled(field);
      } else {
        setFailure({
          message,
          retryable:
            error instanceof GitHubProjectFailureError && error.retryable,
        });
      }
    }
  };

  // A field error inside the collapsed identity section would be invisible,
  // so reveal the section whenever one of its fields is invalid.
  const handleInvalid = (
    fieldErrors: FieldErrors<GitHubProjectTemplateFormValues>
  ) => {
    if (IDENTITY_FIELDS.some((field) => fieldErrors[field])) {
      setIdentityOpen(true);
    }
  };

  const submitForm = handleSubmit(submit, handleInvalid);

  return (
    <FormProvider {...methods}>
      <form className={styles.form} onSubmit={submitForm} noValidate>
        {failure && (
          <Note type="warning">
            <p>
              <strong>{copy.failureLead}</strong> {failure.message}
            </p>
            {failure.retryable && (
              <Button
                type="button"
                appearance="outline"
                tone="secondary"
                size="sm"
                onClick={() => submitForm()}
                disabled={isDisabled}
              >
                Try again
              </Button>
            )}
          </Note>
        )}

        <div className={styles.formContent}>
          <FormField
            error={errors.name?.message}
            description={copy.nameHelp}
            required={mode === 'create'}
          >
            <FormField.Label htmlFor={`${ID_PREFIX}-name`}>
              Name
            </FormField.Label>
            <FormField.TextInput
              id={`${ID_PREFIX}-name`}
              placeholder="technote"
              // An existing template's name is its key, so it is shown but
              // cannot be changed, and is not checked: it is as stored.
              readOnly={mode === 'edit'}
              disabled={isDisabled}
              autoComplete="off"
              spellCheck={false}
              fullWidth
              {...register(
                'name',
                mode === 'create'
                  ? { validate: rule(validateTemplateName) }
                  : undefined
              )}
            />
          </FormField>

          <FormField description="Free text for administrators about what the template is for.">
            <FormField.Label htmlFor={`${ID_PREFIX}-description`}>
              Description
            </FormField.Label>
            <FormField.TextArea
              id={`${ID_PREFIX}-description`}
              rows={2}
              disabled={isDisabled}
              fullWidth
              {...register('description')}
            />
          </FormField>

          <FormField
            error={errors.owners?.message}
            description="The GitHub organizations or users whose repositories may be provisioned from this template, one per line. Gafaelfawr looks each up on GitHub and keeps its id, so a renamed or reused account is not trusted."
            required
          >
            <FormField.Label htmlFor={`${ID_PREFIX}-owners`}>
              Owners
            </FormField.Label>
            <FormField.TextArea
              id={`${ID_PREFIX}-owners`}
              rows={3}
              placeholder={'lsst-sqre\nlsst-dm'}
              disabled={isDisabled}
              autoComplete="off"
              spellCheck={false}
              fullWidth
              {...register('owners', {
                validate: rule(validateTemplateOwners),
              })}
            />
          </FormField>

          <FormField
            error={errors.repository_pattern?.message}
            description="A regular expression that the name of a repository, without its owner, must match in full, ignoring case. Leave blank to allow any name."
          >
            <FormField.Label htmlFor={`${ID_PREFIX}-repository-pattern`}>
              Repository pattern
            </FormField.Label>
            <FormField.TextInput
              id={`${ID_PREFIX}-repository-pattern`}
              placeholder="^[a-z]+-[0-9]{3,}$"
              disabled={isDisabled}
              autoComplete="off"
              spellCheck={false}
              fullWidth
              {...register('repository_pattern')}
            />
          </FormField>

          <ConstraintFields
            idPrefix={ID_PREFIX}
            hint="Every project provisioned from this template gets these constraints, and a workflow run can exchange its ID token only if it meets every one that is set. Leave a constraint blank to match any value."
            workflowDescription="A workflow in the provisioned repository, .github/workflows/<file>, or a reusable workflow in another, <owner>/<repo>/.github/workflows/<file>."
            disabled={isDisabled}
          />

          <ScopesField
            availableScopes={availableScopes}
            description="The most a token minted for a project provisioned from this template can carry. Leave every scope unchecked for tokens without scopes."
            disabled={isDisabled}
          />

          <LifetimeField
            id={`${ID_PREFIX}-max-lifetime`}
            description="The longest a token minted for a project provisioned from this template can live. Gafaelfawr refuses a lifetime over the limit configured for this environment."
            disabled={isDisabled}
          />

          <IdentityFields
            idPrefix={ID_PREFIX}
            hint="Optional identity stored with every token minted for a project provisioned from this template. Leave a field blank to store none."
            open={identityOpen}
            onOpenChange={setIdentityOpen}
            disabled={isDisabled}
          />
        </div>

        <div className={styles.actions}>
          <Button type="submit" loading={isSubmitting} disabled={isDisabled}>
            {copy.submitLabel}
          </Button>
          {onCancel && (
            <Button
              type="button"
              onClick={onCancel}
              disabled={isSubmitting}
              variant="secondary"
            >
              Cancel
            </Button>
          )}
        </div>
      </form>
    </FormProvider>
  );
}
