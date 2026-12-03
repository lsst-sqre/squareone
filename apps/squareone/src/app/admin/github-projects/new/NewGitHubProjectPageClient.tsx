'use client';

import {
  type GitHubProjectTemplate,
  type LoginInfo,
  useCreateGitHubProject,
  useGitHubProjectTemplates,
  useProvisionGitHubProject,
} from '@lsst-sqre/gafaelfawr-client';
import { Button, FormField, Note, Select } from '@lsst-sqre/squared';
import { useRouter, useSearchParams } from 'next/navigation';
import type React from 'react';
import { useState } from 'react';

import GitHubProjectForm from '../../../../components/GitHubProjectForm';
import GitHubProjectRefreshFailure from '../../../../components/GitHubProjectRefreshFailure';
import ScopeList from '../../../../components/ScopeList';
import { Lede } from '../../../../components/Typography';
import { useLastLoadedLoginInfo } from '../../../../hooks/useLastLoadedLoginInfo';
import { useRepertoireUrl } from '../../../../hooks/useRepertoireUrl';
import { useStaticConfig } from '../../../../hooks/useStaticConfig';
import {
  getRequiredAdminScopes,
  hasAdminPageAccess,
} from '../../../../lib/config/adminPageScopes';
import {
  describeGitHubProjectFailure,
  describeGitHubProjectProvisionFailure,
  GitHubProjectFailureError,
} from '../../../../lib/githubProjects/errors';
import {
  parseGitHubProjectFormParams,
  restrictToOfferedScopes,
  type SearchParamsReader,
} from '../../../../lib/githubProjects/formParams';
import {
  type GitHubProjectFormValues,
  githubProjectScopeOptions,
  toGitHubProjectCreate,
  toGitHubProjectProvision,
} from '../../../../lib/githubProjects/formValues';
import {
  alreadyProvisionedGitHubProjectPath,
  GITHUB_PROJECTS_PATH,
  githubProjectPath,
} from '../../../../lib/githubProjects/paths';
import {
  offeredGitHubProjectTemplates,
  parseTemplateParam,
  resolveTemplateChoice,
} from '../../../../lib/githubProjects/templateChoice';
import styles from './NewGitHubProjectPageClient.module.css';

/**
 * What a 404 means on the collection route this page posts to: not a missing
 * project but an environment without GitHub Actions token exchange.
 */
const NOT_CONFIGURED_MESSAGE =
  'GitHub Actions token exchange is not enabled in this environment, so projects cannot be registered here. Ask your Phalanx administrator to enable it in Gafaelfawr.';

/** The template select's value for "no template": registering directly. */
const NO_TEMPLATE = '(none)';

/** Id of the template select, which its label points at. */
const TEMPLATE_SELECT_ID = 'github-project-template';

type TemplateFieldProps = {
  /**
   * The templates on offer (enabled, sorted), or undefined while they load.
   */
  offered: GitHubProjectTemplate[] | undefined;
  /** The chosen template, or null to register directly. */
  template: GitHubProjectTemplate | null;
  /** Called with a template's name, or null for "None". */
  onChange: (name: string | null) => void;
  disabled: boolean;
};

/**
 * The optional template select: "None", to register directly, then every
 * enabled template. It is disabled while the templates load and when none is
 * enabled, and says why.
 */
function TemplateField({
  offered,
  template,
  onChange,
  disabled,
}: TemplateFieldProps) {
  let description: string;
  if (offered === undefined) {
    description = 'Loading the templates…';
  } else if (offered.length === 0) {
    description =
      'No template is enabled, so the project can only be registered directly.';
  } else if (template) {
    description = `The ${template.name} template sets everything but the repository, description and requested-by. Choose "None" to register the project directly.`;
  } else {
    description =
      'Provision the project from a template, which sets everything but the repository, description and requested-by, or leave it at "None" to register the project directly.';
  }

  const isLoading = offered === undefined;
  return (
    <FormField description={description}>
      <FormField.Label htmlFor={TEMPLATE_SELECT_ID}>Template</FormField.Label>
      <FormField.Select
        id={TEMPLATE_SELECT_ID}
        // Always controlled; an empty value shows the placeholder while the
        // templates load.
        value={isLoading ? '' : (template?.name ?? NO_TEMPLATE)}
        placeholder="Loading templates…"
        onValueChange={(value) =>
          onChange(value === NO_TEMPLATE ? null : value)
        }
        disabled={disabled || isLoading || offered.length === 0}
        // The select names itself, with its choice, because the squared
        // Select otherwise announces only the raw value.
        aria-label={`Template: ${isLoading ? 'loading' : (template?.name ?? 'None')}`}
      >
        <Select.Item value={NO_TEMPLATE}>None (register directly)</Select.Item>
        {(offered ?? []).map((offeredTemplate) => (
          <Select.Item key={offeredTemplate.name} value={offeredTemplate.name}>
            {offeredTemplate.name}
          </Select.Item>
        ))}
      </FormField.Select>
    </FormField>
  );
}

