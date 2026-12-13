'use client';

import type { GitHubProject } from '@lsst-sqre/gafaelfawr-client';
import { CodeBlock, Note } from '@lsst-sqre/squared';
import { useId } from 'react';

import { isReusableWorkflow } from '../../lib/githubProjects/workflow';
import {
  buildWorkflowSnippet,
  GAFAELFAWR_TOKEN_STEP_ID,
} from '../../lib/githubProjects/workflowSnippet';
import styles from './GitHubProjectWorkflowSnippet.module.css';

export type GitHubProjectWorkflowSnippetProps = {
  /** The project to write the snippet for. */
  project: GitHubProject;
  /** This site's base URL, which the snippet's token step is pointed at. */
  baseUrl: string;
  /** Class name for the section, such as the page's section style. */
  className?: string;
};

type ConstraintItemsProps = {
  project: GitHubProject;
};

/**
 * One list item for each constraint the project sets, saying what it asks of
 * the job that runs the token step.
 */
function ConstraintItems({ project }: ConstraintItemsProps) {
  const { repository, workflow, environment, ref } = project;
  return (
    <>
      {workflow &&
        (isReusableWorkflow(workflow) ? (
          <li>
            The job is defined in the reusable workflow <code>{workflow}</code>,
            called from a workflow of {repository}, so the steps above belong in
            that reusable workflow.
          </li>
        ) : (
          <li>
            The job is defined in <code>{workflow}</code> of {repository}.
          </li>
        ))}
      {environment && (
        <li>
          The job runs in the GitHub environment <code>{environment}</code>: set{' '}
          <code>environment: {environment}</code> on the job.
        </li>
      )}
      {ref &&
        // A ref ending in a slash matches every ref under it.
        (ref.endsWith('/') ? (
          <li>
            The run is for a Git ref starting with <code>{ref}</code>.
          </li>
        ) : (
          <li>
            The run is for the Git ref <code>{ref}</code>.
          </li>
        ))}
    </>
  );
}

/**
 * A GitHub project's workflow snippet: the job fragment that obtains a
 * Gafaelfawr token for the project with `lsst-sqre/gafaelfawr-token-action`,
 * in a copyable code block, with the constraints of the project that the job
 * must meet.
 */
export default function GitHubProjectWorkflowSnippet({
  project,
  baseUrl,
  className,
}: GitHubProjectWorkflowSnippetProps) {
  const headingId = useId();
  const constraintsId = useId();
  const hasConstraints = !!(
    project.workflow ||
    project.environment ||
    project.ref
  );

  return (
    <section className={className} aria-labelledby={headingId}>
      <h2 id={headingId}>Workflow snippet</h2>
      {!project.enabled && (
        <div className={styles.wide}>
          <Note type="warning">
            <p>
              This project is disabled. Gafaelfawr refuses every token exchange
              for it until it is enabled, so the token step fails until then.
            </p>
          </Note>
        </div>
      )}
      <p>
        Copy these keys into the GitHub Actions job that needs a Gafaelfawr
        token, with the token step ahead of the steps that use the token.
      </p>
      <div className={styles.wide}>
        <CodeBlock
          code={buildWorkflowSnippet(project, baseUrl)}
          language="yaml"
          ariaLabel={`Workflow snippet for ${project.repository}`}
        />
      </div>
      {project.scopes.length > 0 ? (
        <p>
          The <code>scopes</code> input asks for every scope this project
          grants; remove any that the job does not need.
        </p>
      ) : (
        <p>
          This project grants no scopes, so the step has no <code>scopes</code>{' '}
          input and the token only identifies the job as{' '}
          <code>{project.username}</code>.
        </p>
      )}
      {hasConstraints ? (
        <>
          <p id={constraintsId}>
            Gafaelfawr issues a token only to a job that meets this project's
            constraints:
          </p>
          <ul className={styles.constraints} aria-labelledby={constraintsId}>
            <ConstraintItems project={project} />
          </ul>
        </>
      ) : (
        <p>
          This project places no constraints on the job: any workflow run in{' '}
          {project.repository} can obtain a token.
        </p>
      )}
      <p>
        Later steps of the same job read the token as{' '}
        <code>{`\${{ steps.${GAFAELFAWR_TOKEN_STEP_ID}.outputs.token }}`}</code>
        . GitHub does not pass it to other jobs, so each job that needs a token
        runs the action itself.
      </p>
    </section>
  );
}
