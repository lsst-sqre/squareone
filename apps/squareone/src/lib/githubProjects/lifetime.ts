/**
 * The maximum lifetime of the tokens a GitHub project (or template) mints:
 * conversions between the ISO 8601 duration Gafaelfawr reports, the seconds it
 * takes in a request, and the value the lifetime control holds.
 */

/** A unit a custom lifetime can be entered in. */
export type LifetimeUnit = 'minutes' | 'hours';

/**
 * What the maximum-lifetime control holds: one of the
 * {@link LIFETIME_PRESETS}, or a custom amount as typed, with its unit.
 *
 * A custom amount stays the raw input string so that the control can show
 * exactly what the admin typed, including an amount that is not yet valid;
 * {@link lifetimeToSeconds} reads it.
 */
export type LifetimeValue =
  | { type: 'preset'; seconds: number }
  | { type: 'custom'; amount: string; unit: LifetimeUnit };

/** A lifetime offered as a single choice, with its display text. */
export type LifetimePreset = { seconds: number; label: string };

/**
 * The lifetimes the control offers as single choices.
 *
 * Gafaelfawr caps the maximum lifetime with a per-environment setting that is
 * not discoverable, six hours by default, so the longest preset matches that
 * default and anything over the cap surfaces as Gafaelfawr's 422.
 */
export const LIFETIME_PRESETS: readonly LifetimePreset[] = [
  { seconds: 15 * 60, label: '15 minutes' },
  { seconds: 30 * 60, label: '30 minutes' },
  { seconds: 60 * 60, label: '1 hour' },
  { seconds: 2 * 60 * 60, label: '2 hours' },
  { seconds: 6 * 60 * 60, label: '6 hours' },
];

/** One hour, Gafaelfawr's own default for a project's maximum lifetime. */
export const DEFAULT_LIFETIME: LifetimeValue = {
  type: 'preset',
  seconds: 60 * 60,
};

const SECONDS_PER_UNIT: Record<LifetimeUnit, number> = {
  minutes: 60,
  hours: 60 * 60,
};

const ISO_DURATION_PATTERN =
  /^P(?:(\d+(?:\.\d+)?)Y)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)W)?(?:(\d+(?:\.\d+)?)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?)?$/;

/**
 * Parse an ISO 8601 duration into seconds, or return null if it is not one.
 *
 * Accepts what Pydantic accepts for a `timedelta`, counting a year as 365 days
 * and a month as 30, as Pydantic does. A bare `P` or `PT` names no duration.
 */
export function parseIsoDuration(value: string): number | null {
  const match = ISO_DURATION_PATTERN.exec(value);
  if (!match || value === 'P' || value.endsWith('T')) {
    return null;
  }
  const [years, months, weeks, days, hours, minutes, seconds] = match
    .slice(1)
    .map((part) => (part === undefined ? 0 : Number(part)));
  const totalDays = years * 365 + months * 30 + weeks * 7 + days;
  return totalDays * 86400 + hours * 3600 + minutes * 60 + seconds;
}

/**
 * A lifetime in seconds as a custom amount: in hours when it is a whole
 * number of them, and in minutes when not (a fraction of a minute when it is
 * not whole minutes either, which {@link lifetimeToSeconds} reads back
 * exactly). The control seeds Custom with this when the admin switches to it.
 */
export function toCustomLifetime(
  seconds: number
): Extract<LifetimeValue, { type: 'custom' }> {
  const unit: LifetimeUnit =
    seconds % SECONDS_PER_UNIT.hours === 0 ? 'hours' : 'minutes';
  return {
    type: 'custom',
    amount: String(seconds / SECONDS_PER_UNIT[unit]),
    unit,
  };
}

/**
 * The control value for a lifetime in seconds: its preset when there is one,
 * otherwise a custom amount ({@link toCustomLifetime}), so that a stored
 * value that is not a preset opens as Custom and saves back unchanged.
 */
export function lifetimeFromSeconds(seconds: number): LifetimeValue {
  if (LIFETIME_PRESETS.some((preset) => preset.seconds === seconds)) {
    return { type: 'preset', seconds };
  }
  return toCustomLifetime(seconds);
}

/**
 * The control value for the ISO 8601 duration a project or template reports,
 * or null when the value is not a duration.
 */
export function lifetimeFromIsoDuration(value: string): LifetimeValue | null {
  const seconds = parseIsoDuration(value);
  return seconds === null ? null : lifetimeFromSeconds(seconds);
}

/**
 * The control value as the whole number of seconds a request sends, or null
 * when a custom amount is not a positive number.
 */
export function lifetimeToSeconds(value: LifetimeValue): number | null {
  if (value.type === 'preset') {
    return value.seconds;
  }
  const amount = value.amount.trim();
  if (!/^\d*\.?\d+$|^\d+\.$/.test(amount)) {
    return null;
  }
  const seconds = Math.round(Number(amount) * SECONDS_PER_UNIT[value.unit]);
  return seconds >= 1 ? seconds : null;
}

/**
 * Check the control value before a request is sent.
 *
 * Only the form of a custom amount is checked. The lower and upper limits are
 * Gafaelfawr's (the upper one is configured per environment and cannot be
 * discovered), so a lifetime outside them is left for its 422.
 *
 * @returns An error message, or null when the value can be sent
 */
export function validateLifetime(value: LifetimeValue): string | null {
  if (value.type === 'preset') {
    return null;
  }
  if (value.amount.trim() === '') {
    return `Enter the maximum lifetime in ${value.unit}.`;
  }
  if (lifetimeToSeconds(value) === null) {
    return 'The maximum lifetime must be a positive number.';
  }
  return null;
}

function pluralize(count: number, unit: string): string {
  return `${count} ${unit}${count === 1 ? '' : 's'}`;
}

/**
 * A lifetime in seconds as display text, in hours, minutes and seconds,
 * leaving out the parts that are zero: `1 hour`, `1 hour 30 minutes`,
 * `24 hours`.
 */
export function formatLifetime(totalSeconds: number): string {
  const rounded = Math.round(totalSeconds);
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.floor((rounded % 3600) / 60);
  const seconds = rounded % 60;

  const parts = [
    hours ? pluralize(hours, 'hour') : '',
    minutes ? pluralize(minutes, 'minute') : '',
    seconds ? pluralize(seconds, 'second') : '',
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(' ') : '0 seconds';
}