type RegistrationProps = {
  /** The page's search parameters, which seed the form and the template. */
  searchParams: SearchParamsReader;
  loginInfo: LoginInfo;
  /** Whether the admin holds the page's configured scopes. */
  hasAccess: boolean;
  /** The page's configured scopes, named when the admin lacks them. */
  requiredScopes: string[];
};

/**
 * The template select and the registration form, seeded once from the link
 * that opened the page (the parent remounts it for another link).
 *
 * The template is the link's `template` until the admin picks one, and is
 * resolved against the enabled templates: a name none of them has registers
 * directly, with a note saying so. A linked template's form waits for the
 * templates, and so does the note on the link's dropped scopes, which apply
 * only to a project registered directly.
 *
 * Only a first load of the templates that failed takes the select's place and
 * registers directly. A later refresh that fails leaves the templates last
 * loaded, and the choice made from them, with a warning and a reload above the
 * select ({@link GitHubProjectRefreshFailure}).
 *
 * Once the form is shown it stays mounted, keeping what was typed in it, even
 * through a reload of templates whose first load failed: the select shows them
 * loading meanwhile, and a linked template that then loads is taken up as if
 * it were picked.
 */
function Registration({
  searchParams,
  loginInfo,
  hasAccess,
  requiredScopes,
}: RegistrationProps) {
  const router = useRouter();
  const repertoireUrl = useRepertoireUrl();

  const { createGitHubProject, isCreating } =
    useCreateGitHubProject(repertoireUrl);
  const { provisionGitHubProject, isProvisioning } =
    useProvisionGitHubProject(repertoireUrl);
  const {
    templates,
    error: templatesError,
    refetch: refetchTemplates,
  } = useGitHubProjectTemplates(repertoireUrl);

  // Set once the project exists, keeping the form busy while the router
  // leaves for the project's page.
  const [isLeaving, setIsLeaving] = useState(false);

  // The template the admin picked from the select: undefined until they do,
  // so the link's choice holds until then; null for "None".
  const [pickedName, setPickedName] = useState<string | null | undefined>(
    undefined
  );
  const seededName = parseTemplateParam(searchParams);
  const requestedName = pickedName === undefined ? seededName : pickedName;
  const offered = templates
    ? offeredGitHubProjectTemplates(templates)
    : undefined;
  const { template, unavailableName } = resolveTemplateChoice(
    offered,
    requestedName
  );

  // Only a first load that failed leaves the page without templates, and so
  // registering directly: TanStack Query keeps the loaded templates when a
  // refetch fails, and the choice made from them stands.
  const templatesLoadError = templates === undefined ? templatesError : null;

  // Whether the page knows if it registers directly or from a template: it
  // does unless a template is asked for and the templates are still to come.
  const isChoiceKnown =
    requestedName === null ||
    offered !== undefined ||
    templatesLoadError !== null;

  // Once shown, the form stays, with what was typed in it. A reload of
  // templates whose first load failed has none and, while it runs, no error
  // either (TanStack Query clears it), so the choice reads as unknown again;
  // the form registers directly meanwhile, as it did under the failure note,
  // and takes up a template that loads as if it were picked from the select.
  const [hasShownForm, setHasShownForm] = useState(isChoiceKnown);
  if (isChoiceKnown && !hasShownForm) {
    setHasShownForm(true);
  }
  const showForm = isChoiceKnown || hasShownForm;

  const scopeOptions = githubProjectScopeOptions(loginInfo.config.scopes);
  const { seed, droppedScopes } = restrictToOfferedScopes(
    parseGitHubProjectFormParams(searchParams),
    scopeOptions
  );
  // The link's scopes apply only to a project registered directly: a template
  // sets its own, and the form then has no scopes field.
  const showDroppedScopes =
    droppedScopes.length > 0 && showForm && template === null;

  const handleSubmit = async (values: GitHubProjectFormValues) => {
    let path: string;
    if (template) {
      try {
        const { project, created } = await provisionGitHubProject(
          template.name,
          toGitHubProjectProvision(values)
        );
        path = created
          ? githubProjectPath(project.id)
          : alreadyProvisionedGitHubProjectPath(project.id);
      } catch (error) {
        throw new GitHubProjectFailureError(
          describeGitHubProjectProvisionFailure(error, template.name)
        );
      }
    } else {
      try {
        const { id } = await createGitHubProject(toGitHubProjectCreate(values));
        path = githubProjectPath(id);
      } catch (error) {
        throw new GitHubProjectFailureError(
          describeGitHubProjectFailure(error, {
            notFound: NOT_CONFIGURED_MESSAGE,
          })
        );
      }
    }
    setIsLeaving(true);
    router.push(path);
  };

  // Cancel returns to the listing.
  const handleCancel = () => {
    router.push(GITHUB_PROJECTS_PATH);
  };

  let templateField: React.ReactNode;
  if (templatesLoadError) {
    const { message, retryable } = describeGitHubProjectFailure(
      templatesLoadError,
      { notFound: NOT_CONFIGURED_MESSAGE }
    );
    templateField = (
      <Note type="warning">
        <p>
          <strong>
            Templates could not be loaded, so the project can only be registered
            directly.
          </strong>{' '}
          {message}
        </p>
        {retryable && (
          <Button
            type="button"
            appearance="outline"
            tone="secondary"
            size="sm"
            onClick={() => refetchTemplates()}
          >
            Reload templates
          </Button>
        )}
      </Note>
    );
  } else {
    templateField = (
      <>
        {templatesError && (
          <GitHubProjectRefreshFailure
            subject="the template list"
            error={templatesError}
            onRetry={() => refetchTemplates()}
            retryLabel="Reload templates"
          />
        )}
        <TemplateField
          offered={offered}
          template={template}
          onChange={setPickedName}
          disabled={!hasAccess || isCreating || isProvisioning || isLeaving}
        />
      </>
    );
  }

  return (
    <div className={styles.registration}>
      {showDroppedScopes && (
        <Note type="warning">
          <p>
            This link asked for{' '}
            <ScopeList scopes={droppedScopes} conjunction="and" />, which a
            GitHub project cannot be given here, so{' '}
            {droppedScopes.length > 1 ? 'they were' : 'it was'} left out.
          </p>
        </Note>
      )}
      {!hasAccess && (
        <Note type="warning">
          <p>
            You do not have <ScopeList scopes={requiredScopes} />, which is
            required to register GitHub projects. The form below is disabled.
            Ask an administrator to grant you{' '}
            {requiredScopes.length > 1 ? 'one of those scopes' : 'that scope'}.
          </p>
        </Note>
      )}
      {unavailableName !== null && (
        <Note type="info">
          <p>
            No enabled template is named <code>{unavailableName}</code>, so the
            project will be registered directly.
          </p>
        </Note>
      )}

      {templateField}

      {/* A link that names a template opens on that template's form, not a
          flash of the full form while the templates load. */}
      {!showForm ? (
        <p>Loading the {requestedName} template…</p>
      ) : (
        <GitHubProjectForm
          template={template}
          availableScopes={scopeOptions}
          defaultValues={{
            requested_by: `gafaelfawr:${loginInfo.username}`,
            ...seed,
          }}
          onSubmit={handleSubmit}
          onCancel={handleCancel}
          isSubmitting={isCreating || isProvisioning || isLeaving}
          disabled={!hasAccess}
        />
      )}
    </div>
  );
}

