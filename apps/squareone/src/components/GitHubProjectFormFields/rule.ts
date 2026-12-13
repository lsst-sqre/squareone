/** Adapt a `string | null` validator to react-hook-form's `true | string`. */
export function rule(validator: (value: string) => string | null) {
  return (value: string) => validator(value) ?? true;
}
