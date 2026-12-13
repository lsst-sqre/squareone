import type { GitHubProjectTemplate } from '@lsst-sqre/gafaelfawr-client';
import { KeyValueList } from '@lsst-sqre/squared';
import type React from 'react';
import { useId } from 'react';

import {
  formatLifetime,
  parseIsoDuration,
} from '../../lib/githubProjects/lifetime';
import { TokenScopeBadge } from '../TokenHistory/TokenScopeBadge';
import styles from './GitHubProjectTemplateSummary.module.css';

export type GitHubProjectTemplateSummaryProps = {
  /** The template a project is about to be provisioned from. */
  template: GitHubProjectTemplate;
  className?: string;
};

/** A lifetime as Gafaelfawr reports it (ISO 8601), in words when it can. */
function lifetimeText(maxLifetime: string): string {
  const seconds = parseIsoDuration(maxLifetime);
  return seconds === null ? maxLifetime : formatLifetime(seconds);
}

/**
 * A setting the template leaves open, shown in words.
 */
function Unset({ children }: { children: React.ReactNode }) {
  return <span className={styles.muted}>{children}</span>;
}

/**
 * A read-only summary of what a GitHub project template applies to a project
 * provisioned from it, for the registration form to show in place of the
 * fields the template sets.
 *
 * It lists the owners and the repository pattern that Gafaelfawr checks the
 * repository against, then what the project gets: its workflow, environment
 * and ref constraints (or that a constraint matches anything), its scopes, its
 * maximum token lifetime and, when the template sets one, its token identity.
 */
export default function GitHubProjectTemplateSummary({
  template,
  className,
}: GitHubProjectTemplateSummaryProps) {
  const headingId = useId();

  const items: { key: string; value: React.ReactNode }[] = [
    {
      key: 'Owners',
      value: template.owners.map((owner) => owner.name).join(', '),
    },
    {
      key: 'Repository pattern',
      value: template.repository_pattern ? (
        <code>{template.repository_pattern}</code>
      ) : (
        <Unset>Any repository name</Unset>
      ),
    },
    {
      key: 'Workflow',
      value: template.workflow ? (
        <code>{template.workflow}</code>
      ) : (
        <Unset>Any workflow</Unset>
      ),
    },
    {
      key: 'Environment',
      value: template.environment ? (
        <code>{template.environment}</code>
      ) : (
        <Unset>Any environment</Unset>
      ),
    },
    {
      key: 'Ref',
      value: template.ref ? (
        <code>{template.ref}</code>
      ) : (
        <Unset>Any ref</Unset>
      ),
    },
    {
      key: 'Scopes',
      value:
        template.scopes.length > 0 ? (
          <ul
            className={styles.scopeList}
            aria-label={`${template.name} scopes`}
          >
            {template.scopes.map((scope) => (
              <li key={scope}>
                <TokenScopeBadge scope={scope} />
              </li>
            ))}
          </ul>
        ) : (
          <Unset>No scopes</Unset>
        ),
    },
    { key: 'Maximum lifetime', value: lifetimeText(template.max_lifetime) },
  ];

  if (template.uid) {
    items.push({ key: 'UID', value: <code>{template.uid}</code> });
  }
  if (template.gid) {
    items.push({ key: 'GID', value: <code>{template.gid}</code> });
  }
  if (template.groups && template.groups.length > 0) {
    items.push({
      key: 'Groups',
      value: template.groups
        .map((group) => `${group.name} (${group.id})`)
        .join(', '),
    });
  }

  return (
    <section
      className={[styles.summary, className].filter(Boolean).join(' ')}
      aria-labelledby={headingId}
    >
      <h2 id={headingId} className={styles.heading}>
        Applied by the {template.name} template
      </h2>
      {template.description ? (
        <p className={styles.description}>{template.description}</p>
      ) : null}
      <KeyValueList items={items} />
      <p className={styles.hint}>
        Gafaelfawr checks the repository against the owners and the repository
        pattern, and gives the project everything else listed here.
      </p>
    </section>
  );
}