/**
 * Client component for the `/admin/github-projects/new` page: registers a
 * GitHub project, directly or from a template.
 *
 * Wires the presentational {@link GitHubProjectForm} to
 * {@link useCreateGitHubProject} and {@link useProvisionGitHubProject}, which
 * resolve Gafaelfawr through Repertoire discovery and take the CSRF token from
 * login info. The form is fed login info's configured scopes, less the
 * `admin:` and `user:` scopes Gafaelfawr refuses for a project, and starts
 * requested-by as `gafaelfawr:<signed-in username>`.
 *
 * An optional template select lists the enabled templates
 * ({@link useGitHubProjectTemplates}). With a template chosen, the form asks
 * only for the repository, description and requested-by, shows what the
 * template applies, and provisions the project from it; the template's owner
 * and repository-pattern rules are Gafaelfawr's to apply. Choosing "None"
 * restores the full form, with what was entered in it. If the templates cannot
 * be loaded, a note says so and the page registers directly; if a later
 * refresh of them fails, the select keeps the templates last loaded, with a
 * warning and a reload.
 *
 * A link can seed the form with query parameters named after the API's fields
 * ({@link parseGitHubProjectFormParams}), and preselect a template with
 * `template`; a template that is unknown or disabled falls back to direct
 * registration, with a note. A `requested_by` parameter replaces the prefill.
 * A seeded scope the form does not offer is left out and, when the project is
 * registered directly, named above the form, since it would otherwise be sent
 * unseen; a template sets the project's scopes itself.
 *
 * On success the page goes to the project's detail page; when provisioning
 * found the repository already provisioned from the template (Gafaelfawr's
 * 200), the detail page is told to say so. A failure is described
 * ({@link describeGitHubProjectFailure},
 * {@link describeGitHubProjectProvisionFailure}) and handed back to the form,
 * which shows it with the admin's input intact: on the field Gafaelfawr's
 * `loc` names (a 409 overlap or a 422 `repository_not_allowed` on the
 * repository, a 422 `invalid_max_lifetime` on the lifetime) or above the form,
 * with a retry for a 502 `github_unavailable`.
 *
 * The page gates itself on the `githubProjects` page scopes (see `page.tsx`),
 * and the form re-checks the same configured scopes against login info's
 * scopes, so it never mounts in a state whose submit would 403.
 *
 * Only the first load of login info gates the form. A later refresh that
 * comes back without it keeps the form, and what was typed in it, on the
 * login info last loaded ({@link useLastLoadedLoginInfo}), under a warning
 * with a retry; a submit made meanwhile is refused for want of a CSRF token,
 * with the input kept.
 */
