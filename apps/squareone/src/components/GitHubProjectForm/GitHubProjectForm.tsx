import { Button, FormField, Note } from '@lsst-sqre/squared';
import { useState } from 'react';
import {
  Controller,
  type FieldErrors,
  useForm,
  useWatch,
} from 'react-hook-form';

import { GitHubProjectFailureError } from '../../lib/githubProjects/errors';
import {
  EMPTY_GITHUB_PROJECT_FORM_VALUES,
  type GitHubProjectFormField,
  type GitHubProjectFormValues,
  type GitHubProjectScopeOption,
} from '../../lib/githubProjects/formValues';
import { validateLifetime } from '../../lib/githubProjects/lifetime';
import {
  derivedBotUsername,
  validateGitHubBotUsername,
  validateGitRef,
  validateRepository,
  validateRequestedBy,
  validateWorkflow,
} from '../../lib/githubProjects/validation';
import {
  validateGroupsField,
  validateIdField,
} from '../../lib/tokens/serviceTokenMetadata';
import MaxLifetimeField from '../MaxLifetimeField';
import { ScopeSelector } from '../TokenForm';
import styles from './GitHubProjectForm.module.css';

/**
 * Whether {@link GitHubProjectForm} registers a new project or edits one
 * that exists. The fields and their rules are the same; the mode decides the
 * wording of the submit button, of a failed submit, and of the help text
 * that differs once a project has a bot username.
 */
export type GitHubProjectFormMode = 'create' | 'edit';

