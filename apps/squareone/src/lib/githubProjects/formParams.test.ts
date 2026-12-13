import { describe, expect, test } from 'vitest';

import {
  type GitHubProjectFormSeed,
  parseGitHubProjectFormParams,
  parseGitHubProjectTemplateFormParams,
  parseSharedFormParams,
  restrictToOfferedScopes,
} from './formParams';

function parse(query: string) {
  return parseGitHubProjectFormParams(new URLSearchParams(query));
}

describe('parseGitHubProjectFormParams', () => {
  test('seeds the text fields from their API names, trimmed', () => {
    expect(
      parse(
        'repository=+lsst-sqre/sqr-120+&description=Docs+for+SQR-120&username=bot-gh-sqr-120&workflow=.github/workflows/ci.yaml&environment=production&ref=refs/heads/main'
      )
    ).toEqual({
      repository: 'lsst-sqre/sqr-120',
      description: 'Docs for SQR-120',
      username: 'bot-gh-sqr-120',
      workflow: '.github/workflows/ci.yaml',
      environment: 'production',
      ref: 'refs/heads/main',
    });
  });

  test('leaves out a blank text parameter', () => {
    expect(parse('repository=&workflow=+++')).toEqual({});
  });

  test('seeds requested-by from requested_by', () => {
    expect(parse('requested_by=slack:U024BE7LH')).toEqual({
      requested_by: 'slack:U024BE7LH',
    });
  });

  test('keeps a blank requested_by, so it overrides the prefill', () => {
    expect(parse('requested_by=')).toEqual({ requested_by: '' });
  });

  test('leaves requested-by unset when there is no requested_by', () => {
    expect(parse('repository=lsst-sqre/sqr-120')).not.toHaveProperty(
      'requested_by'
    );
  });

  test('splits a comma-separated scopes list', () => {
    expect(parse('scopes=exec:linkcheck,write:docverse')).toEqual({
      scopes: ['exec:linkcheck', 'write:docverse'],
    });
  });

  test('trims scope names and drops empty and repeated ones', () => {
    expect(
      parse('scopes=+exec:linkcheck+,,write:docverse,exec:linkcheck,')
    ).toEqual({ scopes: ['exec:linkcheck', 'write:docverse'] });
  });

  test('leaves the scopes unset for an empty scopes list', () => {
    expect(parse('scopes=,')).toEqual({});
  });

  test('reads an ISO 8601 max_lifetime as its preset', () => {
    expect(parse('max_lifetime=PT30M')).toEqual({
      max_lifetime: { type: 'preset', seconds: 1800 },
    });
  });

  test('reads a max_lifetime in seconds as its preset', () => {
    expect(parse('max_lifetime=1800')).toEqual({
      max_lifetime: { type: 'preset', seconds: 1800 },
    });
  });

  test('opens a max_lifetime that is not a preset as Custom', () => {
    expect(parse('max_lifetime=PT45M')).toEqual({
      max_lifetime: { type: 'custom', amount: '45', unit: 'minutes' },
    });
  });

  test.each([
    ['not a duration', 'forever'],
    ['a bare duration designator', 'PT'],
    ['zero', '0'],
    ['a negative number', '-1800'],
    ['a fraction of a second', 'PT0.5S'],
    ['blank', ''],
  ])('ignores a max_lifetime that is %s', (_, value) => {
    expect(parse(`max_lifetime=${encodeURIComponent(value)}`)).toEqual({});
  });

  test('seeds a positive integer uid and gid', () => {
    expect(parse('uid=+90000+&gid=90001')).toEqual({
      uid: '90000',
      gid: '90001',
    });
  });

  test.each([
    ['not a number', 'abc'],
    ['zero', '0'],
    ['negative', '-5'],
    ['not whole', '1.5'],
  ])('ignores a uid or gid that is %s', (_, value) => {
    expect(parse(`uid=${value}&gid=${value}`)).toEqual({});
  });

  test('seeds comma-separated groups one per line', () => {
    expect(parse('groups=g_developers:1001,+g_ops:1002+')).toEqual({
      groups: 'g_developers:1001\ng_ops:1002',
    });
  });

  test('drops the groups that are not name:id', () => {
    expect(parse('groups=g_developers:1001,g_ops,g_admins:0,:5')).toEqual({
      groups: 'g_developers:1001',
    });
  });

  test('leaves the groups unset when none is name:id', () => {
    expect(parse('groups=g_ops')).toEqual({});
  });

  test('ignores unknown parameters and template', () => {
    expect(parse('template=technote&q=sqr&scope=exec:linkcheck')).toEqual({});
  });

  test('seeds the fields of a link to the registration page', () => {
    expect(
      parse(
        'repository=lsst-sqre/sqr-120&scopes=exec:linkcheck&workflow=.github/workflows/ci.yaml'
      )
    ).toEqual({
      repository: 'lsst-sqre/sqr-120',
      scopes: ['exec:linkcheck'],
      workflow: '.github/workflows/ci.yaml',
    });
  });
});