export default function NewGitHubProjectPageClient() {
  const searchParams = useSearchParams();
  const config = useStaticConfig();

  // Only the first load of login info gates the form: a later refresh that
  // comes back empty leaves the form, on the login info last loaded, under a
  // warning.
  const {
    loginInfo,
    isLoading: loginLoading,
    isRefreshFailed: loginRefreshFailed,
    refetch: refetchLoginInfo,
  } = useLastLoadedLoginInfo();

  let content: React.ReactNode;
  if (loginLoading) {
    content = <p>Loading…</p>;
  } else if (!loginInfo) {
    content = (
      <p>
        Failed to load authentication information. Please refresh the page or
        log in again.
      </p>
    );
  } else {
    // The scopes that guard these pages are configured per deployment
    // (`adminPageScopes.githubProjects`), so the form asks the question the
    // page's gate does rather than hard-coding `admin:token`.
    content = (
      <>
        {loginRefreshFailed && (
          <GitHubProjectRefreshFailure
            subject="the sign-in information"
            onRetry={() => refetchLoginInfo()}
            className={styles.loginRefreshFailure}
          />
        )}
        <Registration
          // The form reads its default values once, and the template choice
          // starts from the link, so a link to this page with other
          // parameters starts afresh.
          key={searchParams.toString()}
          searchParams={searchParams}
          loginInfo={loginInfo}
          hasAccess={hasAdminPageAccess(
            config,
            loginInfo.scopes,
            'githubProjects'
          )}
          requiredScopes={getRequiredAdminScopes(config, 'githubProjects')}
        />
      </>
    );
  }

  return (
    <div>
      <h1>Register a GitHub project</h1>
      <Lede>
        Let the GitHub Actions workflows of a repository exchange their ID
        tokens for short-lived Gafaelfawr tokens.
      </Lede>

      {content}
    </div>
  );
}