export type GitHubProjectFormProps = {
  /** Register a new project or edit an existing one. Defaults to `'create'`. */
  mode?: GitHubProjectFormMode;
  /**
   * The scopes a project may be given, already narrowed to those Gafaelfawr
   * allows (`githubProjectScopeOptions`). May be empty.
   */
  availableScopes: GitHubProjectScopeOption[];
  /**
   * Seed values for the fields; omitted fields start blank, with no scopes
   * and a one-hour lifetime. The registration page seeds requested-by with
   * the signed-in admin; the detail page seeds every field from the project.
   * The form reads them once, when it mounts.
   */
  defaultValues?: Partial<GitHubProjectFormValues>;
  /**
   * Called with the form's values once every field is valid. A rejected
   * promise is shown inline with the admin's input intact: a
   * {@link GitHubProjectFailureError} naming a field goes on that field, any
   * other failure above the form, with a "Try again" button when the error
   * says a retry can help.
   */
  onSubmit: (values: GitHubProjectFormValues) => Promise<void>;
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

/** Wording that differs between registering and editing a project. */
const MODE_COPY: Record<
  GitHubProjectFormMode,
  {
    submitLabel: string;
    failureLead: string;
    repositoryHelp: string;
    usernameHelp: (derived: string | null) => string;
  }
> = {
  create: {
    submitLabel: 'Register project',
    failureLead: 'Failed to register the project.',
    repositoryHelp:
      'The public GitHub repository whose workflows may exchange their ID tokens, as owner/name.',
    usernameHelp: (derived) =>
      derived
        ? `The user minted tokens are issued to. Leave blank to use ${derived}, derived from the repository.`
        : 'The user minted tokens are issued to. Leave blank to derive it from the repository as bot-gh-<owner>-<repo>.',
  },
  edit: {
    submitLabel: 'Save changes',
    failureLead: 'Failed to save the project.',
    repositoryHelp:
      'The public GitHub repository whose workflows may exchange their ID tokens, as owner/name. Changing it keeps the bot username unless you clear that too.',
    usernameHelp: (derived) =>
      derived
        ? `The user minted tokens are issued to. Clear it to have Gafaelfawr derive ${derived} from the repository again.`
        : 'The user minted tokens are issued to. Clear it to have Gafaelfawr derive it from the repository again as bot-gh-<owner>-<repo>.',
  },
};

/** The fields inside the collapsible token identity section. */
const IDENTITY_FIELDS: readonly GitHubProjectFormField[] = [
  'uid',
  'gid',
  'groups',
];

function isFormField(field: string): field is GitHubProjectFormField {
  return Object.hasOwn(EMPTY_GITHUB_PROJECT_FORM_VALUES, field);
}

/** Adapt a `string | null` validator to react-hook-form's `true | string`. */
function rule(validator: (value: string) => string | null) {
  return (value: string) => validator(value) ?? true;
}

/**
 * Form for registering a GitHub project directly, or editing one, for
 * Gafaelfawr's GitHub Actions token exchange.
 *
 * Presentational: it holds the field state, checks every field against
 * Gafaelfawr's input rules before anything is sent (the repository as
 * `owner/name`, a `bot-gh-` bot username, the two workflow forms, a `refs/`
 * ref, the custom lifetime, the identity fields), and leaves the request to
 * `onSubmit`. Only the repository is required; scopes may be left empty, and
 * blank constraints match any workflow run. In `edit` mode a blank bot
 * username means "derive it again"; turning the values into a request (a
 * create body, or a PATCH of the changed fields) is the container's job.
 *
 * A failed submit keeps the admin's input. Gafaelfawr's message goes on the
 * field its error names (an overlap on the repository, a lifetime over the cap
 * on the lifetime), or above the form, with a retry when one can help.
 */
export default function GitHubProjectForm({
  mode = 'create',
  availableScopes,
  defaultValues,
  onSubmit,
  onCancel,
  isSubmitting = false,
  disabled = false,
}: GitHubProjectFormProps) {
  const isDisabled = isSubmitting || disabled;
  const copy = MODE_COPY[mode];

  const [failure, setFailure] = useState<FormFailure | null>(null);
  const [identityOpen, setIdentityOpen] = useState(() =>
    IDENTITY_FIELDS.some((field) => Boolean(defaultValues?.[field]))
  );

  const {
    control,
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<GitHubProjectFormValues>({
    mode: 'onBlur',
    defaultValues: { ...EMPTY_GITHUB_PROJECT_FORM_VALUES, ...defaultValues },
  });

  const repository = useWatch({ control, name: 'repository' });
  const derivedUsername =
    validateRepository(repository) === null
      ? derivedBotUsername(repository)
      : null;

  const submit = async (values: GitHubProjectFormValues) => {
    setFailure(null);
    try {
      await onSubmit(values);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'The request failed.';
      const field =
        error instanceof GitHubProjectFailureError ? error.field : null;
      if (field && isFormField(field)) {
        if (IDENTITY_FIELDS.includes(field)) {
          setIdentityOpen(true);
        }
        setError(field, { type: 'server', message }, { shouldFocus: true });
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
  const handleInvalid = (fieldErrors: FieldErrors<GitHubProjectFormValues>) => {
    if (IDENTITY_FIELDS.some((field) => fieldErrors[field])) {
      setIdentityOpen(true);
    }
  };

  const submitForm = handleSubmit(submit, handleInvalid);

  return (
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
          error={errors.repository?.message}
          description={copy.repositoryHelp}
          required
        >
          <FormField.Label htmlFor="github-project-repository">
            Repository
          </FormField.Label>
          <FormField.TextInput
            id="github-project-repository"
            placeholder="lsst-sqre/sqr-120"
            disabled={isDisabled}
            autoComplete="off"
            spellCheck={false}
            fullWidth
            {...register('repository', { validate: rule(validateRepository) })}
          />
        </FormField>

        <FormField description="Free text for administrators about what the project is for.">
          <FormField.Label htmlFor="github-project-description">
            Description
          </FormField.Label>
          <FormField.TextArea
            id="github-project-description"
            rows={2}
            disabled={isDisabled}
            fullWidth
            {...register('description')}
          />
        </FormField>

        <FormField
          error={errors.requested_by?.message}
          description="Whom the project was registered for, as <source>:<identifier>. Recorded with the project, never interpreted."
        >
          <FormField.Label htmlFor="github-project-requested-by">
            Requested by
          </FormField.Label>
          <FormField.TextInput
            id="github-project-requested-by"
            disabled={isDisabled}
            autoComplete="off"
            spellCheck={false}
            fullWidth
            {...register('requested_by', {
              validate: rule(validateRequestedBy),
            })}
          />
        </FormField>

        <FormField
          error={errors.username?.message}
          description={copy.usernameHelp(derivedUsername)}
        >
          <FormField.Label htmlFor="github-project-username">
            Bot username
          </FormField.Label>
          <FormField.TextInput
            id="github-project-username"
            placeholder="bot-gh-…"
            disabled={isDisabled}
            autoComplete="off"
            spellCheck={false}
            data-1p-ignore
            data-form-type="other"
            fullWidth
            {...register('username', {
              validate: rule(validateGitHubBotUsername),
            })}
          />
        </FormField>

        <fieldset className={styles.group}>
          <legend className={styles.groupLegend}>Constraints</legend>
          <p className={styles.hint}>
            A workflow run can exchange its ID token only if it meets every
            constraint that is set. Leave a constraint blank to match any value.
          </p>

          <FormField
            error={errors.workflow?.message}
            description="A workflow in this repository, .github/workflows/<file>, or a reusable workflow in another, <owner>/<repo>/.github/workflows/<file>."
          >
            <FormField.Label htmlFor="github-project-workflow">
              Workflow
            </FormField.Label>
            <FormField.TextInput
              id="github-project-workflow"
              placeholder=".github/workflows/ci.yaml"
              disabled={isDisabled}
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
            <FormField.Label htmlFor="github-project-environment">
              Environment
            </FormField.Label>
            <FormField.TextInput
              id="github-project-environment"
              placeholder="production"
              disabled={isDisabled}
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
            <FormField.Label htmlFor="github-project-ref">Ref</FormField.Label>
            <FormField.TextInput
              id="github-project-ref"
              placeholder="refs/heads/main"
              disabled={isDisabled}
              autoComplete="off"
              spellCheck={false}
              fullWidth
              {...register('ref', { validate: rule(validateGitRef) })}
            />
          </FormField>
        </fieldset>

        <FormField error={errors.scopes?.message}>
          <Controller
            name="scopes"
            control={control}
            render={({ field }) => (
              <ScopeSelector
                legend="Scopes"
                description="The most a token minted for this project can carry. Leave every scope unchecked for tokens without scopes."
                required={false}
                scopes={availableScopes}
                selectedScopes={field.value}
                onChange={field.onChange}
                disabled={isDisabled}
                name="scopes"
              />
            )}
          />
        </FormField>

        <Controller
          name="max_lifetime"
          control={control}
          rules={{ validate: (value) => validateLifetime(value) ?? true }}
          render={({ field }) => (
            <MaxLifetimeField
              id="github-project-max-lifetime"
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              inputRef={field.ref}
              disabled={isDisabled}
              error={errors.max_lifetime?.message}
            />
          )}
        />

        <details
          className={styles.identity}
          open={identityOpen}
          onToggle={(event) => setIdentityOpen(event.currentTarget.open)}
        >
          <summary className={styles.identitySummary}>Token identity</summary>
          <div className={styles.identityContent}>
            <p className={styles.hint}>
              Optional identity stored with every token minted for this project.
              Leave a field blank to store none.
            </p>

            <FormField error={errors.uid?.message}>
              <FormField.Label htmlFor="github-project-uid">
                UID
              </FormField.Label>
              <FormField.TextInput
                id="github-project-uid"
                inputMode="numeric"
                placeholder="e.g. 90000"
                disabled={isDisabled}
                autoComplete="off"
                fullWidth
                {...register('uid', {
                  validate: (value) => validateIdField(value, 'UID') ?? true,
                })}
              />
            </FormField>

            <FormField error={errors.gid?.message}>
              <FormField.Label htmlFor="github-project-gid">
                GID
              </FormField.Label>
              <FormField.TextInput
                id="github-project-gid"
                inputMode="numeric"
                placeholder="e.g. 90001"
                disabled={isDisabled}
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
              <FormField.Label htmlFor="github-project-groups">
                Groups
              </FormField.Label>
              <FormField.TextArea
                id="github-project-groups"
                rows={3}
                placeholder={'g_developers:1001\ng_ops:1002'}
                disabled={isDisabled}
                fullWidth
                {...register('groups', { validate: rule(validateGroupsField) })}
              />
            </FormField>
          </div>
        </details>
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
  );
}
