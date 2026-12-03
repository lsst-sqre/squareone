import { describe, expect, test } from 'vitest';

import {
  derivedBotUsername,
  validateGitHubBotUsername,
  validateGitRef,
  validateRepository,
  validateRequestedBy,
  validateTemplateName,
  validateTemplateOwners,
  validateWorkflow,
} from './validation';

describe('validateRepository', () => {
  test.each([
    'lsst-sqre/sqr-120',
    'lsst/rubin_sim',
    'a/b.c',
    '  lsst-sqre/sqr-120  ',
  ])('accepts %j', (value) => {
    expect(validateRepository(value)).toBeNull();
  });

  test('requires a repository', () => {
    expect(validateRepository('   ')).toMatch(/required/i);
  });

  test.each([
    'sqr-120',
    'lsst-sqre/',
    '/sqr-120',
    'lsst--sqre/sqr-120',
    '-lsst/sqr-120',
    'lsst-sqre/sqr 120',
    'https://github.com/lsst-sqre/sqr-120',
  ])('refuses %j, which is not owner/name', (value) => {
    expect(validateRepository(value)).toMatch(/owner\/name/);
  });

  test('refuses a repository longer than 140 characters', () => {
    expect(validateRepository(`lsst-sqre/${'a'.repeat(140)}`)).toMatch(/140/);
  });
});

describe('validateGitHubBotUsername', () => {
  test('accepts a blank username, which Gafaelfawr derives', () => {
    expect(validateGitHubBotUsername('')).toBeNull();
  });

  test('accepts a bot-gh- username', () => {
    expect(validateGitHubBotUsername('bot-gh-docs')).toBeNull();
  });

  test.each(['bot-docs', 'docs', 'bot-gh'])(
    'refuses %j, which lacks the bot-gh- prefix',
    (value) => {
      expect(validateGitHubBotUsername(value)).toMatch(/bot-gh-/);
    }
  );

  test.each([
    'bot-gh-',
    'bot-gh-Docs',
    'bot-gh-docs--build',
    'bot-gh-docs-',
    'bot-gh-docs_build',
  ])('refuses %j, which breaks the username rules', (value) => {
    expect(validateGitHubBotUsername(value)).toMatch(/lowercase letters/);
  });

  test('refuses a username longer than 64 characters', () => {
    expect(validateGitHubBotUsername(`bot-gh-${'a'.repeat(58)}`)).toMatch(/64/);
  });
});

describe('validateWorkflow', () => {
  test.each([
    '',
    '.github/workflows/ci.yaml',
    'lsst-sqre/rubin-sphinx-technote-workflows/.github/workflows/ci.yaml',
  ])('accepts %j', (value) => {
    expect(validateWorkflow(value)).toBeNull();
  });

  test.each([
    'ci.yaml',
    '.github/workflows/',
    '.github/workflows/sub/ci.yaml',
    '.github/ci.yaml',
    'lsst-sqre/.github/workflows/ci.yaml',
    'lsst--sqre/shared/.github/workflows/ci.yaml',
    'workflows/ci.yaml',
  ])('refuses %j, which is neither form Gafaelfawr accepts', (value) => {
    expect(validateWorkflow(value)).toMatch(/\.github\/workflows\/<file>/);
  });

  test('refuses a workflow with a ref suffix', () => {
    expect(
      validateWorkflow('.github/workflows/ci.yaml@refs/heads/main')
    ).toMatch(/without a ref/i);
  });
});

describe('validateGitRef', () => {
  test.each(['', 'refs/heads/main', 'refs/tags/'])('accepts %j', (value) => {
    expect(validateGitRef(value)).toBeNull();
  });

  test.each(['main', 'heads/main', 'refs/'])('refuses %j', (value) => {
    expect(validateGitRef(value)).toMatch(/refs\//);
  });
});

describe('validateRequestedBy', () => {
  test('accepts a blank value and a short one', () => {
    expect(validateRequestedBy('')).toBeNull();
    expect(validateRequestedBy('gafaelfawr:vera')).toBeNull();
  });

  test('refuses a value longer than 256 characters', () => {
    expect(validateRequestedBy('x'.repeat(257))).toMatch(/256/);
  });
});

describe('validateTemplateName', () => {
  test.each(['technote', 'times-square', 'a', 'sqr2', '  technote  '])(
    'accepts %j',
    (value) => {
      expect(validateTemplateName(value)).toBeNull();
    }
  );

  test('requires a name', () => {
    expect(validateTemplateName('  ')).toMatch(/required/i);
  });

  test.each([
    'Technote',
    'tech_note',
    'tech note',
    '-technote',
    'technote-',
    'tech--note',
  ])('refuses %j, which is not a lowercase slug', (value) => {
    expect(validateTemplateName(value)).toMatch(/lowercase letters/);
  });

  test('refuses a name longer than 64 characters', () => {
    expect(validateTemplateName('a'.repeat(65))).toMatch(/64/);
  });

  test('refuses "new", which is the address of the page creating a template', () => {
    expect(validateTemplateName('new')).toMatch(/reserved/);
  });
});

describe('validateTemplateOwners', () => {
  test.each([
    'lsst-sqre',
    'lsst-sqre\nlsst-dm',
    '  lsst-sqre  \n\n  lsst-dm\n',
    'lsst-sqre, lsst-dm',
  ])('accepts %j', (value) => {
    expect(validateTemplateOwners(value)).toBeNull();
  });

  test('requires at least one owner', () => {
    expect(validateTemplateOwners(' \n ')).toMatch(/at least one/i);
  });

  test.each(['lsst/sqre', '-lsst', 'lsst--sqre', 'lsst_sqre'])(
    'refuses %j, which is not a GitHub account name',
    (value) => {
      const message = validateTemplateOwners(`lsst-dm\n${value}`);
      expect(message).toMatch(/not a GitHub organization or user name/);
      expect(message).toContain(`"${value}"`);
    }
  );

  test('refuses an owner longer than 39 characters', () => {
    expect(validateTemplateOwners('a'.repeat(40))).toMatch(/39/);
  });

  test('refuses an owner listed twice, in any case', () => {
    expect(validateTemplateOwners('lsst-sqre\nLSST-SQRE')).toMatch(
      /LSST-SQRE.*more than once/
    );
  });
});

describe('derivedBotUsername', () => {
  test('derives bot-gh-<owner>-<repo>', () => {
    expect(derivedBotUsername('lsst-sqre/sqr-120')).toBe(
      'bot-gh-lsst-sqre-sqr-120'
    );
  });

  test('lowercases and turns each run of other characters into one hyphen', () => {
    expect(derivedBotUsername('LSST-SQRE/My__Repo.v2')).toBe(
      'bot-gh-lsst-sqre-my-repo-v2'
    );
  });

  test('trims hyphens from the ends', () => {
    expect(derivedBotUsername('lsst-sqre/_private_')).toBe(
      'bot-gh-lsst-sqre-private'
    );
  });
});
