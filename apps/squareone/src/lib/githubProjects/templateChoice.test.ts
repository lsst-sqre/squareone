import {
  type GitHubProjectTemplate,
  mockGitHubProjectTemplates,
} from '@lsst-sqre/gafaelfawr-client';
import { describe, expect, test } from 'vitest';

import {
  offeredGitHubProjectTemplates,
  parseTemplateParam,
  resolveTemplateChoice,
} from './templateChoice';

/** The mock template with this name. */
function mockTemplate(name: string): GitHubProjectTemplate {
  const found = mockGitHubProjectTemplates.find(
    (template) => template.name === name
  );
  if (!found) throw new Error(`No mock GitHub project template ${name}`);
  return found;
}

const technote = mockTemplate('technote');
const timesSquare = mockTemplate('times-square');

describe('offeredGitHubProjectTemplates', () => {
  test('offers the enabled templates, sorted by name', () => {
    expect(
      offeredGitHubProjectTemplates([
        timesSquare,
        mockTemplate('legacy-docs'),
        technote,
      ]).map((template) => template.name)
    ).toEqual(['technote', 'times-square']);
  });

  test('offers nothing when every template is disabled', () => {
    expect(
      offeredGitHubProjectTemplates([{ ...technote, enabled: false }])
    ).toEqual([]);
  });
});

describe('parseTemplateParam', () => {
  test('reads the template parameter, trimmed', () => {
    expect(parseTemplateParam(new URLSearchParams('template=+technote+'))).toBe(
      'technote'
    );
  });

  test.each(['', 'template=', 'template=++', 'repository=lsst-sqre/sqr-120'])(
    'is null for %j',
    (query) => {
      expect(parseTemplateParam(new URLSearchParams(query))).toBeNull();
    }
  );
});

describe('resolveTemplateChoice', () => {
  const offered = [technote, timesSquare];

  test('finds the requested template among those offered', () => {
    expect(resolveTemplateChoice(offered, 'times-square')).toEqual({
      template: timesSquare,
      unavailableName: null,
    });
  });

  test('chooses no template when none is requested', () => {
    expect(resolveTemplateChoice(offered, null)).toEqual({
      template: null,
      unavailableName: null,
    });
  });

  test('names a requested template that is not offered', () => {
    expect(resolveTemplateChoice(offered, 'legacy-docs')).toEqual({
      template: null,
      unavailableName: 'legacy-docs',
    });
  });

  test('chooses no template while the templates are not known', () => {
    expect(resolveTemplateChoice(undefined, 'technote')).toEqual({
      template: null,
      unavailableName: null,
    });
  });
});
