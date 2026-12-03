/**
 * Choosing the template a GitHub project is provisioned from on the
 * registration page.
 */
import type { GitHubProjectTemplate } from '@lsst-sqre/gafaelfawr-client';

import { type SearchParamsReader, textParam } from './formParams';

/**
 * The templates a project can be provisioned from: the enabled ones, sorted
 * by name. Gafaelfawr refuses to provision from a disabled template, so one
 * is never offered.
 */
export function offeredGitHubProjectTemplates(
  templates: readonly GitHubProjectTemplate[]
): GitHubProjectTemplate[] {
  return templates
    .filter((template) => template.enabled)
    .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * The template a link to the registration page asks for, through its
 * `template` query parameter, trimmed; null when it names none.
 */
export function parseTemplateParam(
  searchParams: SearchParamsReader
): string | null {
  return textParam(searchParams, 'template') ?? null;
}

/** The outcome of {@link resolveTemplateChoice}. */
export type TemplateChoice = {
  /** The template to provision from, or null to register directly. */
  template: GitHubProjectTemplate | null;
  /**
   * The name that was asked for when no offered template has it (unknown,
   * disabled, or deleted since it was chosen), so the page can say why it
   * registers directly; null otherwise.
   */
  unavailableName: string | null;
};

/**
 * Resolve the template the admin asked for, by name, against the templates on
 * offer.
 *
 * A name no offered template has falls back to registering directly, and is
 * reported as `unavailableName`. While the templates are not known
 * (`offered` is undefined: still loading, or failed to load) the project is
 * registered directly and nothing is reported.
 *
 * @param offered - The templates on offer ({@link offeredGitHubProjectTemplates})
 * @param name - The name asked for, by a link or the template select, or null
 */
export function resolveTemplateChoice(
  offered: readonly GitHubProjectTemplate[] | undefined,
  name: string | null
): TemplateChoice {
  if (offered === undefined || name === null) {
    return { template: null, unavailableName: null };
  }
  const template = offered.find((candidate) => candidate.name === name);
  return template
    ? { template, unavailableName: null }
    : { template: null, unavailableName: name };
}
