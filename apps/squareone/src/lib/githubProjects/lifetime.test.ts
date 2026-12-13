import { describe, expect, test } from 'vitest';

import {
  DEFAULT_LIFETIME,
  formatLifetime,
  LIFETIME_PRESETS,
  lifetimeFromIsoDuration,
  lifetimeFromSeconds,
  lifetimeToSeconds,
  parseIsoDuration,
  toCustomLifetime,
  validateLifetime,
} from './lifetime';

describe('parseIsoDuration', () => {
  test.each([
    ['PT1H', 3600],
    ['PT15M', 900],
    ['PT1H30M', 5400],
    ['PT45S', 45],
    ['P1DT5S', 86405],
    ['PT0.5S', 0.5],
  ])('reads %s as %d seconds', (iso, seconds) => {
    expect(parseIsoDuration(iso)).toBe(seconds);
  });

  test.each(['P', 'PT', '3600', '1 hour', ''])(
    'returns null for %j, which is not a duration',
    (value) => {
      expect(parseIsoDuration(value)).toBeNull();
    }
  );
});

describe('LIFETIME_PRESETS', () => {
  test('offers 15 minutes, 30 minutes, 1 hour, 2 hours and 6 hours', () => {
    expect(LIFETIME_PRESETS).toEqual([
      { seconds: 900, label: '15 minutes' },
      { seconds: 1800, label: '30 minutes' },
      { seconds: 3600, label: '1 hour' },
      { seconds: 7200, label: '2 hours' },
      { seconds: 21600, label: '6 hours' },
    ]);
  });

  test('defaults to the 1 hour preset', () => {
    expect(DEFAULT_LIFETIME).toEqual({ type: 'preset', seconds: 3600 });
  });
});

describe('lifetimeFromSeconds', () => {
  test('picks the preset with that many seconds', () => {
    expect(lifetimeFromSeconds(7200)).toEqual({
      type: 'preset',
      seconds: 7200,
    });
  });

  test('opens a whole number of hours that is not a preset as custom hours', () => {
    expect(lifetimeFromSeconds(3 * 3600)).toEqual({
      type: 'custom',
      amount: '3',
      unit: 'hours',
    });
  });

  test('opens a whole number of minutes as custom minutes', () => {
    expect(lifetimeFromSeconds(90 * 60)).toEqual({
      type: 'custom',
      amount: '90',
      unit: 'minutes',
    });
  });

  test('keeps a lifetime that is not a whole number of minutes exact', () => {
    const value = lifetimeFromSeconds(301);

    expect(value).toMatchObject({ type: 'custom', unit: 'minutes' });
    expect(lifetimeToSeconds(value)).toBe(301);
  });
});

describe('toCustomLifetime', () => {
  test('writes a whole number of hours, even a preset, as custom hours', () => {
    expect(toCustomLifetime(3600)).toEqual({
      type: 'custom',
      amount: '1',
      unit: 'hours',
    });
  });

  test('writes a lifetime that is not whole hours as custom minutes', () => {
    expect(toCustomLifetime(900)).toEqual({
      type: 'custom',
      amount: '15',
      unit: 'minutes',
    });
  });
});

describe('lifetimeFromIsoDuration', () => {
  test('reads a preset from the duration a project reports', () => {
    expect(lifetimeFromIsoDuration('PT1H')).toEqual(DEFAULT_LIFETIME);
  });

  test('reads a custom lifetime from the duration a project reports', () => {
    expect(lifetimeFromIsoDuration('PT1H30M')).toEqual({
      type: 'custom',
      amount: '90',
      unit: 'minutes',
    });
  });

  test('returns null for a value that is not a duration', () => {
    expect(lifetimeFromIsoDuration('soon')).toBeNull();
  });
});

describe('lifetimeToSeconds', () => {
  test('sends a preset as its seconds', () => {
    expect(lifetimeToSeconds({ type: 'preset', seconds: 1800 })).toBe(1800);
  });

  test('converts custom minutes to seconds', () => {
    expect(
      lifetimeToSeconds({ type: 'custom', amount: '45', unit: 'minutes' })
    ).toBe(2700);
  });

  test('converts custom hours, including a fraction, to whole seconds', () => {
    expect(
      lifetimeToSeconds({ type: 'custom', amount: '1.5', unit: 'hours' })
    ).toBe(5400);
  });

  test('ignores surrounding whitespace in a custom amount', () => {
    expect(
      lifetimeToSeconds({ type: 'custom', amount: ' 3 ', unit: 'hours' })
    ).toBe(10800);
  });

  test.each(['', 'abc', '0', '-5', '1e', 'Infinity'])(
    'returns null for the custom amount %j',
    (amount) => {
      expect(
        lifetimeToSeconds({ type: 'custom', amount, unit: 'minutes' })
      ).toBeNull();
    }
  );
});

describe('validateLifetime', () => {
  test('accepts a preset', () => {
    expect(validateLifetime(DEFAULT_LIFETIME)).toBeNull();
  });

  test('accepts a positive custom amount', () => {
    expect(
      validateLifetime({ type: 'custom', amount: '20', unit: 'minutes' })
    ).toBeNull();
  });

  test('asks for an amount when the custom amount is blank', () => {
    expect(
      validateLifetime({ type: 'custom', amount: '', unit: 'hours' })
    ).toMatch(/enter/i);
  });

  test('asks for a positive number when the custom amount is not one', () => {
    expect(
      validateLifetime({ type: 'custom', amount: '-1', unit: 'hours' })
    ).toMatch(/positive number/i);
  });
});

describe('formatLifetime', () => {
  test.each([
    [900, '15 minutes'],
    [3600, '1 hour'],
    [5400, '1 hour 30 minutes'],
    [60, '1 minute'],
    [10800, '3 hours'],
    [301, '5 minutes 1 second'],
    [86400, '24 hours'],
  ])('describes %d seconds as %j', (seconds, text) => {
    expect(formatLifetime(seconds)).toBe(text);
  });
});
