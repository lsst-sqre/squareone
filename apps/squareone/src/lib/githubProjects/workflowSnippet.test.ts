import { load } from 'js-yaml';
import { describe, expect, test } from 'vitest';

import { buildWorkflowSnippet } from './workflowSnippet';

describe('buildWorkflowSnippet', () => {
  test('writes the job permissions and a token step for one scope', () => {
    expect(
      buildWorkflowSnippet(
        { scopes: ['exec:linkcheck'] },
        'https://data-dev.lsst.cloud'
      )
    ).toBe(
      [
        'permissions:',
        '  contents: read',
        '  id-token: write # lets the action authenticate to Gafaelfawr',
        'steps:',
        '  - name: Get a Gafaelfawr token',
        '    id: gafaelfawr',
        '    uses: lsst-sqre/gafaelfawr-token-action@v1',
        '    with:',
        '      base-url: https://data-dev.lsst.cloud',
        '      scopes: exec:linkcheck',
        '',
      ].join('\n')
    );
  });

  test('leaves out the scopes input for a project without scopes', () => {
    const snippet = buildWorkflowSnippet(
      { scopes: [] },
      'https://data-dev.lsst.cloud'
    );

    expect(snippet).not.toMatch(/scopes/);
    expect(
      snippet.endsWith('      base-url: https://data-dev.lsst.cloud\n')
    ).toBe(true);
  });

  test('lists several scopes on one line, separated by spaces', () => {
    const snippet = buildWorkflowSnippet(
      { scopes: ['write:docverse', 'exec:linkcheck'] },
      'https://data-dev.lsst.cloud'
    );

    expect(snippet).toContain('      scopes: write:docverse exec:linkcheck\n');
  });

  test('drops trailing slashes from the base URL', () => {
    expect(
      buildWorkflowSnippet({ scopes: [] }, 'https://data-dev.lsst.cloud//')
    ).toContain('      base-url: https://data-dev.lsst.cloud\n');
  });

  test('parses as the job permissions and token step GitHub reads', () => {
    const job = load(
      buildWorkflowSnippet(
        { scopes: ['write:docverse', 'exec:linkcheck'] },
        'https://data-dev.lsst.cloud'
      )
    );

    expect(job).toEqual({
      permissions: { contents: 'read', 'id-token': 'write' },
      steps: [
        {
          name: 'Get a Gafaelfawr token',
          id: 'gafaelfawr',
          uses: 'lsst-sqre/gafaelfawr-token-action@v1',
          with: {
            'base-url': 'https://data-dev.lsst.cloud',
            scopes: 'write:docverse exec:linkcheck',
          },
        },
      ],
    });
  });
});