describe('restrictToOfferedScopes', () => {
  const options = [
    { name: 'exec:linkcheck', description: 'Check documentation links' },
    { name: 'write:docverse', description: 'Publish documentation' },
  ];

  test('keeps the offered scopes and reports the rest as dropped', () => {
    expect(
      restrictToOfferedScopes(
        {
          repository: 'lsst-sqre/sqr-120',
          scopes: ['admin:token', 'write:docverse', 'read:nothing'],
        },
        options
      )
    ).toEqual({
      seed: { repository: 'lsst-sqre/sqr-120', scopes: ['write:docverse'] },
      droppedScopes: ['admin:token', 'read:nothing'],
    });
  });

  test('leaves the scopes unset when none is offered', () => {
    expect(
      restrictToOfferedScopes({ scopes: ['admin:token'] }, options)
    ).toEqual({ seed: {}, droppedScopes: ['admin:token'] });
  });

  test('passes a seed without scopes through', () => {
    const seed: GitHubProjectFormSeed = { repository: 'lsst-sqre/sqr-120' };
    expect(restrictToOfferedScopes(seed, options)).toEqual({
      seed: { repository: 'lsst-sqre/sqr-120' },
      droppedScopes: [],
    });
  });
});

describe('parseSharedFormParams', () => {
  test('seeds only the fields the template form shares', () => {
    expect(
      parseSharedFormParams(
        new URLSearchParams(
          'repository=lsst-sqre/sqr-120&username=bot-gh-x&requested_by=slack:U1&name=technote&description=Technotes&workflow=.github/workflows/ci.yaml&environment=production&ref=refs/tags/&scopes=exec:linkcheck&max_lifetime=PT2H&uid=90000&gid=90001&groups=g_ops:1002'
        )
      )
    ).toEqual({
      description: 'Technotes',
      workflow: '.github/workflows/ci.yaml',
      environment: 'production',
      ref: 'refs/tags/',
      scopes: ['exec:linkcheck'],
      max_lifetime: { type: 'preset', seconds: 7200 },
      uid: '90000',
      gid: '90001',
      groups: 'g_ops:1002',
    });
  });
});

describe('parseGitHubProjectTemplateFormParams', () => {
  function parseTemplate(query: string) {
    return parseGitHubProjectTemplateFormParams(new URLSearchParams(query));
  }

  test('seeds the name, owners and scopes of a link', () => {
    expect(
      parseTemplate(
        'name=technote&owners=lsst-sqre,lsst-dm&scopes=write:docverse'
      )
    ).toEqual({
      name: 'technote',
      owners: 'lsst-sqre\nlsst-dm',
      scopes: ['write:docverse'],
    });
  });

  test('seeds the repository pattern, trimmed', () => {
    expect(parseTemplate('repository_pattern=+^[a-z]%2B-[0-9]{3,}$+')).toEqual({
      repository_pattern: '^[a-z]+-[0-9]{3,}$',
    });
  });

  test('trims the owners and drops empty and repeated ones', () => {
    expect(
      parseTemplate('owners=+lsst-sqre+,,lsst-dm,lsst-sqre&owners=lsst')
    ).toEqual({
      owners: 'lsst-sqre\nlsst-dm\nlsst',
    });
  });

  test('seeds the fields the project form shares', () => {
    expect(
      parseTemplate(
        'description=Technotes&workflow=.github/workflows/ci.yaml&environment=production&ref=refs/heads/main&max_lifetime=1800&uid=90000&gid=90001&groups=g_ops:1002'
      )
    ).toEqual({
      description: 'Technotes',
      workflow: '.github/workflows/ci.yaml',
      environment: 'production',
      ref: 'refs/heads/main',
      max_lifetime: { type: 'preset', seconds: 1800 },
      uid: '90000',
      gid: '90001',
      groups: 'g_ops:1002',
    });
  });

  test('leaves out blank values and the project-only fields', () => {
    expect(
      parseTemplate(
        'name=&owners=,&repository_pattern=&repository=lsst-sqre/sqr-120&username=bot-gh-x&requested_by=slack:U1'
      )
    ).toEqual({});
  });
});
